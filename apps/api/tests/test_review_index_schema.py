"""Static checks for Alembic revision 0007_review_and_index and ORM parity (no DB)."""

import re
from pathlib import Path

from app.db.models import (
    DocumentChunk,
    DocumentReviewEvent,
    DocumentSection,
    ReviewAction,
    ReviewStage,
    SectionDecision,
)

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0007_review_and_index.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()


def _table_columns(table: str) -> set[str]:
    block = re.search(rf"create table if not exists {table} \((.*?)\n\);", LOWER, re.DOTALL)
    assert block, table
    return {
        match.group(1)
        for line in block.group(1).splitlines()
        if (match := re.match(r"\s+(\w+)\s+(?:uuid|int|text|jsonb|timestamptz|extensions)\b", line))
    }


def _check_values(constraint: str) -> set[str]:
    block = re.search(rf"add constraint {constraint}\s+check \((.*?)\);", LOWER, re.DOTALL)
    assert block, constraint
    return set(re.findall(r"'(\w+)'", block.group(1)))


# Chunk columns added later by 0017_document_metadata (tests/test_document_metadata_schema.py).
# term_count by 0018_keyword_index.
LATER_COLUMNS = {
    "document_chunks": {"chunk_key", "section_label", "page_from", "page_to", "term_count"}
}


def test_tables_match_the_models() -> None:
    for model in (DocumentReviewEvent, DocumentSection, DocumentChunk):
        later = LATER_COLUMNS.get(model.__tablename__, set())
        assert _table_columns(model.__tablename__) | later == set(model.__table__.columns.keys())


def test_checks_match_the_enums() -> None:
    assert _check_values("document_review_events_stage_chk") == {s.value for s in ReviewStage}
    assert _check_values("document_review_events_action_chk") == {a.value for a in ReviewAction}
    assert _check_values("document_sections_decision_chk") == {d.value for d in SectionDecision}


def test_vector_lives_in_the_extensions_schema() -> None:
    assert "create extension if not exists vector with schema extensions" in LOWER
    assert "embedding    extensions.vector(1536) not null" in LOWER
    assert "using hnsw (embedding extensions.vector_cosine_ops)" in LOWER
    # Never the bare type: tests run with a search_path that has no `extensions`.
    assert not re.search(r"(?<!extensions\.)\bvector\(", LOWER)


def test_0007_is_additive_idempotent_and_closed_to_the_data_api() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    for table in ("document_review_events", "document_sections", "document_chunks"):
        assert f"alter table {table} enable row level security" in LOWER
