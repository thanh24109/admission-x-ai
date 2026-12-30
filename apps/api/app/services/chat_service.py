"""Saved conversations and their messages (docs/chat/01-chat-and-faq.md).

Conversations belong to one signed-in user: anything else answers 404, so another user's
conversation cannot even be detected. Guests chat without saving (no `conversation_id`).

A saved turn: `open_turn` commits the user's message before any model is called (so a failure
never loses it) and returns the earlier messages; the answer comes from the question pipeline
(`services/rag/pipeline.py`); `save_answer` stores it. `retry` sends the same question again
without adding a second copy.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import delete, select, tuple_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    ChatConversation,
    ChatMessage,
    ChatTurnTrace,
    MessageFeedback,
    MessageRole,
)
from app.services.knowledge_document_service import DocumentError
from app.services.rag.pipeline import TurnAnswer

DEFAULT_TITLE = "Hội thoại mới"
TITLE_MAX_CHARS = 60
# Earlier messages read when rewriting a follow-up question.
HISTORY_MESSAGES = 6
MAX_MESSAGES_RETURNED = 200


class ConversationNotFound(DocumentError):
    status_code = 404
    code = "conversation_not_found"
    message = "Không tìm thấy cuộc trò chuyện."


class MessageNotFound(DocumentError):
    status_code = 404
    code = "message_not_found"
    message = "Không tìm thấy tin nhắn."


class FeedbackNotAllowed(DocumentError):
    status_code = 422
    code = "feedback_not_allowed"
    message = "Chỉ đánh giá được câu trả lời của trợ lý."


def _now() -> datetime:
    return datetime.now(UTC)


def title_from(text: str) -> str:
    line = " ".join(text.split())
    if len(line) <= TITLE_MAX_CHARS:
        return line
    return line[:TITLE_MAX_CHARS].rsplit(" ", 1)[0].rstrip(" ,.;:") + "…"


# --- conversations ------------------------------------------------------------------------------


def encode_cursor(conversation: ChatConversation) -> str:
    return f"{conversation.last_message_at.isoformat()}|{conversation.id}"


def _decode_cursor(cursor: str) -> tuple[datetime, uuid.UUID] | None:
    try:
        moment, identifier = cursor.split("|", 1)
        return datetime.fromisoformat(moment), uuid.UUID(identifier)
    except ValueError:
        return None


async def list_conversations(
    db: AsyncSession, user_id: uuid.UUID, *, limit: int = 30, cursor: str | None = None
) -> tuple[list[ChatConversation], str | None]:
    """Most recent first; the second value is the cursor of the next page."""
    query = (
        select(ChatConversation)
        .where(ChatConversation.user_id == user_id)
        .order_by(ChatConversation.last_message_at.desc(), ChatConversation.id.desc())
        .limit(limit + 1)
    )
    position = _decode_cursor(cursor) if cursor else None
    if position is not None:
        query = query.where(
            tuple_(ChatConversation.last_message_at, ChatConversation.id) < position
        )
    rows = list(await db.scalars(query))
    next_cursor = encode_cursor(rows[limit - 1]) if len(rows) > limit else None
    return rows[:limit], next_cursor


async def get_conversation(
    db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID, *, lock: bool = False
) -> ChatConversation:
    query = select(ChatConversation).where(
        ChatConversation.id == conversation_id, ChatConversation.user_id == user_id
    )
    conversation = await db.scalar(query.with_for_update() if lock else query)
    if conversation is None:
        raise ConversationNotFound()
    return conversation


async def create_conversation(
    db: AsyncSession, user_id: uuid.UUID, *, title: str | None = None
) -> ChatConversation:
    conversation = ChatConversation(user_id=user_id, title=title or DEFAULT_TITLE)
    db.add(conversation)
    await db.commit()
    await db.refresh(conversation)
    return conversation


async def rename_conversation(
    db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID, title: str
) -> ChatConversation:
    conversation = await get_conversation(db, user_id, conversation_id)
    conversation.title = title
    await db.commit()
    await db.refresh(conversation)
    return conversation


async def delete_conversation(
    db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID
) -> None:
    await db.delete(await get_conversation(db, user_id, conversation_id))
    await db.commit()


async def clear_messages(
    db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID
) -> ChatConversation:
    conversation = await get_conversation(db, user_id, conversation_id, lock=True)
    await db.execute(delete(ChatMessage).where(ChatMessage.conversation_id == conversation.id))
    conversation.message_count = 0
    await db.commit()
    await db.refresh(conversation)
    return conversation


async def list_messages(db: AsyncSession, conversation_id: uuid.UUID) -> list[ChatMessage]:
    """The latest messages, oldest first."""
    rows = await db.scalars(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(MAX_MESSAGES_RETURNED)
    )
    return list(reversed(list(rows)))


async def set_feedback(
    db: AsyncSession,
    user_id: uuid.UUID,
    conversation_id: uuid.UUID,
    message_id: uuid.UUID,
    feedback: MessageFeedback | None,
) -> ChatMessage:
    await get_conversation(db, user_id, conversation_id)
    message = await db.scalar(
        select(ChatMessage).where(
            ChatMessage.id == message_id, ChatMessage.conversation_id == conversation_id
        )
    )
    if message is None:
        raise MessageNotFound()
    if message.role != MessageRole.ASSISTANT.value:
        raise FeedbackNotAllowed()
    message.feedback = feedback.value if feedback else None
    await db.commit()
    await db.refresh(message)
    return message


# --- answering ----------------------------------------------------------------------------------


@dataclass(frozen=True)
class OpenedTurn:
    user_message: ChatMessage
    # Earlier messages for the rewrite, oldest first.
    history: list[tuple[str, str]]
    # A retry whose first attempt had already finished: nothing to answer.
    existing_answer: ChatMessage | None = None


async def _last_messages(db: AsyncSession, conversation_id: uuid.UUID, count: int):
    rows = await db.scalars(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(count)
    )
    return list(rows)


async def open_turn(
    db: AsyncSession, conversation: ChatConversation, text: str, *, retry: bool = False
) -> OpenedTurn:
    """Save the user's message (a retry reuses it) and commit before any model is called."""
    latest = await _last_messages(db, conversation.id, HISTORY_MESSAGES + 2)
    newest_first = list(latest)
    user_message: ChatMessage | None = None
    existing: ChatMessage | None = None
    if retry and newest_first:
        last = newest_first[0]
        if last.role == MessageRole.USER.value and last.content == text:
            user_message = last
            newest_first = newest_first[1:]
        elif (
            last.role == MessageRole.ASSISTANT.value
            and len(newest_first) > 1
            and newest_first[1].content == text
        ):
            existing, user_message = last, newest_first[1]
            newest_first = newest_first[2:]
    if user_message is None:
        user_message = ChatMessage(
            conversation_id=conversation.id, role=MessageRole.USER.value, content=text
        )
        db.add(user_message)
        if conversation.message_count == 0 and conversation.title == DEFAULT_TITLE:
            conversation.title = title_from(text)
        conversation.message_count += 1
        conversation.last_message_at = _now()
        await db.commit()
        await db.refresh(user_message)
        await db.refresh(conversation)
    history = [(m.role, m.content) for m in reversed(newest_first[:HISTORY_MESSAGES])]
    return OpenedTurn(user_message, history, existing)


def intent_columns(answer: TurnAnswer) -> dict[str, Any]:
    """The intent columns of a turn's trace (null when intent recognition did not run)."""
    frame = answer.intent_frame or {}
    return {
        "intent": frame.get("intent"),
        "intent_kind": frame.get("kind"),
        "slots": frame.get("slots") if frame else None,
    }


def answer_details(answer: TurnAnswer) -> dict[str, Any]:
    """chat_messages.details of an answer: only what it has (earlier messages hold '{}')."""
    details: dict[str, Any] = {}
    if answer.status:
        details["status"] = answer.status
    for key in ("points", "documents", "notices", "ticket_draft"):
        if value := getattr(answer, key):
            details[key] = value
    return details


async def save_answer(
    db: AsyncSession,
    conversation: ChatConversation,
    answer: TurnAnswer,
    *,
    question: str | None = None,
) -> ChatMessage:
    message = ChatMessage(
        conversation_id=conversation.id,
        role=MessageRole.ASSISTANT.value,
        content=answer.answer,
        citations=answer.citations,
        source=answer.source.value,
        details=answer_details(answer),
        handover=answer.handover,
        faq_id=answer.faq_id,
    )
    db.add(message)
    await db.flush()

    trace = ChatTurnTrace(
        conversation_id=conversation.id,
        user_id=conversation.user_id,
        message_id=message.id,
        question=(question or answer.answer)[:500],
        route_decision=answer.route_decision,
        route_confidence=answer.route_confidence,
        route_reason=answer.route_reason,
        latency_ms=answer.latency_ms,
        prompt_tokens=answer.prompt_tokens,
        completion_tokens=answer.completion_tokens,
        total_tokens=answer.total_tokens,
        tool_calls=answer.tool_calls,
        **intent_columns(answer),
    )
    db.add(trace)

    await db.execute(
        update(ChatConversation)
        .where(ChatConversation.id == conversation.id)
        .values(message_count=ChatConversation.message_count + 1, last_message_at=_now())
    )
    await db.commit()
    await db.refresh(message)
    await db.refresh(conversation)
    return message
