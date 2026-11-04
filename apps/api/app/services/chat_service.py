"""Saved conversations and one chat turn (docs/chat/01-chat-and-faq.md).

Conversations belong to one signed-in user: anything else answers 404, so another user's
conversation cannot even be detected. Guests chat without saving (no `conversation_id`).

A turn: the question is rewritten as a standalone one when the conversation has earlier messages
("thế loại giỏi thì sao?"), matched against the FAQ (exact text, then the closest ones checked by
the model) and only then sent to RAG. The user's message is committed before the models are called, so a failure
never loses it; `retry` sends the same question again without adding a second copy.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import delete, select, tuple_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingError, EmbeddingProvider
from app.ai.vlm.pool import ModelPool
from app.db.models import (
    AnswerSource,
    ChatConversation,
    ChatMessage,
    MessageFeedback,
    MessageRole,
)
from app.services import faq_service, rag_service
from app.services.knowledge_document_service import DocumentError

DEFAULT_TITLE = "Hội thoại mới"
TITLE_MAX_CHARS = 60
# Earlier messages read when rewriting a follow-up question.
HISTORY_MESSAGES = 6
MAX_MESSAGES_RETURNED = 200
FAQ_CITATION_TITLE = "Câu hỏi thường gặp"

RAG_REASON_SOURCE = {
    "answered": AnswerSource.RAG,
    "no_sources": AnswerSource.HANDOVER,
    "not_answerable": AnswerSource.HANDOVER,
}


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


@dataclass
class TurnAnswer:
    answer: str
    source: AnswerSource
    handover: bool
    confidence: float
    citations: list[dict[str, Any]] = field(default_factory=list)
    faq_id: uuid.UUID | None = None


def faq_answer(match: faq_service.FaqMatch) -> TurnAnswer:
    return TurnAnswer(
        match.faq.answer,
        AnswerSource.FAQ,
        False,
        match.similarity,
        citations=[
            {
                "title": FAQ_CITATION_TITLE,
                "source": match.faq.question,
                "excerpt": match.faq.answer,
                "relevance": round(match.similarity * 100),
                "url": match.faq.source_url,
            }
        ],
        faq_id=match.faq.id,
    )


async def answer_question(
    db: AsyncSession,
    provider: EmbeddingProvider,
    generate,  # generate(model, *, system, user, schema, name) -> JSON text
    pool: ModelPool,
    message: str,
    *,
    history: list[tuple[str, str]] | None = None,
    top_k: int = 6,
    min_similarity: float = 0.3,
    faq_min_similarity: float = 0.45,
) -> TurnAnswer:
    """FAQ first, then RAG. `history`: earlier (role, text) pairs, oldest first."""
    match = await faq_service.match_exact(db, message)
    if match is not None:
        await faq_service.count_use(db, match.faq.id)
        return faq_answer(match)

    question = message
    if history:
        question = await rag_service.condense_question(generate, pool, history, message)
        match = await faq_service.match_exact(db, question)
        if match is not None:
            await faq_service.count_use(db, match.faq.id)
            return faq_answer(match)

    vector: list[float] | None = None
    try:
        [vector] = await provider.embed([question], task="query")
    except EmbeddingError:
        # answer_question reports the failure as "not available" (no FAQ can be matched either).
        vector = None
    if vector is not None:
        candidates = await faq_service.semantic_candidates(
            db, provider, vector, min_similarity=faq_min_similarity
        )
        # Close is not enough: the model picks the answer that fits, it writes nothing.
        chosen = (
            await rag_service.choose_faq(
                generate, pool, question, [(c.faq.question, c.faq.answer) for c in candidates]
            )
            if candidates
            else None
        )
        if chosen is not None:
            await faq_service.count_use(db, candidates[chosen].faq.id)
            return faq_answer(candidates[chosen])

    result = await rag_service.answer_question(
        db,
        provider,
        generate,
        pool,
        question,
        top_k=top_k,
        min_similarity=min_similarity,
        vector=vector,
    )
    return TurnAnswer(
        result.answer,
        RAG_REASON_SOURCE.get(result.reason, AnswerSource.UNAVAILABLE),
        result.handover,
        result.confidence,
        citations=result.citations,
    )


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


async def save_answer(
    db: AsyncSession, conversation: ChatConversation, answer: TurnAnswer
) -> ChatMessage:
    message = ChatMessage(
        conversation_id=conversation.id,
        role=MessageRole.ASSISTANT.value,
        content=answer.answer,
        citations=answer.citations,
        source=answer.source.value,
        handover=answer.handover,
        faq_id=answer.faq_id,
    )
    db.add(message)
    await db.execute(
        update(ChatConversation)
        .where(ChatConversation.id == conversation.id)
        .values(message_count=ChatConversation.message_count + 1, last_message_at=_now())
    )
    await db.commit()
    await db.refresh(message)
    await db.refresh(conversation)
    return message
