"""Writes the BM25 keyword index of the chunks (chunk_terms, Alembic 0018_keyword_index).

Every chunk is indexed twice, with accents and without (`keywords.document_terms`), and its
length is stored in `document_chunks.term_count`. The rows are written in the transaction that
writes the chunks (index stage, EPU importer), so the keyword and the vector index never
disagree; they go with the chunk (ON DELETE CASCADE). `rebuild` indexes chunks again from their
stored text, after the tokenizer or the glossary changed (npm run index:keywords).

The search itself is SQL in app/services/rag/retrieval.py.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterable

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import DocumentChunk
from app.services.rag.keywords import document_terms

_INSERT = text(
    """
    insert into chunk_terms (chunk_id, plain, term, tf)
    select * from unnest(cast(:ids as uuid[]), cast(:plains as boolean[]),
                         cast(:terms as text[]), cast(:tfs as integer[]))
    """
)
_DELETE = text("delete from chunk_terms where chunk_id = any(cast(:ids as uuid[]))")


async def index_chunks(db: AsyncSession, chunks: Iterable[DocumentChunk]) -> int:
    """Index chunks that are already flushed (they need their id); returns the rows written.

    Replaces any terms the chunks had and sets `term_count` on the objects (written by the
    caller's flush or commit). Does not commit.
    """
    ids: list[uuid.UUID] = []
    plains: list[bool] = []
    terms: list[str] = []
    tfs: list[int] = []
    chunk_ids: list[uuid.UUID] = []
    for chunk in chunks:
        accented, plain = document_terms(chunk.content)
        chunk.term_count = sum(accented.values())
        chunk_ids.append(chunk.id)
        for is_plain, counts in ((False, accented), (True, plain)):
            for term, tf in counts.items():
                ids.append(chunk.id)
                plains.append(is_plain)
                terms.append(term)
                tfs.append(tf)
    if not chunk_ids:
        return 0
    await db.execute(_DELETE, {"ids": chunk_ids})
    if ids:
        await db.execute(_INSERT, {"ids": ids, "plains": plains, "terms": terms, "tfs": tfs})
    return len(ids)


async def rebuild(db: AsyncSession, *, document_id: uuid.UUID | None = None) -> tuple[int, int]:
    """Index every chunk (or one document's) again; returns (chunks, rows). Commits per document."""
    stmt = select(DocumentChunk.document_id).distinct()
    if document_id is not None:
        stmt = stmt.where(DocumentChunk.document_id == document_id)
    document_ids = list(await db.scalars(stmt))
    chunk_total = row_total = 0
    for doc_id in document_ids:
        chunks = list(
            await db.scalars(select(DocumentChunk).where(DocumentChunk.document_id == doc_id))
        )
        row_total += await index_chunks(db, chunks)
        chunk_total += len(chunks)
        await db.commit()
    return chunk_total, row_total
