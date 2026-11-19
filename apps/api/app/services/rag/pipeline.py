"""The question pipeline: one chat turn, from the user's message to the answer.

    message
      1. exact FAQ match (question_key: no accents, case, punctuation; no API call)  ─► FAQ answer
      2. follow-up rewritten as a standalone question (query.py), exact FAQ match again ─► FAQ
      3. question embedded; closest published FAQs, the model keeps the one that
         really answers it (faq_service.semantic_candidates + faq_match.py)          ─► FAQ
      4-5. retrieval + grounded answer (retrieval.py, generation.py)                 ─► RAG answer
                                                                                    or handover

A FAQ answer is returned verbatim; no model writes it. `answer_turn` is the pipeline with its
models passed in (tests give fakes). `run_turn` builds the configured models (OpenAI embedding
and chat models) and falls back without them: exact FAQ only, then the deterministic scaffold,
which always hands over.

Saving the turn (conversation, messages) is the job of `chat_service`; this module only answers.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingError, EmbeddingProvider, embedding_provider_from_settings
from app.ai.graph.builder import run_admission_graph
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import ModelPool
from app.core.config import settings
from app.db.models import AnswerSource
from app.services import faq_service
from app.services.rag.faq_match import choose_faq
from app.services.rag.generation import answer_question
from app.services.rag.query import condense_question

FAQ_CITATION_TITLE = "Câu hỏi thường gặp"

# How a RAG outcome is recorded on the saved message.
RAG_REASON_SOURCE = {
    "answered": AnswerSource.RAG,
    "no_sources": AnswerSource.HANDOVER,
    "not_answerable": AnswerSource.HANDOVER,
}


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


async def answer_turn(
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
    """Steps 1 to 5. `history`: earlier (role, text) pairs, oldest first."""
    # 1. Exact FAQ match on the message as typed.
    match = await faq_service.match_exact(db, message)
    if match is not None:
        await faq_service.count_use(db, match.faq.id)
        return faq_answer(match)

    # 2. A follow-up becomes a standalone question.
    question = message
    if history:
        question = await condense_question(generate, pool, history, message)
        match = await faq_service.match_exact(db, question)
        if match is not None:
            await faq_service.count_use(db, match.faq.id)
            return faq_answer(match)

    # 3. Closest FAQs; the model keeps the one that answers (close is not enough).
    vector: list[float] | None = None
    try:
        [vector] = await provider.embed([question], task="query")
    except EmbeddingError:
        # Step 5 reports the failure as "not available" (no FAQ can be matched either).
        vector = None
    if vector is not None:
        candidates = await faq_service.semantic_candidates(
            db, provider, vector, min_similarity=faq_min_similarity
        )
        chosen = (
            await choose_faq(
                generate, pool, question, [(c.faq.question, c.faq.answer) for c in candidates]
            )
            if candidates
            else None
        )
        if chosen is not None:
            await faq_service.count_use(db, candidates[chosen].faq.id)
            return faq_answer(candidates[chosen])

    # 4-5. Retrieval and grounded answer (the embedding of step 3 is reused).
    result = await answer_question(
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


# --- configured models ---------------------------------------------------------------------------

# Remembers which chat models are over quota across requests (like the VLM pool of the worker).
_chat_pool: ModelPool | None = None


def models_configured() -> bool:
    """OpenAI answers and embeds the question: it needs its key and a model list."""
    return bool(settings.openai_api_key and settings.chat_models)


def _pool() -> ModelPool:
    global _chat_pool
    if _chat_pool is None or list(_chat_pool.models) != settings.chat_models:
        _chat_pool = ModelPool(settings.chat_models)
    return _chat_pool


def scaffold_answer(message: str, user_id: uuid.UUID | None) -> TurnAnswer:
    """No model keys: the deterministic scaffold (always a handover)."""
    result = run_admission_graph(message, candidate_id=str(user_id) if user_id else None)
    return TurnAnswer(
        result["answer"],
        AnswerSource.HANDOVER,
        bool(result["handover"]),
        float(result["confidence"]),
    )


async def run_turn(
    db: AsyncSession,
    message: str,
    *,
    user_id: uuid.UUID | None,
    history: list[tuple[str, str]],
) -> TurnAnswer:
    """The pipeline with the models from the settings, or its fallback without them."""
    if not models_configured():
        match = await faq_service.match_exact(db, message)
        if match is None:
            return scaffold_answer(message, user_id)
        await faq_service.count_use(db, match.faq.id)
        return faq_answer(match)
    provider = embedding_provider_from_settings(settings)
    try:
        async with OpenAIChat(
            settings.openai_api_key,
            base_url=settings.openai_api_base,
            timeout=settings.openai_timeout_seconds,
        ) as llm:
            return await answer_turn(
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
