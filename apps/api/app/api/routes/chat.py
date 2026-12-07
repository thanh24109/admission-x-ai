"""POST /api/v1/chat — one question: FAQ first, then RAG (docs/chat/01-chat-and-faq.md).

The answer comes from the question pipeline (`services/rag/pipeline.py`); this route only
handles identity, saving the turn and the response shape.

Guests may chat; nothing is saved. A signed-in user who names a `conversation_id` of their own
gets the turn saved and follow-up questions understood from the earlier messages.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.graph.nodes import intent_classifier
from app.ai.intents import UserProfile
from app.api.deps import auth_error, get_optional_user, get_session_factory
from app.db.models import ChatConversation, ChatMessage, ChatTurnTrace, User
from app.schemas.chat import ChatRequest, ChatResponse, Citation
from app.services import chat_service
from app.services.knowledge_document_service import DocumentError
from app.services.rag.pipeline import run_turn, scaffold_answer

router = APIRouter()


def _profile(user: User | None) -> UserProfile | None:
    """What the users table knows about the asker, for the intent slots (cohort, department)."""
    if user is None:
        return None
    return UserProfile(
        academic_year=user.academic_year, department=user.department, class_name=user.class_name
    )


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
    route_decision: str | None = None,
    route_confidence: float | None = None,
    route_reason: str | None = None,
    latency_ms: int | None = None,
    tool_calls: list[dict] | None = None,
    flow: list[dict] | None = None,
    intent_frame: dict | None = None,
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
        route_decision=route_decision,
        route_confidence=route_confidence,
        route_reason=route_reason,
        latency_ms=latency_ms,
        tool_calls=tool_calls or [],
        flow=flow or [],
        intent_frame=intent_frame,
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
        result = scaffold_answer(payload.message, user.id if user else None)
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
            result = await run_turn(
                db,
                message,
                user_id=user.id if user else None,
                history=[],
                profile=_profile(user),
            )
            trace = ChatTurnTrace(
                conversation_id=None,
                user_id=user.id if user else None,
                message_id=None,
                question=message[:500],
                route_decision=result.route_decision,
                route_confidence=result.route_confidence,
                route_reason=result.route_reason,
                latency_ms=result.latency_ms,
                prompt_tokens=result.prompt_tokens,
                completion_tokens=result.completion_tokens,
                total_tokens=result.total_tokens,
                tool_calls=result.tool_calls,
                **chat_service.intent_columns(result),
            )
            db.add(trace)
            await db.commit()  # the FAQ use counter and trace
            return _response(
                message,
                result.answer,
                confidence=result.confidence,
                handover=result.handover,
                citations=result.citations,
                source=result.source.value,
                route_decision=result.route_decision,
                route_confidence=result.route_confidence,
                route_reason=result.route_reason,
                latency_ms=result.latency_ms,
                tool_calls=result.tool_calls,
                flow=result.flow,
                intent_frame=result.intent_frame,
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
        result = await run_turn(
            db, message, user_id=user.id, history=turn.history, profile=_profile(user)
        )
        saved = await chat_service.save_answer(
            db, conversation, result, question=turn.user_message.content
        )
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
            route_decision=result.route_decision,
            route_confidence=result.route_confidence,
            route_reason=result.route_reason,
            latency_ms=result.latency_ms,
            tool_calls=result.tool_calls,
            flow=result.flow,
            intent_frame=result.intent_frame,
        )


def _http_error(exc: DocumentError) -> HTTPException:
    return auth_error(exc.status_code, exc.code, exc.message)
