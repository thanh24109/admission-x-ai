"""Support tickets (docs/tickets/PLAN.md §6).

- `/tickets/catalog`: units and request types (any signed-in user).
- `/tickets…`: a STUDENT's own tickets; other people's tickets are 404.
- `/staff/tickets…`: the queue of the caller's units (ACADEMIC_STAFF, STUDENT_AFFAIRS,
  IT_SUPPORT, ADMIN). Internal notes never leave the staff side.

The chatbot never creates a ticket: only `POST /tickets`, sent by the student, does.
"""

from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import (
    auth_error,
    get_auth_db,
    get_current_user,
    get_ticket_storage,
    require_roles,
)
from app.core.config import settings
from app.core.roles import TICKET_STAFF_ROLES, RoleCode
from app.db.models import SupportTicket, SupportTicketEvent, User
from app.schemas.tickets import (
    AttachmentOut,
    CatalogFieldOut,
    CatalogOut,
    CatalogTypeOut,
    CatalogUnitOut,
    DownloadUrl,
    EventOut,
    MessageOut,
    NotificationList,
    NotificationOut,
    PersonOut,
    StaffMessageCreate,
    StaffStats,
    StudentMessageCreate,
    TicketClose,
    TicketCreate,
    TicketDetail,
    TicketForward,
    TicketPage,
    TicketSummary,
    TicketUpdate,
)
from app.services.knowledge_document_service import DocumentError
from app.services.storage import (
    MAX_TICKET_ATTACHMENT_BYTES,
    TICKET_ATTACHMENT_TYPES,
    StorageError,
    SupabaseStorage,
)
from app.services.tickets import get_catalog
from app.services.tickets import service as tickets

router = APIRouter(tags=["tickets"])

require_student = require_roles(RoleCode.STUDENT)
require_ticket_staff = require_roles(*TICKET_STAFF_ROLES, RoleCode.ADMIN)

StatusFilter = Literal[
    "active", "open", "in_progress", "waiting_student", "answered", "closed", "cancelled"
]


def _http_error(exc: DocumentError):
    return auth_error(exc.status_code, exc.code, exc.message)


def _storage_error() -> Exception:
    return auth_error(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "storage_unavailable",
        "Kho lưu trữ tệp đang gặp sự cố. Vui lòng thử lại sau.",
    )


# --- Mapping -----------------------------------------------------------------------------------


def _person(user: User | None, *, staff_view: bool) -> PersonOut | None:
    if user is None:
        return None
    if not staff_view and user.role.code != RoleCode.STUDENT.value:
        # Students see the staff member's name only.
        return PersonOut(id=user.id, full_name=user.full_name or "Cán bộ")
    return PersonOut(
        id=user.id,
        full_name=user.full_name or user.email,
        email=user.email if staff_view else None,
        code=user.code,
        class_name=user.class_name,
        department=user.department,
    )


def _summary(
    ticket: SupportTicket,
    people: dict[uuid.UUID, User],
    *,
    staff_view: bool,
    unread: bool = False,
) -> TicketSummary:
    catalog = get_catalog()
    request_type = catalog.get(ticket.request_type)
    unit = catalog.units.get(ticket.unit_code)
    return TicketSummary(
        id=ticket.id,
        code=ticket.code,
        subject=ticket.subject,
        request_type=ticket.request_type,
        request_type_label=request_type.label if request_type else ticket.request_type,
        unit_code=ticket.unit_code,
        unit_name=unit.name if unit else ticket.unit_code,
        kind=ticket.kind,
        priority=ticket.priority,
        confidential=ticket.confidential,
        status=ticket.status,
        origin=ticket.origin,
        sla_due_at=ticket.sla_due_at,
        overdue=tickets.is_overdue(ticket),
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        last_activity_at=ticket.updated_at,
        unread=unread,
        student=_person(people.get(ticket.student_id), staff_view=True) if staff_view else None,
        assignee=_person(people.get(ticket.assigned_staff_id), staff_view=staff_view)
        if ticket.assigned_staff_id
        else None,
    )


def _event_data(event: SupportTicketEvent, *, staff_view: bool) -> dict:
    # Staff ids mean nothing to students; the forward reason stays (it explains the move).
    if not staff_view and event.event == "assigned":
        return {}
    return dict(event.data or {})


async def _detail(
    db: AsyncSession, ticket: SupportTicket, *, staff_view: bool, viewer: User
) -> TicketDetail:
    loaded = await tickets.bundle(db, ticket, include_internal=staff_view)
    people = loaded.people
    request_type = get_catalog().get(ticket.request_type)
    labels = {spec.key: spec.label for spec in request_type.fields} if request_type else {}
    summary = _summary(ticket, people, staff_view=staff_view)
    return TicketDetail(
        **summary.model_dump(),
        body=ticket.body,
        fields=dict(ticket.fields or {}),
        field_labels=labels,
        conversation_id=ticket.conversation_id,
        satisfaction=ticket.satisfaction,
        first_response_at=ticket.first_response_at,
        resolved_at=ticket.resolved_at,
        closed_at=ticket.closed_at,
        messages=[
            MessageOut(
                id=m.id,
                author=_person(people.get(m.author_id), staff_view=staff_view),
                author_role=m.author_role,
                body=m.body,
                is_internal=m.is_internal,
                created_at=m.created_at,
            )
            for m in loaded.messages
        ],
        attachments=[
            AttachmentOut(
                id=a.id,
                file_name=a.file_name,
                content_type=a.content_type,
                size_bytes=a.size_bytes,
                message_id=a.message_id,
                uploaded_by=a.uploaded_by,
                created_at=a.created_at,
            )
            for a in loaded.attachments
        ],
        events=[
            EventOut(
                id=e.id,
                actor=_person(people.get(e.actor_id), staff_view=staff_view),
                event=e.event,
                data=_event_data(e, staff_view=staff_view),
                created_at=e.created_at,
            )
            for e in loaded.events
        ],
        context=dict(ticket.context or {}) if staff_view else None,
        can_act=staff_view and tickets.staff_can_act(viewer),
    )


async def _attach(
    db: AsyncSession,
    storage: SupabaseStorage,
    ticket: SupportTicket,
    user: User,
    file: UploadFile,
) -> AttachmentOut:
    data = await file.read(MAX_TICKET_ATTACHMENT_BYTES + 1)
    try:
        row = await tickets.add_attachment(db, storage, ticket, user, file.filename or "", data)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    except StorageError as exc:
        raise _storage_error() from exc
    return AttachmentOut(
        id=row.id,
        file_name=row.file_name,
        content_type=row.content_type,
        size_bytes=row.size_bytes,
        message_id=row.message_id,
        uploaded_by=row.uploaded_by,
        created_at=row.created_at,
    )


async def _signed_url(
    db: AsyncSession, storage: SupabaseStorage, ticket: SupportTicket, attachment_id: uuid.UUID
) -> DownloadUrl:
    try:
        attachment = await tickets.get_attachment(db, ticket, attachment_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    ttl = settings.storage_signed_url_ttl_seconds
    try:
        url = await storage.create_signed_url(
            attachment.storage_key, ttl, download_name=attachment.file_name
        )
    except StorageError as exc:
        raise _storage_error() from exc
    return DownloadUrl(url=url, expires_in=ttl)


# --- Catalogue ---------------------------------------------------------------------------------


@router.get("/tickets/catalog", response_model=CatalogOut)
async def catalog(_user: User = Depends(get_current_user)) -> CatalogOut:
    data = get_catalog()
    return CatalogOut(
        units=[
            CatalogUnitOut(code=u.code, name=u.name, description=u.description)
            for u in data.units.values()
        ],
        types=[
            CatalogTypeOut(
                id=t.id,
                unit=t.unit,
                kind=t.kind,
                label=t.label,
                description=t.description,
                sla_hours=data.sla_hours(t),
                fields=[CatalogFieldOut(**f.model_dump()) for f in t.fields],
            )
            for t in data.active_types()
        ],
        max_attachments=settings.ticket_max_attachments,
        max_attachment_bytes=MAX_TICKET_ATTACHMENT_BYTES,
        attachment_types=sorted(TICKET_ATTACHMENT_TYPES),
    )


# --- Student -----------------------------------------------------------------------------------


@router.post("/tickets", response_model=TicketDetail, status_code=status.HTTP_201_CREATED)
async def create_ticket(
    payload: TicketCreate,
    response: Response,
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    """201 for a new ticket, 200 with the first one when the idempotency key was used."""
    try:
        ticket, created = await tickets.create_ticket(
            db,
            user,
            tickets.NewTicket(
                request_type=payload.request_type,
                subject=payload.subject,
                body=payload.body,
                fields=payload.fields,
                idempotency_key=payload.idempotency_key,
                unit_code=payload.unit_code,
                conversation_id=payload.conversation_id,
                origin=payload.origin,
                bot_draft_edited=payload.bot_draft_edited,
                suggested_unit_code=payload.suggested_unit_code,
            ),
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    if not created:
        response.status_code = status.HTTP_200_OK
    return await _detail(db, ticket, staff_view=False, viewer=user)


@router.get("/tickets", response_model=TicketPage)
async def list_my_tickets(
    status_filter: StatusFilter | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketPage:
    await tickets.close_stale(db)
    rows, total = await tickets.list_student_tickets(
        db, user, status=status_filter, page=page, page_size=page_size
    )
    activity = await tickets.staff_activity(db, rows)
    people = await tickets.load_people(db, [t.assigned_staff_id for t in rows])
    return TicketPage(
        items=[
            _summary(
                t,
                people,
                staff_view=False,
                unread=tickets.is_unread(t, activity.get(t.id)),
            )
            for t in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/tickets/notifications", response_model=NotificationList)
async def my_notifications(
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> NotificationList:
    rows = await tickets.student_notifications(db, user)
    catalog = get_catalog()
    items = []
    for event, ticket in rows:
        seen = ticket.student_last_seen_at or ticket.created_at
        items.append(
            NotificationOut(
                id=event.id,
                ticket_id=ticket.id,
                ticket_code=ticket.code,
                ticket_subject=ticket.subject,
                event=event.event,
                message=_notification_text(event, catalog),
                created_at=event.created_at,
                read=event.created_at <= seen,
            )
        )
    return NotificationList(items=items, unread=sum(not n.read for n in items))


def _notification_text(event: SupportTicketEvent, catalog) -> str:
    data = event.data or {}
    match event.event:
        case "replied":
            return "Cán bộ đã trả lời yêu cầu của bạn."
        case "info_requested":
            return "Cán bộ cần bạn bổ sung thông tin."
        case "assigned":
            return "Yêu cầu của bạn đã có cán bộ tiếp nhận."
        case "forwarded":
            unit = catalog.units.get(data.get("to"))
            return f"Yêu cầu được chuyển sang {unit.name if unit else 'bộ phận khác'}."
        case "status_changed" if data.get("to") == "closed":
            return "Yêu cầu đã tự đóng vì không có phản hồi."
        case _:
            return "Yêu cầu của bạn có cập nhật mới."


@router.post("/tickets/notifications/read", status_code=status.HTTP_204_NO_CONTENT)
async def read_notifications(
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    await tickets.mark_all_seen(db, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/tickets/{ticket_id}", response_model=TicketDetail)
async def get_my_ticket(
    ticket_id: uuid.UUID,
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.open_student_ticket(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=False, viewer=user)


@router.post("/tickets/{ticket_id}/messages", response_model=TicketDetail)
async def reply_to_my_ticket(
    ticket_id: uuid.UUID,
    payload: StudentMessageCreate,
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.student_reply(db, user, ticket_id, payload.body)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=False, viewer=user)


@router.post("/tickets/{ticket_id}/close", response_model=TicketDetail)
async def close_my_ticket(
    ticket_id: uuid.UUID,
    payload: TicketClose,
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.student_close(db, user, ticket_id, payload.satisfaction)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=False, viewer=user)


@router.post("/tickets/{ticket_id}/cancel", response_model=TicketDetail)
async def cancel_my_ticket(
    ticket_id: uuid.UUID,
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.student_cancel(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=False, viewer=user)


@router.post(
    "/tickets/{ticket_id}/attachments",
    response_model=AttachmentOut,
    status_code=status.HTTP_201_CREATED,
)
async def attach_to_my_ticket(
    ticket_id: uuid.UUID,
    file: UploadFile = File(description="PDF, JPG or PNG, at most 10MB."),
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_ticket_storage),
) -> AttachmentOut:
    try:
        ticket = await tickets.student_ticket(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _attach(db, storage, ticket, user, file)


@router.get("/tickets/{ticket_id}/attachments/{attachment_id}/download", response_model=DownloadUrl)
async def download_my_attachment(
    ticket_id: uuid.UUID,
    attachment_id: uuid.UUID,
    user: User = Depends(require_student),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_ticket_storage),
) -> DownloadUrl:
    try:
        ticket = await tickets.student_ticket(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _signed_url(db, storage, ticket, attachment_id)


# --- Staff -------------------------------------------------------------------------------------


@router.get("/staff/tickets", response_model=TicketPage)
async def staff_queue(
    status_filter: StatusFilter | None = Query(default="active", alias="status"),
    unit: str | None = Query(default=None, max_length=40),
    request_type: str | None = Query(default=None, max_length=80),
    assigned: Literal["me", "unassigned"] | None = None,
    overdue: bool = False,
    q: str | None = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketPage:
    """Default: active tickets of the caller's units, overdue and nearest deadline first."""
    await tickets.close_stale(db)
    rows, total = await tickets.list_staff_tickets(
        db,
        user,
        tickets.StaffFilter(
            status=status_filter,
            unit=unit,
            request_type=request_type,
            assigned=assigned,
            overdue=overdue,
            q=q,
        ),
        page=page,
        page_size=page_size,
    )
    people = await tickets.load_people(
        db, [p for t in rows for p in (t.student_id, t.assigned_staff_id)]
    )
    return TicketPage(
        items=[_summary(t, people, staff_view=True) for t in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/staff/tickets/stats", response_model=StaffStats)
async def staff_queue_stats(
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> StaffStats:
    return StaffStats(**await tickets.staff_stats(db, user))


@router.get("/staff/tickets/{ticket_id}", response_model=TicketDetail)
async def staff_ticket(
    ticket_id: uuid.UUID,
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.open_staff_ticket(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=True, viewer=user)


@router.post("/staff/tickets/{ticket_id}/assign", response_model=TicketDetail)
async def staff_take(
    ticket_id: uuid.UUID,
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    """Take the ticket (assign it to the caller)."""
    try:
        ticket = await tickets.assign_to_me(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=True, viewer=user)


@router.post("/staff/tickets/{ticket_id}/messages", response_model=TicketDetail)
async def staff_write(
    ticket_id: uuid.UUID,
    payload: StaffMessageCreate,
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.staff_message(db, user, ticket_id, payload.body, payload.action)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=True, viewer=user)


@router.post("/staff/tickets/{ticket_id}/forward", response_model=TicketDetail)
async def staff_forward(
    ticket_id: uuid.UUID,
    payload: TicketForward,
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    """Send to another unit's queue. The caller usually loses sight of it afterwards."""
    try:
        ticket = await tickets.forward(
            db,
            user,
            ticket_id,
            unit_code=payload.unit_code,
            reason=payload.reason,
            request_type=payload.request_type,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    # Answered with the ticket as it is now, even when the caller's queue no longer lists it.
    return await _detail(db, ticket, staff_view=True, viewer=user)


@router.patch("/staff/tickets/{ticket_id}", response_model=TicketDetail)
async def staff_update(
    ticket_id: uuid.UUID,
    payload: TicketUpdate,
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
) -> TicketDetail:
    try:
        ticket = await tickets.update_ticket(
            db, user, ticket_id, priority=payload.priority, request_type=payload.request_type
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _detail(db, ticket, staff_view=True, viewer=user)


@router.post(
    "/staff/tickets/{ticket_id}/attachments",
    response_model=AttachmentOut,
    status_code=status.HTTP_201_CREATED,
)
async def staff_attach(
    ticket_id: uuid.UUID,
    file: UploadFile = File(description="PDF, JPG or PNG, at most 10MB."),
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_ticket_storage),
) -> AttachmentOut:
    try:
        ticket = await tickets.open_staff_ticket(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _attach(db, storage, ticket, user, file)


@router.get(
    "/staff/tickets/{ticket_id}/attachments/{attachment_id}/download", response_model=DownloadUrl
)
async def staff_download(
    ticket_id: uuid.UUID,
    attachment_id: uuid.UUID,
    user: User = Depends(require_ticket_staff),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_ticket_storage),
) -> DownloadUrl:
    try:
        ticket = await tickets.open_staff_ticket(db, user, ticket_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return await _signed_url(db, storage, ticket, attachment_id)
