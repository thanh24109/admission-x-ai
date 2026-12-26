"""Step 5 of the question pipeline: retrieve, then answer only from what was retrieved.

1. Retrieve the best passages (`retrieval.search`: BM25 + vector, cohort and validity rules).
   None left: handover.
2. Send them as numbered sources to the chat model (OPENAI_CHAT_MODELS through the ModelPool)
   with a strict JSON schema: whether the sources answer the question, the answer, and the
   numbers of the sources it used.
3. Gate: the model says the sources do not answer, or the answer cites nothing, gives a handover;
   otherwise the answer is returned with citations of the sources it used.

`RagAnswer.reason` tells which way it went (answered, no_sources, not_answerable,
llm_unavailable or an embedding error code). Logs carry counts and similarities only, never the
question or the document text.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingError, EmbeddingProvider
from app.ai.vlm.pool import AllModelsBusy, ModelPool, NoUsableModel, VlmError
from app.core.config import settings
from app.services.rag.citations import build_citations
from app.services.rag.prompts import (
    ANSWER_PROMPT,
    ANSWER_SCHEMA,
    HANDOVER_ANSWER,
    UNAVAILABLE_ANSWER,
)
from app.services.rag.retrieval import Retrieval, Source, search

logger = logging.getLogger(__name__)


@dataclass
class RagAnswer:
    answer: str
    handover: bool
    confidence: float
    citations: list[dict[str, Any]] = field(default_factory=list)
    sources: list[Source] = field(default_factory=list)
    model: str | None = None
    reason: str = ""
    retrieval: Retrieval | None = None


def cohort_line(cohort: int | None, needs_cohort: bool) -> str:
    """What the answer model is told about the student's cohort (Dxx = enrolled in 2005 + xx)."""
    if cohort is not None:
        return f"KHÓA CỦA SINH VIÊN: D{cohort} (khóa tuyển sinh năm {2005 + cohort})."
    if needs_cohort:
        return (
            "KHÓA CỦA SINH VIÊN: chưa biết. Quy chế đào tạo khác nhau theo khóa: nếu câu trả lời "
            "phụ thuộc khóa, nêu riêng từng trường hợp theo đúng nguồn và đề nghị sinh viên cho "
            "biết khóa."
        )
    return "KHÓA CỦA SINH VIÊN: chưa biết."


def sources_prompt(
    question: str, sources: list[Source], *, cohort: int | None = None, needs_cohort: bool = False
) -> str:
    """The user message: numbered sources ("[1] title — location"), the cohort, the question."""
    blocks = [
        f"[{i}] {source.title} — {source.location}\n{source.content}"
        for i, source in enumerate(sources, start=1)
    ]
    return (
        "NGUỒN:\n\n"
        + "\n\n---\n\n".join(blocks)
        + f"\n\n{cohort_line(cohort, needs_cohort)}\nCÂU HỎI: {question}"
    )


async def answer_question(
    db: AsyncSession,
    provider: EmbeddingProvider,
    generate,  # generate(model, *, system, user, schema, name) -> JSON text
    pool: ModelPool,
    question: str,
    *,
    top_k: int = 6,
    min_similarity: float = 0.3,
    vector: list[float] | None = None,
    filters: dict[str, Any] | None = None,
    cohort: int | None = None,
) -> RagAnswer:
    try:
        found = await search(
            db,
            provider,
            question,
            top_k=top_k,
            min_similarity=min_similarity,
            vector=vector,
            filters=filters,
            cohort=cohort,
            default_cohort=settings.rag_default_cohort,
            new_cohort=settings.rag_new_cohort,
            mode=settings.rag_retrieval_mode,
            vector_weight=settings.rag_vector_weight,
            vector_unaccented=settings.rag_vector_unaccented,
        )
    except EmbeddingError as exc:
        logger.warning("RAG retrieval failed: %s", exc.code)
        return RagAnswer(UNAVAILABLE_ANSWER, True, 0.0, reason=exc.code)
    sources = found.sources
    if not sources:
        return RagAnswer(HANDOVER_ANSWER, True, 0.2, reason="no_sources", retrieval=found)
    logger.info(
        "RAG retrieved %s chunks (%s, %s keyword / %s vector candidates, best similarity %.2f)",
        len(sources),
        found.mode,
        found.keyword_hits,
        found.vector_hits,
        max(source.similarity for source in sources),
    )
    try:
        reply = await pool.generate(
            lambda model: generate(
                model,
                system=ANSWER_PROMPT,
                user=sources_prompt(
                    question, sources, cohort=cohort, needs_cohort=found.needs_cohort
                ),
                schema=ANSWER_SCHEMA,
                name="academic_answer",
            )
        )
        data = json.loads(reply.text)
    except (AllModelsBusy, NoUsableModel, VlmError, ValueError) as exc:
        logger.warning("RAG answer failed: %s", getattr(exc, "code", type(exc).__name__))
        return RagAnswer(
            UNAVAILABLE_ANSWER,
            True,
            0.0,
            sources=sources,
            reason="llm_unavailable",
            retrieval=found,
        )

    used = [
        sources[n - 1]
        for n in dict.fromkeys(data.get("sources") or [])
        if isinstance(n, int) and 1 <= n <= len(sources)
    ]
    answer = str(data.get("answer") or "").strip()
    if not data.get("answerable") or not answer or not used:
        return RagAnswer(
            HANDOVER_ANSWER,
            True,
            0.3,
            sources=sources,
            model=reply.model,
            reason="not_answerable",
            retrieval=found,
        )
    return RagAnswer(
        answer,
        False,
        min(0.95, 0.6 + max(s.similarity for s in used) / 2),
        citations=build_citations(used),
        sources=sources,
        model=reply.model,
        reason="answered",
        retrieval=found,
    )
