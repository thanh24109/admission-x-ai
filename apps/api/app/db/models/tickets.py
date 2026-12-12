"""ORM models of support tickets (Alembic 0014_support_tickets, docs/tickets/PLAN.md §5).

A student sends a ticket of a catalogue request type (app/services/tickets/catalog.yaml) to one
of three units; staff of that unit work it. Messages marked `is_internal` are staff notes the
student never sees. Every change leaves a `SupportTicketEvent`.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class TicketStatus(StrEnum):
    OPEN = "open"  # new or just forwarded, nobody has taken it
    IN_PROGRESS = "in_progress"
    WAITING_STUDENT = "waiting_student"  # staff asked for more; the SLA clock pauses
    ANSWERED = "answered"
    CLOSED = "closed"
    CANCELLED = "cancelled"


# Statuses a ticket can still change from.
ACTIVE_TICKET_STATUSES = (
    TicketStatus.OPEN,
    TicketStatus.IN_PROGRESS,
    TicketStatus.WAITING_STUDENT,
    TicketStatus.ANSWERED,
)


class TicketKind(StrEnum):
    INQUIRY = "inquiry"
    REQUEST = "request"
    INCIDENT = "incident"
    CONFIDENTIAL = "confidential"


class TicketPriority(StrEnum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"


class TicketOrigin(StrEnum):
    FORM = "form"
    CHATBOT = "chatbot"


class AuthorRole(StrEnum):
    STUDENT = "student"
    STAFF = "staff"
    SYSTEM = "system"


class TicketEvent(StrEnum):
    CREATED = "created"
    ASSIGNED = "assigned"
    FORWARDED = "forwarded"
    STATUS_CHANGED = "status_changed"
    REPLIED = "replied"
    INFO_REQUESTED = "info_requested"
    STUDENT_REPLIED = "student_replied"
    NOTE_ADDED = "note_added"
    ATTACHMENT_ADDED = "attachment_added"
    FAQ_PROPOSED = "faq_proposed"
    FAQ_PUBLISHED = "faq_published"
    DOC_GAP_FLAGGED = "doc_gap_flagged"


def _uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )


def _timestamp() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


def _user_fk(*, nullable: bool = True, ondelete: str = "SET NULL") -> Mapped[Any]:
    return mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete=ondelete), nullable=nullable
    )


class SupportUnit(Base):
    __tablename__ = "support_units"

    code: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    is_default_queue: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"))
    created_at: Mapped[datetime] = _timestamp()


class SupportUnitMember(Base):
    __tablename__ = "support_unit_members"

    unit_code: Mapped[str] = mapped_column(
        Text, ForeignKey("support_units.code", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = _timestamp()


class SupportTicket(Base):
    __tablename__ = "support_tickets"
    __table_args__ = (
        Index("support_tickets_code_key", "code", unique=True),
        Index("support_tickets_idempotency_key", "student_id", "idempotency_key", unique=True),
        Index("support_tickets_student_recent_idx", "student_id", text("created_at desc")),
        Index("support_tickets_queue_idx", "unit_code", "status", "sla_due_at"),
        Index("support_tickets_assigned_idx", "assigned_staff_id"),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    # TK-000123, from the sequence support_ticket_code_seq.
    code: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        server_default=text("('TK-' || lpad(nextval('support_ticket_code_seq')::text, 6, '0'))"),
    )
    student_id: Mapped[uuid.UUID] = _user_fk(nullable=False, ondelete="CASCADE")
    request_type: Mapped[str] = mapped_column(Text, nullable=False)
    unit_code: Mapped[str] = mapped_column(Text, ForeignKey("support_units.code"), nullable=False)
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'normal'"))
    confidential: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    subject: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    fields: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    origin: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'form'"))
    bot_draft_edited: Mapped[bool | None] = mapped_column(Boolean)
    suggested_unit_code: Mapped[str | None] = mapped_column(Text)
    conversation_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("chat_conversations.id", ondelete="SET NULL")
    )
    source_message_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("chat_messages.id", ondelete="SET NULL")
    )
    # What the chatbot knew (intent, route, documents found); never a prompt or key.
    context: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    status: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'open'"))
    assigned_staff_id: Mapped[uuid.UUID | None] = _user_fk()
    sla_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    waiting_since: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    first_response_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    student_last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    satisfaction: Mapped[int | None] = mapped_column(Integer)
    idempotency_key: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp()


class SupportTicketMessage(Base):
    __tablename__ = "support_ticket_messages"
    __table_args__ = (Index("support_ticket_messages_ticket_idx", "ticket_id", "created_at"),)

    id: Mapped[uuid.UUID] = _uuid_pk()
    ticket_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False
    )
    author_id: Mapped[uuid.UUID | None] = _user_fk()
    author_role: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_internal: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    ai_draft: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    citations: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    created_at: Mapped[datetime] = _timestamp()


class SupportTicketEvent(Base):
    __tablename__ = "support_ticket_events"
    __table_args__ = (Index("support_ticket_events_ticket_idx", "ticket_id", "created_at"),)

    id: Mapped[uuid.UUID] = _uuid_pk()
    ticket_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False
    )
    actor_id: Mapped[uuid.UUID | None] = _user_fk()
    event: Mapped[str] = mapped_column(Text, nullable=False)
    data: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    created_at: Mapped[datetime] = _timestamp()


class SupportTicketAttachment(Base):
    __tablename__ = "support_ticket_attachments"
    __table_args__ = (Index("support_ticket_attachments_ticket_idx", "ticket_id"),)

    id: Mapped[uuid.UUID] = _uuid_pk()
    ticket_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False
    )
    message_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("support_ticket_messages.id", ondelete="SET NULL")
    )
    uploaded_by: Mapped[uuid.UUID | None] = _user_fk()
    file_name: Mapped[str] = mapped_column(Text, nullable=False)
    content_type: Mapped[str] = mapped_column(Text, nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = _timestamp()
