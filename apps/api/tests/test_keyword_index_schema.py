"""Static checks for Alembic revision 0018_keyword_index and ORM parity (no DB)."""

import re
from pathlib import Path

from app.db.models import ChunkTerm, DocumentChunk

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0018_keyword_index.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()


def test_chunk_terms_matches_the_model() -> None:
    block = re.search(r"create table if not exists chunk_terms \((.*?)\n\);", LOWER, re.DOTALL)
    assert block
    columns = {
        m.group(1)
        for line in block.group(1).splitlines()
        if (m := re.match(r"\s+(\w+)\s+(?:uuid|boolean|text|integer)\b", line))
    }
    assert columns == set(ChunkTerm.__table__.columns.keys()) == {"chunk_id", "plain", "term", "tf"}
    assert "primary key (chunk_id, plain, term)" in LOWER
    assert "references document_chunks(id) on delete cascade" in LOWER
    assert "term_count" in DocumentChunk.__table__.columns


def test_0018_is_additive_idempotent_and_closed_to_the_data_api() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    assert "alter table chunk_terms enable row level security" in LOWER
    assert "revoke all on table chunk_terms from anon" in LOWER
