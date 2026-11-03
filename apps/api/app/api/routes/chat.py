from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.embeddings import embedding_provider_from_settings
from app.ai.graph.builder import run_admission_graph
from app.ai.graph.nodes import intent_classifier
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import ModelPool
from app.api.deps import get_optional_user, get_session_factory
from app.core.config import settings
from app.db.models import User
from app.schemas.chat import ChatRequest, ChatResponse, Citation
from app.services import rag_service

router = APIRouter()

# Remembers which chat models are over quota across requests (like the VLM pool of the worker).
_chat_pool: ModelPool | None = None


def _rag_ready() -> bool:
    """OpenAI answers and embeds the question: it needs its key and a model list."""
    return bool(settings.openai_api_key and settings.chat_models)


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    user: User | None = Depends(get_optional_user),
    factory: async_sessionmaker[AsyncSession] | None = Depends(get_session_factory),
) -> ChatResponse:
    # Guests may chat. Identity comes only from the access token; a client-sent
    # candidate_id is ignored (docs/auth/01-auth-audit.md §8.4).
    if factory is None or not _rag_ready():
        # No database or no model keys: the deterministic scaffold (always a handover).
        result = run_admission_graph(payload.message, candidate_id=str(user.id) if user else None)
        return ChatResponse(**result)

    global _chat_pool
    if _chat_pool is None or list(_chat_pool.models) != settings.chat_models:
        _chat_pool = ModelPool(settings.chat_models)
    provider = embedding_provider_from_settings(settings)
    try:
        async with (
            OpenAIChat(
                settings.openai_api_key,
                base_url=settings.openai_api_base,
                timeout=settings.openai_timeout_seconds,
            ) as llm,
            factory() as db,
        ):
            result = await rag_service.answer_question(
                db,
                provider,
                llm.generate_json,
                _chat_pool,
                payload.message,
                top_k=settings.rag_top_k,
                min_similarity=settings.rag_min_similarity,
            )
    finally:
        await provider.aclose()
    return ChatResponse(
        answer=result.answer,
        intent=intent_classifier({"message": payload.message}).get("intent", "academic"),
        confidence=result.confidence,
        handover=result.handover,
        citations=[Citation(**citation) for citation in result.citations],
    )
