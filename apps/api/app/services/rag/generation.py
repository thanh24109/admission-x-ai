"""Step 5 of the question pipeline: retrieve, then answer only from what was retrieved.

Same flow as crawldataepu chatbot/tra_loi.py (docs/rag-epu/PLAN.md R3):

1. Retrieve the best passages (`retrieval.search`: BM25 + vector, cohort and validity rules).
   None left: "not found", with the closest documents.
2. Send them as numbered passages ("=== ĐOẠN n ===") with the student's cohort to the chat model
   (the ModelPool: OpenAI, then Gemini), strict JSON: a `status` (answered, not_found, personal,
   document_request, out_of_scope) and, when answered, points that each quote a passage word
   for word.
3. Check every point (`quote_check.check_points`): quotes really in the passage, numbers in the
   quotes. Wrong ones are sent back once for a correction; what is still wrong is dropped. No
   point left: "not found" with the closest documents.
4. Citations are the checked quotes (`citations.quote_citations`); notices say which cohort's
   regulation the answer follows (or that it depends on the cohort) and which cited documents
   still need their validity confirmed.

`RagAnswer.reason` tells which way it went (answered, no_sources, not_answerable, personal,
document_request, out_of_scope, llm_unavailable or an embedding error code). Logs carry counts
only, never the question or the document text.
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
from app.services.epu_corpus import COHORTS
from app.services.rag.citations import answer_text, citation, quote_citations, short_name
from app.services.rag.documents import DocumentCard, find_documents
from app.services.rag.keywords import FIRST_COHORT_YEAR
from app.services.rag.prompts import (
    ANSWER_PROMPT,
    ANSWER_SCHEMA,
    CORRECTION_HEADER,
    DOCUMENTS_ANSWER,
    HANDOVER_ANSWER,
    NO_DOCUMENTS_ANSWER,
    OUT_OF_SCOPE_ANSWER,
    PASSAGES_ONLY_ANSWER,
    PERSONAL_ANSWER,
    UNAVAILABLE_ANSWER,
)
from app.services.rag.quote_check import CheckedPoint, check_points
from app.services.rag.retrieval import Retrieval, Source, search

logger = logging.getLogger(__name__)

# The first answer and one correction.
ANSWER_ATTEMPTS = 2
# Passages shown when the answer model is down.
FALLBACK_PASSAGES = 3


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
    # answered | not_found | personal | document_request | out_of_scope | unavailable
    status: str = "answered"
    # {text, citations: [n…]} per point of an answered question.
    points: list[dict[str, Any]] = field(default_factory=list)
    documents: list[dict[str, Any]] = field(default_factory=list)
    # {kind: cohort | cohort_unknown | to_verify, text, …}
    notices: list[dict[str, Any]] = field(default_factory=list)
    # What the quote check did: attempts, points kept and dropped, errors of the last check.
    check: dict[str, Any] = field(default_factory=dict)


def cohort_line(cohort: int | None, needs_cohort: bool) -> str:
    """What the answer model is told about the student's cohort (Dxx = enrolled in 2005 + xx)."""
    if cohort is not None:
        return (
            f"Khóa của sinh viên: D{cohort}, tức khóa tuyển sinh năm {FIRST_COHORT_YEAR + cohort}"
        )
    default = settings.rag_default_cohort
    if needs_cohort:
        return (
            f"Khóa của sinh viên: chưa biết, trả lời theo khóa D{default} (khóa tuyển sinh năm "
            f"{FIRST_COHORT_YEAR + default})"
        )
    return "Khóa của sinh viên: chưa biết"


def passages_prompt(
    question: str,
    sources: list[Source],
    *,
    cohort: int | None = None,
    needs_cohort: bool = False,
    queries: list[str] | None = None,
) -> str:
    """The user message: numbered passages as they were indexed, the cohort, the question."""
    blocks = "\n\n".join(
        f"=== ĐOẠN {i} ===\n{source.content}" for i, source in enumerate(sources, start=1)
    )
    return (
        f"{blocks}\n\n=== HẾT CÁC ĐOẠN ===\n{cohort_line(cohort, needs_cohort)}\n"
        + (f"THUẬT NGỮ VĂN BẢN LIÊN QUAN: {'; '.join(queries)}\n" if queries else "")
        + f"CÂU HỎI: {question}"
    )


# Kept for callers of the earlier name.
sources_prompt = passages_prompt


def cohort_choices() -> list[dict[str, Any]]:
    """The cohort groups of the training regulations, for the "choose your cohort" buttons."""
    groups = sorted(set(COHORTS.values()))
    choices = []
    for low, high in groups:
        if low <= 0:
            label = f"Khóa D{high} trở về trước"
        elif high >= 99:
            label = f"Từ khóa D{low} (tuyển sinh {FIRST_COHORT_YEAR + low})"
        else:
            label = f"Khóa D{low}–D{high}"
        choices.append({"label": label, "cohort": high if low <= 0 else low})
    return choices


def _cohort_range(source: Source) -> str:
    low, high = source.cohort_from or 0, source.cohort_to
    if low <= 0:
        return f"khóa D{high} trở về trước"
    if high is None or high >= 99:
        return f"khóa D{low} trở đi"
    return f"khóa D{low}–D{high}"


def build_notices(
    used: list[Source], *, cohort: int | None, needs_cohort: bool
) -> list[dict[str, Any]]:
    """Cohort notice (option A: never ask first; say it only when the cohort matters) and the
    cited documents whose validity must still be confirmed."""
    notices: list[dict[str, Any]] = []
    bound = [source for source in used if source.cohort_bound]
    if bound and cohort is not None:
        applied = next(
            (
                s
                for s in bound
                if (s.cohort_from or 0)
                <= cohort
                <= (s.cohort_to if s.cohort_to is not None else 99)
            ),
            bound[0],
        )
        notices.append(
            {
                "kind": "cohort",
                "text": f"Áp dụng cho khóa D{cohort} · {short_name(applied) or applied.title}",
                "cohort": cohort,
                "document_id": str(applied.document_id),
            }
        )
    elif bound and needs_cohort:
        main = bound[0]
        notices.append(
            {
                "kind": "cohort_unknown",
                "text": (
                    "Quy chế đào tạo khác nhau theo khóa. Mình đang trả lời theo "
                    f"{short_name(main) or main.title} (áp dụng cho {_cohort_range(main)}). "
                    "Nếu bạn thuộc khóa khác, chọn khóa của bạn để xem đúng quy định."
                ),
                "options": cohort_choices(),
            }
        )
    seen: set[str] = set()
    for source in used:
        key = str(source.document_id)
        if source.validity != "to_verify" or key in seen:
            continue
        seen.add(key)
        number = source.issuing_number or "không số"
        notices.append(
            {
                "kind": "to_verify",
                "text": (
                    f"{source.title} ({number}): cần xác nhận lại hiệu lực. "
                    f"{source.validity_note or ''}"
                ).strip(),
                "document_id": key,
            }
        )
    return notices


async def _documents(
    db: AsyncSession,
    provider: EmbeddingProvider,
    question: str,
    sources: list[Source],
) -> list[dict[str, Any]]:
    try:
        cards: list[DocumentCard] = await find_documents(db, provider, question, sources=sources)
    except Exception:  # the list is a help; the answer stands without it
        logger.warning("Document search failed", exc_info=True)
        return []
    return [card.as_dict() for card in cards]


async def answer_question(
    db: AsyncSession,
    provider: EmbeddingProvider,
    generate,  # generate(model, *, system, user, schema, name) -> JSON text
    pool: ModelPool,
    question: str,
    *,
    top_k: int = 8,
    min_similarity: float = 0.3,
    vector: list[float] | None = None,
    filters: dict[str, Any] | None = None,
    cohort: int | None = None,
    queries: list[str] | None = None,
) -> RagAnswer:
    """`queries`: the question in the documents' terms (intent step), searched along with it."""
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
            add_new_cohort=False,
            extra_queries=queries,
            extra_weight=settings.rag_extra_query_weight,
        )
    except EmbeddingError as exc:
        logger.warning("RAG retrieval failed: %s", exc.code)
        return RagAnswer(UNAVAILABLE_ANSWER, True, 0.0, reason=exc.code, status="unavailable")
    sources = found.sources
    if not sources:
        return RagAnswer(
            HANDOVER_ANSWER,
            True,
            0.2,
            reason="no_sources",
            retrieval=found,
            status="not_found",
            documents=await _documents(db, provider, question, []),
        )
    logger.info(
        "RAG retrieved %s chunks (%s, %s keyword / %s vector candidates)",
        len(sources),
        found.mode,
        found.keyword_hits,
        found.vector_hits,
    )

    passages = [source.content for source in sources]
    prompt = passages_prompt(
        question, sources, cohort=cohort, needs_cohort=found.needs_cohort, queries=queries
    )
    good: list[CheckedPoint] = []
    errors: list[str] = []
    correction = ""
    model: str | None = None
    attempts = 0
    proposed = 0
    status = "answered"
    try:
        for _ in range(ANSWER_ATTEMPTS):
            attempts += 1
            reply = await pool.generate(
                lambda name, user=prompt + correction: generate(
                    name,
                    system=ANSWER_PROMPT,
                    user=user,
                    schema=ANSWER_SCHEMA,
                    name="academic_answer",
                )
            )
            model = reply.model
            data = json.loads(reply.text)
            status = str(data.get("status") or "not_found")
            if status != "answered":
                if correction and good:
                    status = "answered"  # the correction gave up: keep the points that passed
                break
            proposed = len(data.get("points") or [])
            checked, errors = check_points(data.get("points"), passages, question)
            good = checked if len(checked) >= len(good) else good
            if not errors and good:
                break
            correction = f"\n\n{CORRECTION_HEADER}\n" + "\n".join(errors or ["Chưa có ý nào."])
    except (AllModelsBusy, NoUsableModel, VlmError, ValueError) as exc:
        logger.warning("RAG answer failed: %s", getattr(exc, "code", type(exc).__name__))
        if not good:
            return RagAnswer(
                PASSAGES_ONLY_ANSWER,
                True,
                0.0,
                citations=[
                    citation(source, number=n)
                    for n, source in enumerate(sources[:FALLBACK_PASSAGES], 1)
                ],
                sources=sources,
                model=model,
                reason="llm_unavailable",
                retrieval=found,
                status="unavailable",
            )
        status = "answered"
    check = {"attempts": attempts, "proposed": proposed, "kept": len(good), "errors": len(errors)}

    if status == "personal":
        return RagAnswer(
            PERSONAL_ANSWER, False, 0.8, sources=sources, model=model, reason="personal",
            retrieval=found, status="personal", check=check,
        )  # fmt: skip
    if status == "out_of_scope":
        return RagAnswer(
            OUT_OF_SCOPE_ANSWER, False, 0.8, sources=sources, model=model,
            reason="out_of_scope", retrieval=found, status="out_of_scope", check=check,
        )  # fmt: skip
    if status == "document_request":
        documents = await _documents(db, provider, question, sources)
        return RagAnswer(
            DOCUMENTS_ANSWER if documents else NO_DOCUMENTS_ANSWER, False, 0.8,
            sources=sources, model=model, reason="document_request", retrieval=found,
            status="document_request", documents=documents, check=check,
        )  # fmt: skip
    if status != "answered" or not good:
        return RagAnswer(
            HANDOVER_ANSWER, True, 0.3, sources=sources, model=model, reason="not_answerable",
            retrieval=found, status="not_found", check=check,
            documents=await _documents(db, provider, question, sources),
        )  # fmt: skip

    citations, points = quote_citations(good, sources)
    numbers = dict.fromkeys(e.passage for point in good for e in point.evidence)
    used = [sources[n - 1] for n in numbers]
    return RagAnswer(
        answer_text(points),
        False,
        min(0.95, 0.6 + max(s.similarity for s in used) / 2),
        citations=citations,
        sources=sources,
        model=model,
        reason="answered",
        retrieval=found,
        status="answered",
        points=points,
        notices=build_notices(used, cohort=cohort, needs_cohort=found.needs_cohort),
        check=check,
    )
