"""Step 4 of the question pipeline: find the passages closest to the question (pgvector).

The question is embedded with the same provider and model as the index, then compared with
`document_chunks` by cosine distance (HNSW index). Only chunks of the *current* version of a
document whose two reviews are approved and which is indexed are searched, so nothing
unreviewed reaches the answer model. Passages below `min_similarity` are dropped.

`search_document` is the same search restricted to one document, for the admin "Chunk & Kiểm
thử" tab.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingProvider

_SEARCH = text(
    """
    select c.id, c.document_id, c.heading_path, c.content, c.source_pages, d.title, d.file_type,
           1 - (c.embedding operator(extensions.<=>) cast(cast(:query as text) as
                extensions.vector)) as similarity
    from document_chunks c
    join knowledge_documents d on d.id = c.document_id and d.current_version_id = c.version_id
    join document_versions v on v.id = c.version_id
    where c.provider = :provider and c.model = :model
      and v.review_status = 'curation_approved' and v.index_status = 'indexed'
    order by c.embedding operator(extensions.<=>) cast(cast(:query as text) as extensions.vector)
    limit :limit
    """
)

_DOCUMENT_SEARCH = text(
    """
    select c.id, 1 - (c.embedding operator(extensions.<=>) cast(cast(:query as text) as
           extensions.vector)) as similarity
    from document_chunks c
    where c.document_id = :document_id and c.provider = :provider and c.model = :model
    order by c.embedding operator(extensions.<=>) cast(cast(:query as text) as extensions.vector)
    limit :limit
    """
)


@dataclass(frozen=True)
class Source:
    """One retrieved passage (a chunk) and where it comes from."""

    chunk_id: uuid.UUID
    document_id: uuid.UUID
    title: str
    heading_path: str
    content: str
    pages: list[int]
    similarity: float

    @property
    def location(self) -> str:
        """Where the passage is: "Mục › Mục con · trang 2" (no link: students have no viewer yet)."""
        pages = ", ".join(str(p) for p in self.pages)
        where = f"trang {pages}" if pages else ""
        return " · ".join(part for part in (self.heading_path, where) if part) or self.title


def _vector_literal(vector: list[float]) -> str:
    """pgvector text form; the query binds it as text and casts it (no driver adapter needed)."""
    return "[" + ",".join(repr(float(v)) for v in vector) + "]"


async def retrieve(
    db: AsyncSession,
    provider: EmbeddingProvider,
    question: str,
    *,
    top_k: int,
    min_similarity: float,
    vector: list[float] | None = None,
) -> list[Source]:
    """Closest passages, best first. `vector`: the question's embedding if already computed."""
    if vector is None:
        [vector] = await provider.embed([question], task="query")
    rows = await db.execute(
        _SEARCH,
        {
            "query": _vector_literal(vector),
            "provider": provider.name,
            "model": provider.model,
            "limit": top_k,
        },
    )
    sources = [
        Source(
            row.id,
            row.document_id,
            row.title,
            row.heading_path,
            row.content,
            [int(p) for p in (row.source_pages or [])],
            float(row.similarity),
        )
        for row in rows
    ]
    return [source for source in sources if source.similarity >= min_similarity]


async def search_document(
    db: AsyncSession,
    provider: EmbeddingProvider,
    document_id: uuid.UUID,
    query: str,
    *,
    limit: int = 10,
) -> dict[uuid.UUID, float]:
    """Similarity of the question with each chunk of one document (best first)."""
    [vector] = await provider.embed([query], task="query")
    rows = await db.execute(
        _DOCUMENT_SEARCH,
        {
            "query": _vector_literal(vector),
            "document_id": document_id,
            "provider": provider.name,
            "model": provider.model,
            "limit": limit,
        },
    )
    return {row.id: float(row.similarity) for row in rows}
