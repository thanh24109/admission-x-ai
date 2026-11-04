"""FAQ: questions with approved answers, matched before RAG (docs/chat/01-chat-and-faq.md).

A question is matched first by its normalized text (`question_key`: lowercase, no accents or
punctuation; clicking a suggestion lands here, with no API call), then by the cosine similarity
of its embedding with the published FAQ questions (`FAQ_MIN_SIMILARITY`). The closest ones are
only candidates: chat_service asks the model which answer, if any, really answers the question.
The answer is returned as written by the staff: no model writes it.

Saving a FAQ embeds its question. If that fails the FAQ is still saved without a vector: exact
matches keep working, and `embed` tries again later.
"""

from __future__ import annotations

import logging
import re
import uuid
from dataclasses import dataclass

from sqlalchemy import select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingError, EmbeddingProvider
from app.core.slug import remove_accents
from app.db.models import Faq
from app.services.knowledge_document_service import DocumentError

logger = logging.getLogger(__name__)

_SEMANTIC_MATCH = text(
    """
    select id, 1 - (embedding operator(extensions.<=>) cast(cast(:query as text) as
           extensions.vector)) as similarity
    from faqs
    where is_published and embedding is not null
      and embedding_provider = :provider and embedding_model = :model
    order by embedding operator(extensions.<=>) cast(cast(:query as text) as extensions.vector)
    limit :limit
    """
)


class FaqNotFound(DocumentError):
    status_code = 404
    code = "faq_not_found"
    message = "Không tìm thấy câu hỏi thường gặp."


class DuplicateFaq(DocumentError):
    status_code = 409
    code = "faq_duplicate"
    message = "Đã có câu hỏi thường gặp trùng nội dung này."


class EmbeddingFailed(DocumentError):
    status_code = 503
    code = "embedding_failed"
    message = "Không tạo được embedding cho câu hỏi. Vui lòng thử lại sau."


@dataclass(frozen=True)
class FaqMatch:
    faq: Faq
    similarity: float  # 1.0 for an exact match


def question_key(question: str) -> str:
    """ "Điều kiện tốt nghiệp là gì?" -> "dieu kien tot nghiep la gi"."""
    return " ".join(re.sub(r"[^a-z0-9]+", " ", remove_accents(question).lower()).split())


def vector_literal(vector: list[float]) -> str:
    return "[" + ",".join(repr(float(v)) for v in vector) + "]"


async def _embed(faq: Faq, provider: EmbeddingProvider | None) -> None:
    """Set the vector of the question; on failure the FAQ is left without one."""
    faq.embedding = None
    faq.embedding_provider = None
    faq.embedding_model = None
    if provider is None:
        return
    try:
        [vector] = await provider.embed([faq.question], task="document")
    except EmbeddingError as exc:
        logger.warning("FAQ embedding failed: %s", exc.code)
        return
    faq.embedding = vector
    faq.embedding_provider = provider.name
    faq.embedding_model = provider.model


async def _commit(db: AsyncSession) -> None:
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise DuplicateFaq() from exc


async def list_faqs(db: AsyncSession, *, q: str | None = None) -> list[Faq]:
    """Accent-insensitive search on the question; most used first, then newest."""
    query = select(Faq).order_by(Faq.use_count.desc(), Faq.created_at.desc()).limit(500)
    key = question_key(q) if q else ""
    if key:
        query = query.where(Faq.question_key.contains(key, autoescape=True))
    return list(await db.scalars(query))


async def published_questions(db: AsyncSession, *, limit: int = 30) -> list[Faq]:
    return list(
        await db.scalars(
            select(Faq)
            .where(Faq.is_published)
            .order_by(Faq.use_count.desc(), Faq.created_at.desc())
            .limit(limit)
        )
    )


async def get_faq(db: AsyncSession, faq_id: uuid.UUID) -> Faq:
    faq = await db.get(Faq, faq_id)
    if faq is None:
        raise FaqNotFound()
    return faq


async def create_faq(
    db: AsyncSession,
    provider: EmbeddingProvider | None,
    *,
    actor_id: uuid.UUID,
    question: str,
    answer: str,
    is_published: bool,
) -> Faq:
    key = question_key(question)
    if await db.scalar(select(Faq.id).where(Faq.question_key == key)) is not None:
        raise DuplicateFaq()
    faq = Faq(
        question=question,
        question_key=key,
        answer=answer,
        is_published=is_published,
        created_by=actor_id,
        updated_by=actor_id,
    )
    await _embed(faq, provider)
    db.add(faq)
    await _commit(db)
    await db.refresh(faq)
    return faq


async def update_faq(
    db: AsyncSession,
    provider: EmbeddingProvider | None,
    faq_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    question: str | None = None,
    answer: str | None = None,
    is_published: bool | None = None,
) -> Faq:
    faq = await get_faq(db, faq_id)
    if question is not None and question != faq.question:
        key = question_key(question)
        other = await db.scalar(select(Faq.id).where(Faq.question_key == key, Faq.id != faq.id))
        if other is not None:
            raise DuplicateFaq()
        faq.question = question
        faq.question_key = key
        await _embed(faq, provider)
    if answer is not None:
        faq.answer = answer
    if is_published is not None:
        faq.is_published = is_published
    faq.updated_by = actor_id
    await _commit(db)
    await db.refresh(faq)
    return faq


async def embed_faq(db: AsyncSession, provider: EmbeddingProvider, faq_id: uuid.UUID) -> Faq:
    """Create the vector again (it failed when saving, or the embedding model changed)."""
    faq = await get_faq(db, faq_id)
    await _embed(faq, provider)
    if faq.embedding is None:
        raise EmbeddingFailed()
    await db.commit()
    await db.refresh(faq)
    return faq


async def delete_faq(db: AsyncSession, faq_id: uuid.UUID) -> None:
    await db.delete(await get_faq(db, faq_id))
    await db.commit()


# --- matching -----------------------------------------------------------------------------------


async def match_exact(db: AsyncSession, question: str) -> FaqMatch | None:
    key = question_key(question)
    if not key:
        return None
    faq = await db.scalar(select(Faq).where(Faq.question_key == key, Faq.is_published))
    return FaqMatch(faq, 1.0) if faq is not None else None


async def semantic_candidates(
    db: AsyncSession,
    provider: EmbeddingProvider,
    vector: list[float],
    *,
    min_similarity: float,
    limit: int = 3,
) -> list[FaqMatch]:
    """The closest published FAQs, best first; the model decides whether one fits."""
    rows = (
        await db.execute(
            _SEMANTIC_MATCH,
            {
                "query": vector_literal(vector),
                "provider": provider.name,
                "model": provider.model,
                "limit": limit,
            },
        )
    ).all()
    return [
        FaqMatch(await get_faq(db, row.id), float(row.similarity))
        for row in rows
        if float(row.similarity) >= min_similarity
    ]


async def count_use(db: AsyncSession, faq_id: uuid.UUID) -> None:
    """In the caller's transaction; `updated_at` moves too, which is harmless."""
    await db.execute(update(Faq).where(Faq.id == faq_id).values(use_count=Faq.use_count + 1))
