"""Support tickets: students send them, the staff of one unit work them (docs/tickets/PLAN.md).

Lifecycle (PLAN §4)::

    open ──take──► in_progress ──reply──► answered ──student closes / N days──► closed
     │                │  ▲  │                 │
     │                ▼  │  └─forward──► open (new unit's queue)
     │       waiting_student                  └──student writes again──► in_progress
     └──student cancels──► cancelled

A student sees only their own tickets and never the staff's internal notes. Staff see the
tickets of their units: the units whose default roles include theirs (catalog.yaml) plus
explicit `support_unit_members` rows; ADMIN sees every unit. Anything else is 404, so ticket ids
reveal nothing. Every change writes a `support_ticket_events` row in the same transaction.
The SLA clock stops while the ticket waits for the student: the time waited is added to
`sla_due_at` when the ticket comes back.
"""

from __future__ import annotations

import contextlib
import uuid
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.roles import RoleCode
from app.db.models import (
    ACTIVE_TICKET_STATUSES,
    AuthorRole,
    ChatConversation,
    SupportTicket,
    SupportTicketAttachment,
    SupportTicketEvent,
    SupportTicketMessage,
    SupportUnitMember,
    TicketEvent,
    TicketStatus,
    User,
)
from app.services.knowledge_document_service import DocumentError
from app.services.storage import (
    MAX_TICKET_ATTACHMENT_BYTES,
    TICKET_ATTACHMENT_TYPES,
    StorageError,
    SupabaseStorage,
    file_extension,
    ticket_attachment_key,
)
from app.services.tickets.catalog import RequestType, TicketCatalog, get_catalog

# Events a student is told about (notifications, unread markers).
STUDENT_VISIBLE_EVENTS = (
    TicketEvent.REPLIED,
    TicketEvent.INFO_REQUESTED,
    TicketEvent.FORWARDED,
    TicketEvent.ASSIGNED,
    TicketEvent.STATUS_CHANGED,
)


class TicketError(DocumentError):
    status_code = 400
    code = "ticket_invalid"
    message = "Yêu cầu không hợp lệ."


class TicketNotFound(TicketError):
    status_code = 404
    code = "ticket_not_found"
    message = "Không tìm thấy ticket."


class InvalidTicket(TicketError):
    status_code = 422
    code = "ticket_invalid"


class TicketStateError(TicketError):
    status_code = 409
    code = "ticket_state"
    message = "Ticket không ở trạng thái cho phép thao tác này."


class ConversationNotFound(TicketError):
    status_code = 404
    code = "conversation_not_found"
    message = "Không tìm thấy hội thoại."


class AttachmentRejected(TicketError):
    status_code = 422
    code = "attachment_rejected"


def _now() -> datetime:
    return datetime.now(UTC)


def _catalog() -> TicketCatalog:
    return get_catalog()


def _event(
    db: AsyncSession,
    ticket: SupportTicket,
    event: TicketEvent,
    actor_id: uuid.UUID | None,
    now: datetime,
    **data: Any,
) -> None:
    db.add(
        SupportTicketEvent(
            id=uuid.uuid4(),
            ticket_id=ticket.id,
            actor_id=actor_id,
            event=event.value,
            data=data,
            created_at=now,
        )
    )


def _set_status(
    db: AsyncSession,
    ticket: SupportTicket,
    status: TicketStatus,
    actor_id: uuid.UUID | None,
    now: datetime,
    **data: Any,
) -> None:
    if ticket.status == status.value:
        return
    previous = ticket.status
    # Leaving waiting_student: the SLA clock was stopped while waiting.
    if previous == TicketStatus.WAITING_STUDENT.value and ticket.waiting_since is not None:
        ticket.sla_due_at = ticket.sla_due_at + (now - ticket.waiting_since)
        ticket.waiting_since = None
    if status is TicketStatus.WAITING_STUDENT:
        ticket.waiting_since = now
    if status is TicketStatus.ANSWERED:
        ticket.resolved_at = now
    if status in (TicketStatus.CLOSED, TicketStatus.CANCELLED):
        ticket.closed_at = now
    ticket.status = status.value
    ticket.updated_at = now
    _event(
        db,
        ticket,
        TicketEvent.STATUS_CHANGED,
        actor_id,
        now,
        **{"from": previous},
        to=status.value,
        **data,
    )


def _require_type(type_id: str) -> RequestType:
    request_type = _catalog().get(type_id)
    if request_type is None or not request_type.active:
        raise InvalidTicket("Loại yêu cầu không tồn tại hoặc đã ngừng tiếp nhận.")
    return request_type


def is_overdue(ticket: SupportTicket, now: datetime | None = None) -> bool:
    return ticket.status in (
        TicketStatus.OPEN.value,
        TicketStatus.IN_PROGRESS.value,
    ) and ticket.sla_due_at < (now or _now())


# --- Who may see what --------------------------------------------------------------------------


async def staff_units(db: AsyncSession, user: User) -> list[str]:
    """Units whose queue `user` works: by role (catalog.yaml) plus explicit memberships."""
    units = _catalog().units_for_role(user.role.code)
    rows = await db.scalars(
        select(SupportUnitMember.unit_code).where(SupportUnitMember.user_id == user.id)
    )
    return list(dict.fromkeys([*units, *rows]))


async def _student_ticket(db: AsyncSession, student: User, ticket_id: uuid.UUID) -> SupportTicket:
    ticket = await db.get(SupportTicket, ticket_id)
    if ticket is None or ticket.student_id != student.id:
        raise TicketNotFound()
    return ticket


async def _staff_ticket(db: AsyncSession, user: User, ticket_id: uuid.UUID) -> SupportTicket:
    ticket = await db.get(SupportTicket, ticket_id)
    if ticket is None or ticket.unit_code not in await staff_units(db, user):
        raise TicketNotFound()
    return ticket


# --- Automatic closing -------------------------------------------------------------------------


async def close_stale(db: AsyncSession, *, now: datetime | None = None) -> int:
    """Close answered tickets the student left alone for `ticket_auto_close_days`."""
    now = now or _now()
    cutoff = now - timedelta(days=settings.ticket_auto_close_days)
    stale = list(
        await db.scalars(
            select(SupportTicket)
            .where(
                SupportTicket.status == TicketStatus.ANSWERED.value,
                SupportTicket.resolved_at < cutoff,
            )
            .with_for_update(skip_locked=True)
        )
    )
    for ticket in stale:
        _set_status(db, ticket, TicketStatus.CLOSED, None, now, auto=True)
    if stale:
        await db.commit()
    return len(stale)


# --- Student side ------------------------------------------------------------------------------


@dataclass(frozen=True)
class NewTicket:
    request_type: str
    subject: str
    body: str
    fields: dict[str, Any]
    idempotency_key: str
    unit_code: str | None = None
    conversation_id: uuid.UUID | None = None
    origin: str = "form"
    bot_draft_edited: bool | None = None
    suggested_unit_code: str | None = None


async def create_ticket(
    db: AsyncSession, student: User, new: NewTicket, *, now: datetime | None = None
) -> tuple[SupportTicket, bool]:
    """(ticket, created). The same idempotency key returns the first ticket, created=False."""
    existing = await db.scalar(
        select(SupportTicket).where(
            SupportTicket.student_id == student.id,
            SupportTicket.idempotency_key == new.idempotency_key,
        )
    )
    if existing is not None:
        return existing, False

    catalog = _catalog()
    request_type = _require_type(new.request_type)
    if new.unit_code is not None and new.unit_code != request_type.unit:
        raise InvalidTicket("Loại yêu cầu không thuộc bộ phận đã chọn.")
    try:
        fields = request_type.clean_fields(new.fields)
    except ValueError as exc:
        raise InvalidTicket(str(exc)) from exc
    if new.conversation_id is not None:
        conversation = await db.get(ChatConversation, new.conversation_id)
        if conversation is None or conversation.user_id != student.id:
            raise ConversationNotFound()
    suggested = new.suggested_unit_code
    if suggested is not None and suggested not in catalog.units:
        suggested = None

    now = now or _now()
    ticket = SupportTicket(
        id=uuid.uuid4(),
        student_id=student.id,
        request_type=request_type.id,
        unit_code=request_type.unit,
        kind=request_type.kind,
        priority="normal",
        confidential=request_type.confidential,
        subject=new.subject.strip(),
        body=new.body.strip(),
        fields=fields,
        origin=new.origin,
        bot_draft_edited=new.bot_draft_edited,
        suggested_unit_code=suggested,
        conversation_id=new.conversation_id,
        context={},
        status=TicketStatus.OPEN.value,
        sla_due_at=now + timedelta(hours=catalog.sla_hours(request_type)),
        idempotency_key=new.idempotency_key,
        created_at=now,
        updated_at=now,
    )
    db.add(ticket)
    _event(
        db, ticket, TicketEvent.CREATED, student.id, now, unit=ticket.unit_code, origin=new.origin
    )
    try:
        await db.commit()
    except IntegrityError:
        # Same key sent twice at once: the other request created it.
        await db.rollback()
        existing = await db.scalar(
            select(SupportTicket).where(
                SupportTicket.student_id == student.id,
                SupportTicket.idempotency_key == new.idempotency_key,
            )
        )
        if existing is None:
            raise
        return existing, False
    await db.refresh(ticket)
    return ticket, True


async def list_student_tickets(
    db: AsyncSession,
    student: User,
    *,
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[SupportTicket], int]:
    query = select(SupportTicket).where(SupportTicket.student_id == student.id)
    if status == "active":
        query = query.where(SupportTicket.status.in_([s.value for s in ACTIVE_TICKET_STATUSES]))
    elif status:
        query = query.where(SupportTicket.status == status)
    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    rows = await db.scalars(
        query.order_by(SupportTicket.updated_at.desc(), SupportTicket.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(rows), int(total or 0)


async def staff_activity(
    db: AsyncSession, tickets: Sequence[SupportTicket]
) -> dict[uuid.UUID, datetime]:
    """Latest event the student should hear about, per ticket (for unread markers)."""
    if not tickets:
        return {}
    rows = await db.execute(
        select(SupportTicketEvent.ticket_id, func.max(SupportTicketEvent.created_at))
        .join(SupportTicket, SupportTicket.id == SupportTicketEvent.ticket_id)
        .where(
            SupportTicketEvent.ticket_id.in_([t.id for t in tickets]),
            SupportTicketEvent.event.in_([e.value for e in STUDENT_VISIBLE_EVENTS]),
            or_(
                SupportTicketEvent.actor_id.is_(None),
                SupportTicketEvent.actor_id != SupportTicket.student_id,
            ),
        )
        .group_by(SupportTicketEvent.ticket_id)
    )
    return {ticket_id: at for ticket_id, at in rows}


def is_unread(ticket: SupportTicket, last_staff_activity: datetime | None) -> bool:
    if last_staff_activity is None:
        return False
    seen = ticket.student_last_seen_at or ticket.created_at
    return last_staff_activity > seen


async def open_student_ticket(
    db: AsyncSession, student: User, ticket_id: uuid.UUID, *, now: datetime | None = None
) -> SupportTicket:
    """The ticket, marked as seen by the student."""
    ticket = await _student_ticket(db, student, ticket_id)
    ticket.student_last_seen_at = now or _now()
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def student_reply(
    db: AsyncSession, student: User, ticket_id: uuid.UUID, body: str
) -> SupportTicket:
    ticket = await _student_ticket(db, student, ticket_id)
    if ticket.status not in [s.value for s in ACTIVE_TICKET_STATUSES]:
        raise TicketStateError("Ticket đã đóng, bạn hãy gửi yêu cầu mới.")
    now = _now()
    db.add(
        SupportTicketMessage(
            id=uuid.uuid4(),
            ticket_id=ticket.id,
            author_id=student.id,
            author_role=AuthorRole.STUDENT.value,
            body=body.strip(),
            created_at=now,
        )
    )
    _event(db, ticket, TicketEvent.STUDENT_REPLIED, student.id, now)
    if ticket.status in (TicketStatus.WAITING_STUDENT.value, TicketStatus.ANSWERED.value):
        target = TicketStatus.IN_PROGRESS if ticket.assigned_staff_id else TicketStatus.OPEN
        _set_status(db, ticket, target, student.id, now)
    ticket.updated_at = now
    ticket.student_last_seen_at = now
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def student_close(
    db: AsyncSession, student: User, ticket_id: uuid.UUID, satisfaction: int | None
) -> SupportTicket:
    ticket = await _student_ticket(db, student, ticket_id)
    if ticket.status != TicketStatus.ANSWERED.value:
        raise TicketStateError("Chỉ xác nhận đã giải quyết khi cán bộ đã trả lời.")
    now = _now()
    ticket.satisfaction = satisfaction
    _set_status(db, ticket, TicketStatus.CLOSED, student.id, now, satisfaction=satisfaction)
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def student_cancel(db: AsyncSession, student: User, ticket_id: uuid.UUID) -> SupportTicket:
    ticket = await _student_ticket(db, student, ticket_id)
    if ticket.status not in (
        TicketStatus.OPEN.value,
        TicketStatus.IN_PROGRESS.value,
        TicketStatus.WAITING_STUDENT.value,
    ):
        raise TicketStateError("Không thể hủy ticket ở trạng thái này.")
    _set_status(db, ticket, TicketStatus.CANCELLED, student.id, _now())
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def student_notifications(
    db: AsyncSession, student: User, *, limit: int = 30
) -> list[tuple[SupportTicketEvent, SupportTicket]]:
    rows = await db.execute(
        select(SupportTicketEvent, SupportTicket)
        .join(SupportTicket, SupportTicket.id == SupportTicketEvent.ticket_id)
        .where(
            SupportTicket.student_id == student.id,
            SupportTicketEvent.event.in_([e.value for e in STUDENT_VISIBLE_EVENTS]),
            or_(
                SupportTicketEvent.actor_id.is_(None),
                SupportTicketEvent.actor_id != student.id,
            ),
        )
        .order_by(SupportTicketEvent.created_at.desc())
        .limit(limit)
    )
    return [(event, ticket) for event, ticket in rows]


async def mark_all_seen(db: AsyncSession, student: User) -> None:
    tickets = await db.scalars(select(SupportTicket).where(SupportTicket.student_id == student.id))
    now = _now()
    for ticket in tickets:
        ticket.student_last_seen_at = now
    await db.commit()


# --- Staff side --------------------------------------------------------------------------------


@dataclass(frozen=True)
class StaffFilter:
    status: str | None = None  # a status, "active" or None for every ticket
    unit: str | None = None
    request_type: str | None = None
    assigned: str | None = None  # "me" | "unassigned"
    overdue: bool = False
    q: str | None = None


async def list_staff_tickets(
    db: AsyncSession,
    user: User,
    flt: StaffFilter,
    *,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[SupportTicket], int]:
    units = await staff_units(db, user)
    if flt.unit:
        units = [u for u in units if u == flt.unit]
    query = select(SupportTicket).where(SupportTicket.unit_code.in_(units or ["-"]))
    if flt.status == "active":
        query = query.where(SupportTicket.status.in_([s.value for s in ACTIVE_TICKET_STATUSES]))
    elif flt.status:
        query = query.where(SupportTicket.status == flt.status)
    if flt.request_type:
        query = query.where(SupportTicket.request_type == flt.request_type)
    if flt.assigned == "me":
        query = query.where(SupportTicket.assigned_staff_id == user.id)
    elif flt.assigned == "unassigned":
        query = query.where(SupportTicket.assigned_staff_id.is_(None))
    if flt.overdue:
        query = query.where(
            SupportTicket.status.in_([TicketStatus.OPEN.value, TicketStatus.IN_PROGRESS.value]),
            SupportTicket.sla_due_at < _now(),
        )
    if flt.q:
        pattern = f"%{flt.q.strip()}%"
        query = query.where(
            or_(SupportTicket.code.ilike(pattern), SupportTicket.subject.ilike(pattern))
        )
    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    # Overdue first, then the nearest deadline; finished tickets last, newest first.
    finished = SupportTicket.status.in_([TicketStatus.CLOSED.value, TicketStatus.CANCELLED.value])
    rows = await db.scalars(
        query.order_by(finished, SupportTicket.sla_due_at, SupportTicket.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(rows), int(total or 0)


async def staff_stats(db: AsyncSession, user: User) -> dict[str, Any]:
    units = await staff_units(db, user)
    in_units = SupportTicket.unit_code.in_(units or ["-"])
    by_status = dict(
        (
            await db.execute(
                select(SupportTicket.status, func.count())
                .where(in_units)
                .group_by(SupportTicket.status)
            )
        ).all()
    )
    working = SupportTicket.status.in_([TicketStatus.OPEN.value, TicketStatus.IN_PROGRESS.value])
    overdue = await db.scalar(
        select(func.count()).where(in_units, working, SupportTicket.sla_due_at < _now())
    )
    active = SupportTicket.status.in_([s.value for s in ACTIVE_TICKET_STATUSES])
    unassigned = await db.scalar(
        select(func.count()).where(in_units, active, SupportTicket.assigned_staff_id.is_(None))
    )
    mine = await db.scalar(
        select(func.count()).where(in_units, active, SupportTicket.assigned_staff_id == user.id)
    )
    return {
        "units": units,
        "by_status": {status: int(count) for status, count in by_status.items()},
        "overdue": int(overdue or 0),
        "unassigned": int(unassigned or 0),
        "mine": int(mine or 0),
    }


async def open_staff_ticket(db: AsyncSession, user: User, ticket_id: uuid.UUID) -> SupportTicket:
    return await _staff_ticket(db, user, ticket_id)


def _require_active(ticket: SupportTicket) -> None:
    if ticket.status not in [s.value for s in ACTIVE_TICKET_STATUSES]:
        raise TicketStateError("Ticket đã đóng hoặc đã hủy.")


async def assign_to_me(db: AsyncSession, user: User, ticket_id: uuid.UUID) -> SupportTicket:
    ticket = await _staff_ticket(db, user, ticket_id)
    _require_active(ticket)
    if ticket.assigned_staff_id == user.id:
        return ticket
    now = _now()
    previous = ticket.assigned_staff_id
    ticket.assigned_staff_id = user.id
    ticket.updated_at = now
    _event(
        db,
        ticket,
        TicketEvent.ASSIGNED,
        user.id,
        now,
        to=str(user.id),
        **({"from": str(previous)} if previous else {}),
    )
    if ticket.status == TicketStatus.OPEN.value:
        _set_status(db, ticket, TicketStatus.IN_PROGRESS, user.id, now)
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def staff_message(
    db: AsyncSession, user: User, ticket_id: uuid.UUID, body: str, action: str
) -> SupportTicket:
    ticket = await _staff_ticket(db, user, ticket_id)
    now = _now()
    internal = action == "note"
    if internal:
        if ticket.status == TicketStatus.CANCELLED.value:
            raise TicketStateError()
    else:
        _require_active(ticket)
    db.add(
        SupportTicketMessage(
            id=uuid.uuid4(),
            ticket_id=ticket.id,
            author_id=user.id,
            author_role=AuthorRole.STAFF.value,
            body=body.strip(),
            is_internal=internal,
            created_at=now,
        )
    )
    if internal:
        _event(db, ticket, TicketEvent.NOTE_ADDED, user.id, now)
        await db.commit()
        await db.refresh(ticket)
        return ticket

    # Answering takes the ticket for whoever answers, when nobody had it.
    if ticket.assigned_staff_id is None:
        ticket.assigned_staff_id = user.id
        _event(db, ticket, TicketEvent.ASSIGNED, user.id, now, to=str(user.id))
    if ticket.first_response_at is None:
        ticket.first_response_at = now
    if action == "request_info":
        _event(db, ticket, TicketEvent.INFO_REQUESTED, user.id, now)
        _set_status(db, ticket, TicketStatus.WAITING_STUDENT, user.id, now)
    else:
        _event(db, ticket, TicketEvent.REPLIED, user.id, now)
        _set_status(db, ticket, TicketStatus.ANSWERED, user.id, now)
    ticket.updated_at = now
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def forward(
    db: AsyncSession,
    user: User,
    ticket_id: uuid.UUID,
    *,
    unit_code: str,
    reason: str,
    request_type: str | None = None,
) -> SupportTicket:
    """Send the ticket to another unit's queue (back to open, nobody assigned)."""
    ticket = await _staff_ticket(db, user, ticket_id)
    _require_active(ticket)
    catalog = _catalog()
    if unit_code not in catalog.units:
        raise InvalidTicket("Bộ phận không tồn tại.")
    if unit_code == ticket.unit_code:
        raise InvalidTicket("Ticket đã ở bộ phận này.")
    new_type = _require_type(request_type or f"{unit_code}.khac")
    if new_type.unit != unit_code:
        raise InvalidTicket("Loại yêu cầu không thuộc bộ phận nhận.")
    now = _now()
    previous_unit, previous_type = ticket.unit_code, ticket.request_type
    if ticket.status == TicketStatus.WAITING_STUDENT.value and ticket.waiting_since is not None:
        ticket.waiting_since = None
    ticket.unit_code = unit_code
    ticket.request_type = new_type.id
    ticket.kind = new_type.kind
    ticket.confidential = new_type.confidential
    ticket.assigned_staff_id = None
    ticket.sla_due_at = now + timedelta(hours=catalog.sla_hours(new_type))
    _event(
        db,
        ticket,
        TicketEvent.FORWARDED,
        user.id,
        now,
        **{"from": previous_unit},
        to=unit_code,
        from_type=previous_type,
        to_type=new_type.id,
        reason=reason.strip(),
    )
    if ticket.status != TicketStatus.OPEN.value:
        ticket.status = TicketStatus.OPEN.value  # the forward event records the move
    ticket.updated_at = now
    await db.commit()
    await db.refresh(ticket)
    return ticket


async def update_ticket(
    db: AsyncSession,
    user: User,
    ticket_id: uuid.UUID,
    *,
    priority: str | None = None,
    request_type: str | None = None,
) -> SupportTicket:
    ticket = await _staff_ticket(db, user, ticket_id)
    _require_active(ticket)
    now = _now()
    changes: dict[str, Any] = {}
    if priority is not None and priority != ticket.priority:
        changes["priority"] = {"from": ticket.priority, "to": priority}
        ticket.priority = priority
    if request_type is not None and request_type != ticket.request_type:
        new_type = _require_type(request_type)
        if new_type.unit != ticket.unit_code:
            raise InvalidTicket("Đổi sang bộ phận khác thì dùng chức năng chuyển bộ phận.")
        changes["request_type"] = {"from": ticket.request_type, "to": new_type.id}
        ticket.request_type = new_type.id
        ticket.kind = new_type.kind
        ticket.confidential = new_type.confidential
    if changes:
        ticket.updated_at = now
        _event(db, ticket, TicketEvent.STATUS_CHANGED, user.id, now, changes=changes)
        await db.commit()
        await db.refresh(ticket)
    return ticket


# --- Attachments -------------------------------------------------------------------------------

_MAGIC = {
    "pdf": (b"%PDF-",),
    "png": (b"\x89PNG\r\n\x1a\n",),
    "jpg": (b"\xff\xd8\xff",),
    "jpeg": (b"\xff\xd8\xff",),
}


def check_attachment(file_name: str, data: bytes) -> str:
    """The content type of an acceptable attachment, or AttachmentRejected."""
    ext = file_extension(file_name)
    content_type = TICKET_ATTACHMENT_TYPES.get(ext)
    if content_type is None:
        raise AttachmentRejected("Chỉ nhận tệp PDF, JPG hoặc PNG.")
    if not data:
        raise AttachmentRejected("Tệp rỗng.")
    if len(data) > MAX_TICKET_ATTACHMENT_BYTES:
        raise AttachmentRejected("Tệp vượt quá 10 MB.")
    if not data.startswith(_MAGIC[ext]):
        raise AttachmentRejected("Nội dung tệp không khớp với định dạng.")
    return content_type


async def add_attachment(
    db: AsyncSession,
    storage: SupabaseStorage,
    ticket: SupportTicket,
    uploader: User,
    file_name: str,
    data: bytes,
) -> SupportTicketAttachment:
    if ticket.status == TicketStatus.CANCELLED.value or ticket.status == TicketStatus.CLOSED.value:
        raise TicketStateError("Ticket đã đóng, không thể đính kèm thêm.")
    content_type = check_attachment(file_name, data)
    count = await db.scalar(
        select(func.count()).where(SupportTicketAttachment.ticket_id == ticket.id)
    )
    if (count or 0) >= settings.ticket_max_attachments:
        raise AttachmentRejected(
            f"Mỗi ticket đính kèm tối đa {settings.ticket_max_attachments} tệp."
        )
    attachment_id = uuid.uuid4()
    key = ticket_attachment_key(ticket.id, attachment_id, file_name)
    await storage.upload(key, data, content_type)
    now = _now()
    attachment = SupportTicketAttachment(
        id=attachment_id,
        ticket_id=ticket.id,
        uploaded_by=uploader.id,
        file_name=file_name[:200],
        content_type=content_type,
        size_bytes=len(data),
        storage_key=key,
        created_at=now,
    )
    db.add(attachment)
    _event(
        db, ticket, TicketEvent.ATTACHMENT_ADDED, uploader.id, now, file_name=attachment.file_name
    )
    ticket.updated_at = now
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        with contextlib.suppress(StorageError):  # best effort: an orphan file is harmless
            await storage.remove([key])
        raise
    await db.refresh(attachment)
    return attachment


async def get_attachment(
    db: AsyncSession, ticket: SupportTicket, attachment_id: uuid.UUID
) -> SupportTicketAttachment:
    attachment = await db.get(SupportTicketAttachment, attachment_id)
    if attachment is None or attachment.ticket_id != ticket.id:
        raise TicketNotFound("Không tìm thấy tệp đính kèm.")
    return attachment


async def student_ticket(db: AsyncSession, student: User, ticket_id: uuid.UUID) -> SupportTicket:
    return await _student_ticket(db, student, ticket_id)


# --- Reading the whole ticket ------------------------------------------------------------------


@dataclass
class TicketBundle:
    ticket: SupportTicket
    messages: list[SupportTicketMessage]
    events: list[SupportTicketEvent]
    attachments: list[SupportTicketAttachment]
    people: dict[uuid.UUID, User]


async def load_people(db: AsyncSession, ids: Iterable[uuid.UUID | None]) -> dict[uuid.UUID, User]:
    wanted = {i for i in ids if i is not None}
    if not wanted:
        return {}
    rows = await db.scalars(select(User).where(User.id.in_(wanted)))
    return {user.id: user for user in rows.unique()}


async def bundle(
    db: AsyncSession, ticket: SupportTicket, *, include_internal: bool
) -> TicketBundle:
    query = select(SupportTicketMessage).where(SupportTicketMessage.ticket_id == ticket.id)
    if not include_internal:
        query = query.where(SupportTicketMessage.is_internal.is_(False))
    messages = list(await db.scalars(query.order_by(SupportTicketMessage.created_at)))
    events = list(
        await db.scalars(
            select(SupportTicketEvent)
            .where(SupportTicketEvent.ticket_id == ticket.id)
            .order_by(SupportTicketEvent.created_at, SupportTicketEvent.id)
        )
    )
    if not include_internal:
        events = [e for e in events if e.event != TicketEvent.NOTE_ADDED.value]
    attachments = list(
        await db.scalars(
            select(SupportTicketAttachment)
            .where(SupportTicketAttachment.ticket_id == ticket.id)
            .order_by(SupportTicketAttachment.created_at)
        )
    )
    people = await load_people(
        db,
        [
            ticket.student_id,
            ticket.assigned_staff_id,
            *(m.author_id for m in messages),
            *(e.actor_id for e in events),
        ],
    )
    return TicketBundle(ticket, messages, events, attachments, people)


def staff_can_act(user: User) -> bool:
    return user.role.code != RoleCode.STUDENT.value
