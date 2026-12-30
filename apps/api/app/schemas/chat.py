import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_validator


class Citation(BaseModel):
    title: str
    source: str
    # RAG answers only: the retrieved passage, its pages and its similarity (percent).
    excerpt: str | None = None
    page: str | None = None
    relevance: int | None = None
    # Where the passage can be checked (FAQ source).
    url: str | None = None
    # R3 (docs/rag-epu/PLAN.md): the [n] of the answer, the checked quote, and the document.
    # The original file is opened through GET /chat/documents/{document_id}/file.
    number: int | None = None
    quote: str | None = None
    document_id: uuid.UUID | None = None
    pages: list[int] = Field(default_factory=list)
    section_label: str | None = None
    doc_code: str | None = None
    doc_type: str | None = None
    issuing_number: str | None = None
    short_name: str | None = None
    issued_on: str | None = None
    validity: str | None = None
    validity_note: str | None = None
    # The post on epu.edu.vn the document was published with.
    source_url: str | None = None
    file_type: str | None = None
    # Training regulations: the cohorts (Dxx) they apply to.
    cohort_from: int | None = None
    cohort_to: int | None = None


class AnswerPoint(BaseModel):
    text: str
    citations: list[int] = Field(default_factory=list)


class DocumentCard(BaseModel):
    document_id: uuid.UUID
    title: str
    doc_type: str | None = None
    doc_code: str | None = None
    issuing_number: str | None = None
    issued_on: str | None = None
    posted_on: str | None = None
    validity: str | None = None
    validity_note: str | None = None
    source_url: str | None = None
    file_type: str | None = None


class NoticeOption(BaseModel):
    label: str
    cohort: int


class Notice(BaseModel):
    # cohort (the regulation of the asker's cohort was used), cohort_unknown (it depends on the
    # cohort: choose yours), to_verify (a cited document's validity must be confirmed).
    kind: str
    text: str
    cohort: int | None = None
    document_id: uuid.UUID | None = None
    options: list[NoticeOption] = Field(default_factory=list)


class TicketDraftOption(BaseModel):
    request_type: str
    label: str
    unit_code: str
    unit_name: str
    confidential: bool = False
    # Values read from the student's words, and labels of the required fields still empty.
    fields: dict[str, Any] = Field(default_factory=dict)
    missing_fields: list[str] = Field(default_factory=list)


class TicketDraft(BaseModel):
    """A support request the student may review and send; the chatbot never creates it."""

    # request (needs staff to act) | personal (about the student's own record) | no_answer
    reason: str
    # Asked when `options` belong to different units.
    question: str | None = None
    note: str | None = None
    subject: str
    body: str
    options: list[TicketDraftOption] = Field(min_length=1)


class AnswerDetails(BaseModel):
    """What an answer has besides its text and citations (chat_messages.details)."""

    # answered | not_found | personal | document_request | out_of_scope | clarify | unavailable;
    # null for FAQ and greeting answers and earlier messages.
    status: str | None = None
    points: list[AnswerPoint] = Field(default_factory=list)
    documents: list[DocumentCard] = Field(default_factory=list)
    notices: list[Notice] = Field(default_factory=list)
    ticket_draft: TicketDraft | None = None


class DocumentFileLink(BaseModel):
    url: str
    expires_in: int
    file_name: str
    file_type: str | None = None
    page: int | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    # Deprecated: accepted for backward compatibility but ignored; identity comes from the
    # access token.
    candidate_id: str | None = None
    # Saves the turn in this conversation of the signed-in user; without it nothing is saved.
    conversation_id: uuid.UUID | None = None
    # The same question sent again after a failure: no second copy of the message is saved.
    retry: bool = False


class ChatResponse(AnswerDetails):
    answer: str
    intent: str
    confidence: float
    handover: bool
    citations: list[Citation] = []
    # faq | rag | handover | unavailable; null from the scaffold without models.
    source: str | None = None
    # Only for a saved turn.
    conversation_id: uuid.UUID | None = None
    conversation_title: str | None = None
    user_message_id: uuid.UUID | None = None
    message_id: uuid.UUID | None = None
    created_at: datetime | None = None
    # Agentic reasoning & trace metadata
    route_decision: str | None = None
    route_confidence: float | None = None
    route_reason: str | None = None
    latency_ms: int | None = None
    tool_calls: list[dict[str, Any]] = Field(default_factory=list)
    # Steps the pipeline really took, in order: {step, status, detail?} (rag/pipeline.Flow).
    flow: list[dict[str, Any]] = Field(default_factory=list)
    # The intent frame (intent, kind, slots, action…) when INTENT_MODE is not off (docs/intent/).
    intent_frame: dict[str, Any] | None = None


def _title(value: str) -> str:
    title = " ".join(value.split())
    if not title:
        raise ValueError("title is empty")
    return title


class ConversationCreate(BaseModel):
    title: str | None = Field(default=None, max_length=200)

    @field_validator("title")
    @classmethod
    def _clean(cls, value: str | None) -> str | None:
        return _title(value) if value is not None else None


class ConversationRename(BaseModel):
    title: str = Field(min_length=1, max_length=200)

    @field_validator("title")
    @classmethod
    def _clean(cls, value: str) -> str:
        return _title(value)


class ConversationOut(BaseModel):
    id: uuid.UUID
    title: str
    message_count: int
    created_at: datetime
    last_message_at: datetime


class ConversationPage(BaseModel):
    items: list[ConversationOut]
    next_cursor: str | None


class MessageOut(AnswerDetails):
    id: uuid.UUID
    role: str
    content: str
    citations: list[Citation]
    source: str | None
    handover: bool
    feedback: str | None
    created_at: datetime


class ConversationDetail(ConversationOut):
    messages: list[MessageOut]


class FeedbackIn(BaseModel):
    # null removes the feedback.
    feedback: str | None = Field(default=None, pattern="^(like|dislike)$")


class FaqCreate(BaseModel):
    question: str = Field(min_length=5, max_length=500)
    answer: str = Field(min_length=1, max_length=10_000)
    is_published: bool = True

    @field_validator("question", "answer")
    @classmethod
    def _strip(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("empty")
        return stripped


class FaqUpdate(BaseModel):
    question: str | None = Field(default=None, min_length=5, max_length=500)
    answer: str | None = Field(default=None, min_length=1, max_length=10_000)
    is_published: bool | None = None

    @field_validator("question", "answer")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("empty")
        return stripped


class FaqOut(BaseModel):
    id: uuid.UUID
    question: str
    answer: str
    is_published: bool
    use_count: int
    category: str | None
    keywords: list[str]
    source_url: str | None
    # Whether similar questions can match it (false: only the exact wording does).
    has_embedding: bool
    created_at: datetime
    updated_at: datetime


class FaqSuggestion(BaseModel):
    id: uuid.UUID
    question: str
