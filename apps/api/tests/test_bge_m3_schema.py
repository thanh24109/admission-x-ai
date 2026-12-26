"""Static checks for Alembic revision 0019_bge_m3 (no DB)."""

import re
from pathlib import Path

from app.db.models import EMBEDDING_DIMENSIONS, DocumentChunk, Faq

SQL = (Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0019_bge_m3.sql").read_text(
    encoding="utf-8"
)
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()


def test_vectors_have_the_bge_m3_dimensions() -> None:
    assert EMBEDDING_DIMENSIONS == 1024
    assert LOWER.count(f"type extensions.vector({EMBEDDING_DIMENSIONS}) using null") == 2
    assert DocumentChunk.__table__.c.embedding.type.dimensions == EMBEDDING_DIMENSIONS
    assert Faq.__table__.c.embedding.type.dimensions == EMBEDDING_DIMENSIONS


def test_chunk_vectors_are_nullable_for_superseded_documents() -> None:
    assert "alter table document_chunks alter column embedding drop not null" in LOWER
    assert DocumentChunk.__table__.c.embedding.nullable


def test_0019_clears_vectors_only_once_and_keeps_the_index() -> None:
    # The type change runs only while the column still has the old dimensions.
    assert LOWER.count("like '%vector(1536)'") == 2
    assert "create index if not exists document_chunks_embedding_idx" in LOWER
    assert "using hnsw (embedding extensions.vector_cosine_ops)" in LOWER
    outside_strings = re.sub(r"'[^']*'", "''", LOWER)
    assert not re.search(r"(?<!extensions\.)\bvector\(", outside_strings)
