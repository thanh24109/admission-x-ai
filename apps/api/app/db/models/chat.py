"""ORM models of the saved chat and the FAQ (Alembic 0008_chat_and_faq).

A `ChatConversation` belongs to one signed-in user; guests chat without saving. A `Faq` is a
question with an approved answer, matched before RAG (docs/chat/01-chat-and-faq.md).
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
from app.db.models.knowledge_index import Vector


class MessageRole(StrEnum):
    USER = "user"
    ASSISTANT = "assistant"


class AnswerSource(StrEnum):
    FAQ = "faq"  # the approved answer of a FAQ, no model involved
    RAG = "rag"  # written by the model from retrieved documents
    HANDOVER = "handover"  # nothing reliable found: offered to the academic staff
    UNAVAILABLE = "unavailable"  # embedding or answer model not reachable
    AGENT = "agent"  # multi-step answer derived with tool calling
    OUT_OF_SCOPE = "out_of_scope"  # out of academic affairs scope
    CLARIFY = "clarify"  # clarification required from student
    PERSONAL = "personal"  # about the asker's own data: pointed to the student portal
    DOCUMENTS = "documents"  # only a document was asked for: document cards


class MessageFeedback(StrEnum):
    LIKE = "like"
    DISLIKE = "dislike"


def _uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )


def _timestamp() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class ChatConversation(Base):
    __tablename__ = "chat_conversations"
    __table_args__ = (
        Index(
            "chat_conversations_user_recent_idx",
            "user_id",
            text("last_message_at desc"),
            text("id desc"),
        ),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(Text, nullable=False)
    message_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    created_at: Mapped[datetime] = _timestamp()
    # Order of the list: renaming a conversation does not move it.
    last_message_at: Mapped[datetime] = _timestamp()


class Faq(Base):
    __tablename__ = "faqs"
    __table_args__ = (
        Index("faqs_question_key_key", "question_key", unique=True),
        Index(
            "faqs_external_id_key",
            "external_id",
            unique=True,
            postgresql_where=text("external_id is not null"),
        ),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    question: Mapped[str] = mapped_column(Text, nullable=False)
    # Lowercase, no accents or punctuation: duplicates and exact matches.
    question_key: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"))
    use_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    # Id in the seed file (scripts/seed_faqs.py); null for FAQs written in the admin page.
    external_id: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str | None] = mapped_column(Text)
    keywords: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    # Where the answer can be checked; shown as the source of the answer.
    source_url: Mapped[str | None] = mapped_column(Text)
    # Vector of the question; null when it could not be created (exact matches still work).
    embedding: Mapped[list[float] | None] = mapped_column(Vector())
    embedding_provider: Mapped[str | None] = mapped_column(Text)
    embedding_model: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp()


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    __table_args__ = (Index("chat_messages_conversation_idx", "conversation_id", "created_at"),)

    id: Mapped[uuid.UUID] = _uuid_pk()
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("chat_conversations.id", ondelete="CASCADE"),
        nullable=False,
    )
    role: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    citations: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    source: Mapped[str | None] = mapped_column(Text)
    # status, points, documents and notices of an answer (Alembic 0020_chat_answer_details).
    details: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    handover: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    faq_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("faqs.id", ondelete="SET NULL")
    )
    feedback: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _timestamp()


class ChatTurnTrace(Base):
    """Execution trace of one question turn (Alembic 0011_agentic_chat)."""

    __tablename__ = "chat_turn_traces"
    __table_args__ = (
        Index("chat_turn_traces_conversation_idx", "conversation_id"),
        Index("chat_turn_traces_created_at_idx", text("created_at desc")),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    conversation_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("chat_conversations.id", ondelete="CASCADE"),
        nullable=True,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    message_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("chat_messages.id", ondelete="CASCADE"),
        nullable=True,
    )
    question: Mapped[str] = mapped_column(Text, nullable=False)
    route_decision: Mapped[str] = mapped_column(Text, nullable=False)
    route_confidence: Mapped[float] = mapped_column(nullable=False, server_default=text("1.0"))
    route_reason: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    model: Mapped[str | None] = mapped_column(Text)
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    prompt_tokens: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    completion_tokens: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    total_tokens: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    tool_calls: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    # The intent frame (Alembic 0012_intent_trace); null when INTENT_MODE=off.
    intent: Mapped[str | None] = mapped_column(Text)
    intent_kind: Mapped[str | None] = mapped_column(Text)
    slots: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = _timestamp()
