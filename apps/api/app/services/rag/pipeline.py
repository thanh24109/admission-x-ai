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

import logging
import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agents.academic.agent import run_academic_agent
from app.ai.embeddings import EmbeddingError, EmbeddingProvider, embedding_provider_from_settings
from app.ai.graph.builder import run_admission_graph
from app.ai.guardrails.injection import check_prompt_injection
from app.ai.guardrails.pii import mask_pii
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.routing.rules import RouteLabel, classify_route
from app.ai.vlm.pool import ModelPool, VlmError
from app.core.config import settings
from app.db.models import AnswerSource
from app.services import faq_service
from app.services.rag.faq_match import choose_faq
from app.services.rag.generation import answer_question
from app.services.rag.query import condense_question

logger = logging.getLogger(__name__)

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
    route_decision: str = "simple_retrieval"
    route_confidence: float = 1.0
    route_reason: str = ""
    latency_ms: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    tool_calls: list[dict[str, Any]] = field(default_factory=list)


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
        route_decision="faq",
        route_confidence=1.0,
        route_reason="Khớp câu hỏi thường gặp",
    )


async def answer_turn(
    db: AsyncSession,
    provider: EmbeddingProvider,
    generate,  # generate(model, *, system, user, schema, name) -> JSON text
    pool: ModelPool,
    message: str,
    *,
    user_id: uuid.UUID | None = None,
    history: list[tuple[str, str]] | None = None,
    top_k: int = 6,
    min_similarity: float = 0.3,
    faq_min_similarity: float = 0.45,
    filters: dict[str, Any] | None = None,
    llm: OpenAIChat | None = None,
) -> TurnAnswer:
    """Steps 1 to 5. `history`: earlier (role, text) pairs, oldest first."""
    # 0. Input Guardrails: detect prompt injection
    injection = check_prompt_injection(message)
    if injection.is_injection:
        return TurnAnswer(
            "Yêu cầu của bạn chứa câu lệnh không hợp lệ hoặc cố gắng can thiệp vào quy tắc hệ thống. "
            "Trợ lý chỉ hỗ trợ giải đáp quy chế và thủ tục học vụ chính thức của Trường Đại học Điện lực.",
            AnswerSource.UNAVAILABLE,
            False,
            1.0,
            route_decision="guardrail_blocked",
            route_confidence=1.0,
            route_reason=injection.reason or "Phát hiện chỉ thị prompt injection",
        )

    clean_message = mask_pii(message)

    # 1. Exact FAQ match on the message as typed.
    match = await faq_service.match_exact(db, clean_message)
    if match is not None:
        await faq_service.count_use(db, match.faq.id)
        ans = faq_answer(match)
        ans.route_decision = "exact_faq"
        ans.route_reason = "Khớp chính xác câu hỏi thường gặp"
        return ans

    # 2. A follow-up becomes a standalone question.
    question = clean_message
    if history:
        question = await condense_question(generate, pool, history, clean_message)
        match = await faq_service.match_exact(db, question)
        if match is not None:
            await faq_service.count_use(db, match.faq.id)
            ans = faq_answer(match)
            ans.route_decision = "exact_faq_condensed"
            ans.route_reason = "Khớp chính xác câu hỏi thường gặp sau khi viết lại"
            return ans

    # 3. Router decision
    route_decision = "simple_retrieval"
    route_confidence = 1.0
    route_reason = ""
    if settings.router_mode == "rules":
        decision = classify_route(question)
        route_decision = decision.label.value
        route_confidence = decision.confidence
        route_reason = decision.reason

        if decision.label == RouteLabel.OUT_OF_SCOPE:
            return TurnAnswer(
                "Xin lỗi, câu hỏi của bạn nằm ngoài phạm vi tư vấn quy chế và học vụ của Trường Đại học Điện lực. "
                "Bạn vui lòng đặt câu hỏi liên quan đến chương trình đào tạo, đăng ký tín chỉ, điểm rèn luyện, "
                "học phí hoặc xét tốt nghiệp nhé!",
                AnswerSource.OUT_OF_SCOPE,
                False,
                decision.confidence,
                route_decision=decision.label.value,
                route_confidence=decision.confidence,
                route_reason=decision.reason,
            )

        if decision.label == RouteLabel.UNCERTAIN:
            return TurnAnswer(
                "Câu hỏi của bạn chưa đủ thông tin hoặc khá ngắn. Bạn có thể diễn đạt rõ hơn thắc mắc về học vụ "
                "hoặc quy chế mà bạn cần trợ giúp được không?",
                AnswerSource.CLARIFY,
                False,
                decision.confidence,
                route_decision=decision.label.value,
                route_confidence=decision.confidence,
                route_reason=decision.reason,
            )

        if decision.label == RouteLabel.MULTI_STEP_RETRIEVAL:
            if user_id is None:
                route_reason = f"{decision.reason} (Khách vãng lai fallback sang Standard RAG)"
            else:
                route_reason = decision.reason
                if llm is not None:
                    try:
                        agent_res = await run_academic_agent(
                            db,
                            provider,
                            llm,
                            pool,
                            question,
                            history=history,
                        )
                        return TurnAnswer(
                            answer=agent_res.answer,
                            source=AnswerSource.AGENT if not agent_res.handover else AnswerSource.HANDOVER,
                            handover=agent_res.handover,
                            confidence=agent_res.confidence,
                            citations=agent_res.citations,
                            route_decision=route_decision,
                            route_confidence=route_confidence,
                            route_reason=route_reason or "Tác tử học vụ đa bước (Academic Agent)",
                            tool_calls=agent_res.tool_calls,
                            prompt_tokens=agent_res.prompt_tokens,
                            completion_tokens=agent_res.completion_tokens,
                            total_tokens=agent_res.total_tokens,
                            latency_ms=agent_res.latency_ms,
                        )
                    except (RuntimeError, ValueError, TypeError, VlmError, OSError) as exc:
                        logger.warning(
                            "Academic agent error, falling back to Standard RAG: %s", exc
                        )
                        route_reason = f"{route_reason} (Agent lỗi, fallback Standard RAG)"

    # 4. Closest FAQs; the model keeps the one that answers (close is not enough).
    vector: list[float] | None = None
    try:
        [vector] = await provider.embed([question], task="query")
    except EmbeddingError:
        # Step 5 reports the failure as "not available" (no FAQ can be matched either).
        vector = None
    if vector is not None and route_decision != RouteLabel.MULTI_STEP_RETRIEVAL.value:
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
            ans = faq_answer(candidates[chosen])
            ans.route_decision = route_decision
            ans.route_confidence = route_confidence
            ans.route_reason = route_reason or "Khớp ngữ nghĩa câu hỏi thường gặp"
            return ans

    # 5. Retrieval and grounded answer (the embedding of step 4 is reused).
    result = await answer_question(
        db,
        provider,
        generate,
        pool,
        question,
        top_k=top_k,
        min_similarity=min_similarity,
        vector=vector,
        filters=filters,
    )
    return TurnAnswer(
        result.answer,
        RAG_REASON_SOURCE.get(result.reason, AnswerSource.UNAVAILABLE),
        result.handover,
        result.confidence,
        citations=result.citations,
        route_decision=route_decision,
        route_confidence=route_confidence,
        route_reason=route_reason or "Truy vấn tri thức quy chế (Standard RAG)",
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
        route_decision="scaffold",
        route_confidence=float(result["confidence"]),
        route_reason="Hệ thống chạy chế độ scaffold",
    )


async def run_turn(
    db: AsyncSession,
    message: str,
    *,
    user_id: uuid.UUID | None,
    history: list[tuple[str, str]],
    filters: dict[str, Any] | None = None,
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
            answer = await answer_turn(
                db,
                provider,
                llm.generate_json,
                _pool(),
                message,
                user_id=user_id,
                history=history,
                top_k=settings.rag_top_k,
                min_similarity=settings.rag_min_similarity,
                faq_min_similarity=settings.faq_min_similarity,
                filters=filters,
                llm=llm,
            )
            answer.prompt_tokens = llm.total_prompt_tokens
            answer.completion_tokens = llm.total_completion_tokens
            answer.total_tokens = llm.total_tokens
            answer.latency_ms = llm.total_latency_ms
            return answer
    finally:
        await provider.aclose()
