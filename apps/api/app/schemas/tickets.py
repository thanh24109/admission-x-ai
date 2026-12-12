"""API shapes of support tickets (docs/tickets/PLAN.md §6)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

# --- Catalogue ---------------------------------------------------------------------------------


class CatalogFieldOut(BaseModel):
    key: str
    label: str
    type: str
    required: bool
    options: list[str] = []
    placeholder: str | None = None
    min: float | None = None
    max: float | None = None


class CatalogTypeOut(BaseModel):
    id: str
    unit: str
    kind: str
    label: str
    description: str
    sla_hours: int
    fields: list[CatalogFieldOut]


class CatalogUnitOut(BaseModel):
    code: str
    name: str
    description: str


class CatalogOut(BaseModel):
    units: list[CatalogUnitOut]
    types: list[CatalogTypeOut]
    max_attachments: int
    max_attachment_bytes: int
    attachment_types: list[str]


# --- Tickets -----------------------------------------------------------------------------------


class PersonOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str | None = None
    code: str | None = None  # student code (MSSV)
    class_name: str | None = None
    department: str | None = None


class AttachmentOut(BaseModel):
    id: uuid.UUID
    file_name: str
    content_type: str
    size_bytes: int
    message_id: uuid.UUID | None
    uploaded_by: uuid.UUID | None
    created_at: datetime


class MessageOut(BaseModel):
    id: uuid.UUID
    author: PersonOut | None
    author_role: str
    body: str
    is_internal: bool
    created_at: datetime


class EventOut(BaseModel):
    id: uuid.UUID
    actor: PersonOut | None
    event: str
    data: dict[str, Any]
    created_at: datetime


class TicketSummary(BaseModel):
    id: uuid.UUID
    code: str
    subject: str
    request_type: str
    request_type_label: str
    unit_code: str
    unit_name: str
    kind: str
    priority: str
    confidential: bool
    status: str
    origin: str
    sla_due_at: datetime
    overdue: bool
    created_at: datetime
    updated_at: datetime
    last_activity_at: datetime
    # Student side: staff activity since the student last opened the ticket.
    unread: bool = False
    student: PersonOut | None = None  # staff side only
    assignee: PersonOut | None = None


class TicketDetail(TicketSummary):
    body: str
    fields: dict[str, Any]
    field_labels: dict[str, str]
    conversation_id: uuid.UUID | None
    satisfaction: int | None
    first_response_at: datetime | None
    resolved_at: datetime | None
    closed_at: datetime | None
    messages: list[MessageOut]
    attachments: list[AttachmentOut]
    events: list[EventOut]
    # Staff side: the chatbot's context and whether the reader may act on the ticket.
    context: dict[str, Any] | None = None
    can_act: bool = False


class TicketPage(BaseModel):
    items: list[TicketSummary]
    total: int
    page: int
    page_size: int


class TicketCreate(BaseModel):
    request_type: str = Field(min_length=3, max_length=80)
    subject: str = Field(min_length=5, max_length=200)
    body: str = Field(min_length=10, max_length=5000)
    fields: dict[str, Any] = Field(default_factory=dict)
    # A unit other than the type's own, chosen by the student; the default queue routes it.
    unit_code: str | None = None
    conversation_id: uuid.UUID | None = None
    origin: Literal["form", "chatbot"] = "form"
    bot_draft_edited: bool | None = None
    suggested_unit_code: str | None = None
    # Sent again with the same key, the request returns the first ticket instead of a copy.
    idempotency_key: str = Field(min_length=8, max_length=100)


class StudentMessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)


class TicketClose(BaseModel):
    satisfaction: int | None = Field(default=None, ge=1, le=5)


class StaffMessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)
    # reply: answer the student (→ answered); request_info: ask for more (→ waiting_student);
    # note: internal note, the student never sees it.
    action: Literal["reply", "request_info", "note"] = "reply"


class TicketForward(BaseModel):
    unit_code: str
    reason: str = Field(min_length=5, max_length=500)
    request_type: str | None = None


class TicketUpdate(BaseModel):
    priority: Literal["low", "normal", "high"] | None = None
    request_type: str | None = None  # within the same unit


class StaffStats(BaseModel):
    units: list[str]
    by_status: dict[str, int]
    overdue: int
    unassigned: int
    mine: int


class NotificationOut(BaseModel):
    id: uuid.UUID
    ticket_id: uuid.UUID
    ticket_code: str
    ticket_subject: str
    event: str
    message: str
    created_at: datetime
    read: bool


class NotificationList(BaseModel):
    items: list[NotificationOut]
    unread: int


class DownloadUrl(BaseModel):
    url: str
    expires_in: int
