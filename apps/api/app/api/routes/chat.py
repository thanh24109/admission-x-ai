"""POST /api/v1/chat — one question: FAQ first, then RAG (docs/chat/01-chat-and-faq.md).

Guests may chat; nothing is saved. A signed-in user who names a `conversation_id` of their own
gets the turn saved and follow-up questions understood from the earlier messages.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.embeddings import embedding_provider_from_settings
from app.ai.graph.builder import run_admission_graph
from app.ai.graph.nodes import intent_classifier
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import ModelPool
from app.api.deps import auth_error, get_optional_user, get_session_factory
from app.core.config import settings
from app.db.models import AnswerSource, ChatConversation, ChatMessage, User
from app.schemas.chat import ChatRequest, ChatResponse, Citation
from app.services import chat_service, faq_service
from app.services.chat_service import TurnAnswer
from app.services.knowledge_document_service import DocumentError

router = APIRouter()

# Remembers which chat models are over quota across requests (like the VLM pool of the worker).
_chat_pool: ModelPool | None = None


def _rag_ready() -> bool:
    """OpenAI answers and embeds the question: it needs its key and a model list."""
    return bool(settings.openai_api_key and settings.chat_models)


def _pool() -> ModelPool:
    global _chat_pool
    if _chat_pool is None or list(_chat_pool.models) != settings.chat_models:
        _chat_pool = ModelPool(settings.chat_models)
    return _chat_pool


def _scaffold(message: str, user: User | None) -> TurnAnswer:
    """No model keys: the deterministic scaffold (always a handover)."""
    result = run_admission_graph(message, candidate_id=str(user.id) if user else None)
    return TurnAnswer(
        result["answer"],
        AnswerSource.HANDOVER,
        bool(result["handover"]),
        float(result["confidence"]),
    )


async def _answer(
    db: AsyncSession, message: str, user: User | None, history: list[tuple[str, str]]
) -> TurnAnswer:
    if not _rag_ready():
        match = await faq_service.match_exact(db, message)
        if match is None:
            return _scaffold(message, user)
        await faq_service.count_use(db, match.faq.id)
        return chat_service.faq_answer(match)
    provider = embedding_provider_from_settings(settings)
    try:
        async with OpenAIChat(
            settings.openai_api_key,
            base_url=settings.openai_api_base,
            timeout=settings.openai_timeout_seconds,
        ) as llm:
            return await chat_service.answer_question(
                db,
                provider,
                llm.generate_json,
                _pool(),
                message,
                history=history,
                top_k=settings.rag_top_k,
                min_similarity=settings.rag_min_similarity,
                faq_min_similarity=settings.faq_min_similarity,
            )
    finally:
        await provider.aclose()


def _response(
    message: str,
    answer: str,
    *,
    confidence: float,
    handover: bool,
    citations: list[dict],
    source: str | None,
    conversation: ChatConversation | None = None,
    user_message: ChatMessage | None = None,
    saved: ChatMessage | None = None,
) -> ChatResponse:
    return ChatResponse(
        answer=answer,
        intent=intent_classifier({"message": message}).get("intent", "academic"),
        confidence=confidence,
        handover=handover,
        citations=[Citation(**citation) for citation in citations],
        source=source,
        conversation_id=conversation.id if conversation else None,
        conversation_title=conversation.title if conversation else None,
        user_message_id=user_message.id if user_message else None,
        message_id=saved.id if saved else None,
        created_at=saved.created_at if saved else None,
    )


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    user: User | None = Depends(get_optional_user),
    factory: async_sessionmaker[AsyncSession] | None = Depends(get_session_factory),
) -> ChatResponse:
    # Identity comes only from the access token; a client-sent candidate_id is ignored
    # (docs/auth/01-auth-audit.md §8.4).
    if payload.conversation_id is not None and user is None:
        raise auth_error(401, "not_authenticated", "Vui lòng đăng nhập để lưu cuộc trò chuyện.")
    if factory is None:
        result = _scaffold(payload.message, user)
        return _response(
            payload.message,
            result.answer,
            confidence=result.confidence,
            handover=result.handover,
            citations=[],
            source=None,
        )

    message = payload.message.strip()
    async with factory() as db:
        if payload.conversation_id is None or user is None:
            result = await _answer(db, message, user, [])
            await db.commit()  # the FAQ use counter
            return _response(
                message,
                result.answer,
                confidence=result.confidence,
                handover=result.handover,
                citations=result.citations,
                source=result.source.value,
            )

        try:
            conversation = await chat_service.get_conversation(db, user.id, payload.conversation_id)
        except DocumentError as exc:
            raise _http_error(exc) from exc
        turn = await chat_service.open_turn(db, conversation, message, retry=payload.retry)
        if turn.existing_answer is not None:
            saved = turn.existing_answer
            return _response(
                message,
                saved.content,
                confidence=1.0 if not saved.handover else 0.2,
                handover=saved.handover,
                citations=saved.citations or [],
                source=saved.source,
                conversation=conversation,
                user_message=turn.user_message,
                saved=saved,
            )
        result = await _answer(db, message, user, turn.history)
        saved = await chat_service.save_answer(db, conversation, result)
        return _response(
            message,
            result.answer,
            confidence=result.confidence,
            handover=result.handover,
            citations=result.citations,
            source=result.source.value,
            conversation=conversation,
            user_message=turn.user_message,
            saved=saved,
        )


def _http_error(exc: DocumentError) -> HTTPException:
    return auth_error(exc.status_code, exc.code, exc.message)
