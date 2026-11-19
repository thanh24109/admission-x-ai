"""Step 5 of the question pipeline: retrieve, then answer only from what was retrieved.

1. Retrieve the closest passages (`retrieval.retrieve`). None above the threshold: handover.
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
from app.services.rag.citations import build_citations
from app.services.rag.prompts import (
    ANSWER_PROMPT,
    ANSWER_SCHEMA,
    HANDOVER_ANSWER,
    UNAVAILABLE_ANSWER,
)
from app.services.rag.retrieval import Source, retrieve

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


def sources_prompt(question: str, sources: list[Source]) -> str:
    """The user message: numbered sources ("[1] title — location"), then the question."""
    blocks = [
        f"[{i}] {source.title} — {source.location}\n{source.content}"
        for i, source in enumerate(sources, start=1)
    ]
    return "NGUỒN:\n\n" + "\n\n---\n\n".join(blocks) + f"\n\nCÂU HỎI: {question}"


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
) -> RagAnswer:
    try:
        sources = await retrieve(
            db,
            provider,
            question,
            top_k=top_k,
            min_similarity=min_similarity,
            vector=vector,
            filters=filters,
        )
    except EmbeddingError as exc:
        logger.warning("RAG retrieval failed: %s", exc.code)
        return RagAnswer(UNAVAILABLE_ANSWER, True, 0.0, reason=exc.code)
    if not sources:
        return RagAnswer(HANDOVER_ANSWER, True, 0.2, reason="no_sources")
    logger.info(
        "RAG retrieved %s chunks (best similarity %.2f)", len(sources), sources[0].similarity
    )
    try:
        reply = await pool.generate(
            lambda model: generate(
                model,
                system=ANSWER_PROMPT,
                user=sources_prompt(question, sources),
                schema=ANSWER_SCHEMA,
                name="academic_answer",
            )
        )
        data = json.loads(reply.text)
    except (AllModelsBusy, NoUsableModel, VlmError, ValueError) as exc:
        logger.warning("RAG answer failed: %s", getattr(exc, "code", type(exc).__name__))
        return RagAnswer(UNAVAILABLE_ANSWER, True, 0.0, sources=sources, reason="llm_unavailable")

    used = [
        sources[n - 1]
        for n in dict.fromkeys(data.get("sources") or [])
        if isinstance(n, int) and 1 <= n <= len(sources)
    ]
    answer = str(data.get("answer") or "").strip()
    if not data.get("answerable") or not answer or not used:
        return RagAnswer(
            HANDOVER_ANSWER, True, 0.3, sources=sources, model=reply.model, reason="not_answerable"
        )
    return RagAnswer(
        answer,
        False,
        min(0.95, 0.6 + max(s.similarity for s in used) / 2),
        citations=build_citations(used),
        sources=sources,
        model=reply.model,
        reason="answered",
    )
