"""Step 4 of the question pipeline: hybrid search of the chunks (docs/rag-epu/PLAN.md R2).

Same design as crawldataepu chatbot/tim_kiem.py, inside Postgres:

1. **Vector**: the question (abbreviations written out) is compared with `document_chunks` by
   cosine distance (pgvector, HNSW), same provider and model as the index.
2. **Keywords (BM25)**: the inverted index `chunk_terms` (app/services/rag/keyword_index.py)
   scored in SQL with Okapi BM25 (k1 = 1.2, b = 0.75). Questions typed without accents use the
   accent-free copy of the index; with `RAG_VECTOR_UNACCENTED` they also keep the vector side
   (crawldataepu leaves it out: BGE-M3 reads them badly).
3. **Fusion**: reciprocal rank fusion (k = 60) of both best-first lists, the vector side
   weighted by `RAG_VECTOR_WEIGHT`; documents "to verify" weigh 0.8.
   Every searchable chunk is ranked on both sides (exact distances, no HNSW cut-off).
   The best `top_k` are returned.

Only chunks of the *current* version of a document whose two reviews are approved and which is
indexed are searched, never archived or superseded documents (validity, Alembic 0017). Training
regulations apply to cohorts (`cohort_from`/`cohort_to`): those of another cohort are left out.
When the cohort is unknown, the default cohort (`RAG_DEFAULT_COHORT`, the majority of students)
is assumed, and if a cohort-bound regulation is among the first results the answer must say
it depends on the cohort (`needs_cohort`); the 3 best passages of the regulation of the newest
cohorts are then added so both cases can be told.

A passage is kept when it is close enough in meaning (`min_similarity`) or matched keywords;
when nothing is left the caller hands over. `search_document` is the vector search of one
document, for the admin "Chunk & Kiểm thử" tab.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import date
from typing import Any, Literal

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingProvider
from app.services.rag.keywords import (
    BM25_B,
    BM25_K1,
    expand_question,
    keyword_query,
    rrf,
)

RetrievalMode = Literal["hybrid", "vector", "bm25"]

VALIDITY_WEIGHTS = {"in_force": 1.0, "transitional": 1.0, "to_verify": 0.8}
# Candidates per side before fusion. As in crawldataepu every searchable chunk is ranked, so a
# passage found by one side still gets the (small) score of its rank on the other side.
VECTOR_CANDIDATES = 5000
KEYWORD_CANDIDATES = 5000
EXTRA_NEW_COHORT_PASSAGES = 3
# Best passages of the newest cohort looked through for them.
NEW_COHORT_CANDIDATES = 40

# Chunks a question may be answered from (current, approved, indexed, published or draft).
_BASE = """
    from document_chunks c
    join knowledge_documents d on d.id = c.document_id and d.current_version_id = c.version_id
    join document_versions v on v.id = c.version_id
    where v.review_status = 'curation_approved' and v.index_status = 'indexed'
      and d.status != 'archived'
"""


def _filters_sql(*, document: bool, category: bool, cohort: bool) -> str:
    parts = ["and d.validity != 'superseded'"]
    if cohort:
        parts.append("and (d.cohort_from is null or :cohort between d.cohort_from and d.cohort_to)")
    if document:
        parts.append("and d.id = :document_id")
    if category:
        parts.append("and d.category_id = :category_id")
    return "\n      ".join(parts)


def _vector_query(filters: str) -> text:
    return text(
        f"""
        select c.id, d.validity,
               1 - (c.embedding operator(extensions.<=>)
                    cast(cast(:query as text) as extensions.vector)) as similarity
        {_BASE}
          and c.provider = :provider and c.model = :model and c.embedding is not null
          {filters}
        -- "+ 0": exact distances over every chunk, not the HNSW index (which returns at most
        -- hnsw.ef_search rows, 40 by default); cheap at a few thousand chunks.
        order by (c.embedding operator(extensions.<=>) cast(cast(:query as text) as
                  extensions.vector)) + 0
        limit :limit
        """
    )


def _bm25_query(filters: str) -> text:
    # BM25 statistics (N, average length, document frequency) are those of every searchable
    # chunk, as in crawldataepu; the filters only decide which chunks may be returned.
    return text(
        f"""
        with base as (
            select c.id, c.term_count
            {_BASE}
        ),
        stats as (
            select count(*)::float8 as n, greatest(avg(term_count), 1)::float8 as avgdl
            from base
        ),
        hits as (
            select t.chunk_id, t.term, t.tf
            from chunk_terms t join base b on b.id = t.chunk_id
            where t.plain = :plain and t.term = any(cast(:terms as text[]))
        ),
        df as (select term, count(*)::float8 as df from hits group by term)
        select h.chunk_id as id, d.validity,
               sum(ln(1 + (s.n - df.df + 0.5) / (df.df + 0.5))
                   * h.tf * {BM25_K1 + 1}
                   / (h.tf + {BM25_K1} * ({1 - BM25_B} + {BM25_B} * b.term_count / s.avgdl)))
                 as score
        from hits h
        join df on df.term = h.term
        join base b on b.id = h.chunk_id
        cross join stats s
        join document_chunks c on c.id = h.chunk_id
        join knowledge_documents d on d.id = c.document_id
        where true
          {filters}
        group by h.chunk_id, d.validity
        order by score desc
        limit :limit
        """
    )


_DETAILS = text(
    """
    select c.id, c.document_id, c.section_id, c.heading_path, c.section_label, c.content,
           c.source_pages, c.page_from, c.page_to, c.chunk_key,
           d.title, d.file_type, d.doc_code, d.issuing_number, d.validity, d.validity_note,
           d.cohort_from, d.cohort_to, d.issued_on, d.source_url, d.doc_type,
           case when cast(:query as text) is null or c.embedding is null then null
                else 1 - (c.embedding operator(extensions.<=>)
                          cast(cast(:query as text) as extensions.vector)) end as similarity
    from document_chunks c
    join knowledge_documents d on d.id = c.document_id
    where c.id = any(cast(:ids as uuid[]))
    """
)

_DOCUMENT_SEARCH = text(
    """
    select c.id, 1 - (c.embedding operator(extensions.<=>) cast(cast(:query as text) as
           extensions.vector)) as similarity
    from document_chunks c
    where c.document_id = :document_id and c.provider = :provider and c.model = :model
      and c.embedding is not null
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
    section_id: uuid.UUID | None = None
    # Fused rank score (RRF × validity weight); 0 when not from the hybrid search.
    score: float = 0.0
    section_label: str = ""
    chunk_key: str | None = None
    doc_code: str | None = None
    issuing_number: str | None = None
    validity: str = "in_force"
    validity_note: str | None = None
    cohort_from: int | None = None
    cohort_to: int | None = None
    issued_on: date | None = None
    source_url: str | None = None
    file_type: str | None = None
    doc_type: str | None = None

    @property
    def location(self) -> str:
        """Where the passage is: "Mục › Mục con · trang 2" (no link: students have no viewer yet)."""
        pages = ", ".join(str(p) for p in self.pages)
        where = f"trang {pages}" if pages else ""
        return " · ".join(part for part in (self.heading_path, where) if part) or self.title

    @property
    def cohort_bound(self) -> bool:
        return self.cohort_from is not None


@dataclass(frozen=True)
class Retrieval:
    sources: list[Source]
    cohort: int | None  # the cohort searched for (None: unknown, default assumed)
    assumed_cohort: int | None = None
    # The cohort is unknown and a cohort-bound regulation is among the first results.
    needs_cohort: bool = False
    mode: str = "hybrid"
    keyword_hits: int = 0
    vector_hits: int = 0
    notes: list[str] = field(default_factory=list)


def _vector_literal(vector: list[float]) -> str:
    """pgvector text form; the query binds it as text and casts it (no driver adapter needed)."""
    return "[" + ",".join(repr(float(v)) for v in vector) + "]"


def _uuid(value: Any) -> uuid.UUID:
    return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))


async def _ranked(
    db: AsyncSession,
    *,
    query_vector: str | None,
    keyword_terms: list[str],
    plain: bool,
    provider: EmbeddingProvider,
    use_vector: bool,
    use_keywords: bool,
    params: dict[str, Any],
    filters: str,
) -> tuple[list[Any], list[Any]]:
    """Best-first rows (id, validity, similarity of vector rows); no text is fetched here."""
    vector_rows: list[Any] = []
    keyword_rows: list[Any] = []
    if use_vector and query_vector is not None:
        rows = await db.execute(
            _vector_query(filters),
            {
                **params,
                "query": query_vector,
                "provider": provider.name,
                "model": provider.model,
                "limit": VECTOR_CANDIDATES,
            },
        )
        vector_rows = list(rows)
    if use_keywords and keyword_terms:
        rows = await db.execute(
            _bm25_query(filters),
            {**params, "terms": keyword_terms, "plain": plain, "limit": KEYWORD_CANDIDATES},
        )
        keyword_rows = list(rows)
    return vector_rows, keyword_rows


async def _details(
    db: AsyncSession, ids: list[uuid.UUID], query_vector: str | None
) -> dict[uuid.UUID, Any]:
    if not ids:
        return {}
    rows = await db.execute(_DETAILS, {"ids": ids, "query": query_vector})
    return {row.id: row for row in rows}


def _source(row: Any, score: float) -> Source:
    return Source(
        row.id,
        row.document_id,
        row.title,
        row.heading_path,
        row.content,
        [int(p) for p in (row.source_pages or [])],
        float(row.similarity) if row.similarity is not None else 0.0,
        section_id=row.section_id,
        score=score,
        section_label=row.section_label or "",
        chunk_key=row.chunk_key,
        doc_code=row.doc_code,
        issuing_number=row.issuing_number,
        validity=row.validity,
        validity_note=row.validity_note,
        cohort_from=row.cohort_from,
        cohort_to=row.cohort_to,
        issued_on=row.issued_on,
        source_url=row.source_url,
        file_type=row.file_type,
        doc_type=row.doc_type,
    )


async def _fused(
    db: AsyncSession,
    provider: EmbeddingProvider,
    *,
    query_vector: str | None,
    keyword_terms: list[str],
    plain: bool,
    mode: RetrievalMode,
    cohort: int,
    min_similarity: float,
    document_id: uuid.UUID | None,
    category_id: uuid.UUID | None,
    vector_weight: float,
    vector_unaccented: bool,
) -> tuple[dict[uuid.UUID, float], int, int]:
    """Chunk id → fused score (RRF × validity weight) of one query, best first."""
    use_vector = mode in ("hybrid", "vector") and not (
        plain and mode == "hybrid" and not vector_unaccented
    )
    use_keywords = mode in ("hybrid", "bm25")
    params: dict[str, Any] = {"cohort": cohort}
    if document_id is not None:
        params["document_id"] = document_id
    if category_id is not None:
        params["category_id"] = category_id
    filters = _filters_sql(
        document=document_id is not None, category=category_id is not None, cohort=True
    )
    vector_rows, keyword_rows = await _ranked(
        db,
        query_vector=query_vector,
        keyword_terms=keyword_terms,
        plain=plain,
        provider=provider,
        use_vector=use_vector,
        use_keywords=use_keywords,
        params=params,
        filters=filters,
    )
    fused = rrf(
        [row.id for row in keyword_rows],
        [row.id for row in vector_rows],
        weights=(1.0, vector_weight),
    )
    validity = {row.id: row.validity for row in (*vector_rows, *keyword_rows)}
    # Kept when it matched keywords or is close enough in meaning.
    kept = {row.id for row in keyword_rows}
    kept |= {
        row.id
        for row in vector_rows
        if row.similarity is not None and float(row.similarity) >= min_similarity
    }
    scores = {
        chunk_id: score * weight
        for chunk_id, score in fused.items()
        if chunk_id in kept and (weight := VALIDITY_WEIGHTS.get(validity[chunk_id], 0.0))
    }
    return best_first(scores), len(vector_rows), len(keyword_rows)


def best_first(scores: dict[uuid.UUID, float]) -> dict[uuid.UUID, float]:
    return dict(sorted(scores.items(), key=lambda item: item[1], reverse=True))


async def _load(
    db: AsyncSession, scores: dict[uuid.UUID, float], query_vector: str | None, limit: int
) -> list[Source]:
    """The passages of the best `limit` chunks. Only these are read in full: fetching the text
    of every candidate took seconds over the network."""
    ids = list(scores)[:limit]
    rows = await _details(db, ids, query_vector)
    return [_source(rows[i], scores[i]) for i in ids if i in rows]


def merge_rankings(
    rankings: list[tuple[dict[uuid.UUID, float], float]],
) -> dict[uuid.UUID, float]:
    """One best-first ranking from several searches: weighted sum of each chunk's scores."""
    merged: dict[uuid.UUID, float] = {}
    for scores, weight in rankings:
        for chunk_id, score in scores.items():
            merged[chunk_id] = merged.get(chunk_id, 0.0) + weight * score
    return best_first(merged)


async def search(
    db: AsyncSession,
    provider: EmbeddingProvider,
    question: str,
    *,
    top_k: int,
    min_similarity: float,
    vector: list[float] | None = None,
    filters: dict[str, Any] | None = None,
    cohort: int | None = None,
    default_cohort: int = 18,
    new_cohort: int = 22,
    mode: RetrievalMode = "hybrid",
    vector_weight: float = 0.3,
    vector_unaccented: bool = False,
    add_new_cohort: bool = True,
    extra_queries: list[str] | None = None,
    extra_weight: float = 1.0,
) -> Retrieval:
    """Best passages for `question`, best first, with what the answer must know about cohorts.

    `add_new_cohort`: when the cohort is unknown, add the best passages of the newest cohorts'
    regulation (the answer pipeline does not: option A of PLAN.md answers by the default
    cohort and offers the cohort choice instead).

    `extra_queries`: other wordings of the question (the intent step's, in the documents' terms);
    each is searched the same way and the ranks are fused, all of them together weighing
    `extra_weight` against 1 for the question itself.

    `vector`: the embedding of the question if already computed (it is reused when writing the
    abbreviations out changes nothing). `filters` may contain `document_id` and `category_id`.
    """
    expanded = expand_question(question)
    keywords = keyword_query(question)
    query_vector: str | None = None
    if mode != "bm25" or vector is not None:
        if vector is None or expanded != question:
            [vector] = await provider.embed([expanded], task="query")
        query_vector = _vector_literal(vector)
    document_id = _uuid(filters["document_id"]) if filters and filters.get("document_id") else None
    category_id = _uuid(filters["category_id"]) if filters and filters.get("category_id") else None
    common = {
        "query_vector": query_vector,
        "keyword_terms": keywords.terms,
        "plain": keywords.plain,
        "mode": mode,
        "min_similarity": min_similarity,
        "document_id": document_id,
        "category_id": category_id,
        "vector_weight": vector_weight,
        "vector_unaccented": vector_unaccented,
    }
    scores, vector_hits, keyword_hits = await _fused(
        db, provider, cohort=cohort if cohort is not None else default_cohort, **common
    )
    notes: list[str] = []
    extras = [q for q in dict.fromkeys(extra_queries or []) if q.strip() and q != question]
    if extras:
        extra_texts = [expand_question(q) for q in extras]
        vectors = (
            await provider.embed(extra_texts, task="query")
            if mode != "bm25"
            else [None] * len(extras)
        )
        rankings = [(scores, 1.0)]
        for text, extra_vector in zip(extras, vectors, strict=True):
            terms = keyword_query(text)
            found, _, _ = await _fused(
                db,
                provider,
                cohort=cohort if cohort is not None else default_cohort,
                **{
                    **common,
                    "query_vector": _vector_literal(extra_vector) if extra_vector else None,
                    "keyword_terms": terms.terms,
                    "plain": terms.plain,
                },
            )
            rankings.append((found, extra_weight / len(extras)))
        scores = merge_rankings(rankings)
        notes.append(f"+{len(extras)} truy vấn theo thuật ngữ văn bản")
    sources = await _load(db, scores, query_vector, top_k)
    needs_cohort = (
        cohort is None
        and document_id is None
        and any(source.cohort_bound for source in sources[:5])
    )
    if needs_cohort and add_new_cohort:
        newer_scores, _, _ = await _fused(db, provider, cohort=new_cohort, **common)
        newer = await _load(db, newer_scores, query_vector, NEW_COHORT_CANDIDATES)
        have = {source.chunk_id for source in sources}
        extra = [
            source
            for source in newer
            if source.cohort_bound
            and source.chunk_id not in have
            and not (source.cohort_from <= default_cohort <= (source.cohort_to or 99))
        ][:EXTRA_NEW_COHORT_PASSAGES]
        sources = sources + extra
        if extra:
            notes.append(f"+{len(extra)} đoạn quy chế áp dụng từ khóa D{new_cohort}")
    return Retrieval(
        sources,
        cohort,
        assumed_cohort=default_cohort if cohort is None else None,
        needs_cohort=needs_cohort,
        mode=(
            "bm25 (không dấu)"
            if keywords.plain and mode == "hybrid" and not vector_unaccented
            else mode
        ),
        keyword_hits=keyword_hits,
        vector_hits=vector_hits,
        notes=notes,
    )


async def retrieve(
    db: AsyncSession,
    provider: EmbeddingProvider,
    question: str,
    *,
    top_k: int,
    min_similarity: float,
    vector: list[float] | None = None,
    filters: dict[str, Any] | None = None,
    cohort: int | None = None,
) -> list[Source]:
    """`search` with the configured mode and cohorts, passages only (agent tools)."""
    from app.core.config import settings

    result = await search(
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
    return result.sources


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
