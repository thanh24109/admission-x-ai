"""Static checks for Alembic revision 0003_document_categories and its ORM parity (no DB)."""

import re
from pathlib import Path

from test_knowledge_document_schema import COLUMNS_FROM_0004

COLUMNS_FROM_0005 = {
    "current_version_id",
    "extraction_status",
    "review_status",
    "index_status",
    "page_count",
}

# Legal metadata of the EPU corpus (test_document_metadata_schema.py).
COLUMNS_FROM_0017 = {
    "origin",
    "doc_code",
    "doc_type",
    "issuing_number",
    "issued_on",
    "posted_on",
    "validity",
    "superseded_by",
    "validity_note",
    "source_url",
    "original_file_url",
    "structure_kind",
    "cohort_from",
    "cohort_to",
    "content_sha256",
}

from app.core.slug import SLUG_PATTERN, slugify
from app.db.models import DocumentCategory, DocumentStatus, KnowledgeDocument

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0003_document_categories.sql"
).read_text(encoding="utf-8")
SQL_NO_COMMENTS = re.sub(r"--[^\n]*", "", SQL)
LOWER = SQL_NO_COMMENTS.lower()


def _columns(table: str) -> set[str]:
    block = re.search(rf"create table if not exists {table} \((.*?)\n\);", LOWER, re.DOTALL)
    assert block, table
    return {line.strip().split(" ", 1)[0] for line in block.group(1).splitlines() if line.strip()}


def test_model_columns_match_migration() -> None:
    assert set(DocumentCategory.__table__.columns.keys()) == _columns("document_categories")
    # 0004 adds the file columns (test_knowledge_document_schema.py), 0005 the pipeline state
    # (test_ingestion_schema.py), 0017 the corpus metadata.
    created_by_0003 = (
        set(KnowledgeDocument.__table__.columns.keys())
        - COLUMNS_FROM_0004
        - COLUMNS_FROM_0005
        - COLUMNS_FROM_0017
    )
    assert created_by_0003 == _columns("knowledge_documents")


def test_documents_reference_categories_by_id_with_restrict() -> None:
    assert "category_id uuid not null references document_categories(id) on delete restrict" in (
        " ".join(LOWER.split())
    )
    [fk] = KnowledgeDocument.__table__.c.category_id.foreign_keys
    assert fk.target_fullname == "document_categories.id" and fk.ondelete == "RESTRICT"
    # The slug is never a foreign key anywhere.
    assert "references document_categories(slug)" not in LOWER


def test_slug_and_name_are_unique_and_slug_format_is_checked() -> None:
    assert "create unique index if not exists document_categories_slug_key" in LOWER
    assert "document_categories_name_lower_key\n  on document_categories (lower(name))" in LOWER
    assert "check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')" in LOWER


def test_status_check_matches_enum() -> None:
    block = re.search(r"check \(status in \((.*?)\)\)", LOWER, re.DOTALL)
    assert block
    assert set(re.findall(r"'(\w+)'", block.group(1))) == {s.value for s in DocumentStatus}


def test_seeded_slugs_are_what_slugify_produces() -> None:
    seed_block = SQL_NO_COMMENTS[SQL_NO_COMMENTS.index("insert into document_categories") :]
    seeded = re.findall(r"\('([^']+)', '([a-z0-9-]+)',", seed_block)
    assert len(seeded) == 7
    for name, slug in seeded:
        assert slugify(name) == slug, name
        assert SLUG_PATTERN.match(slug)


def test_0003_is_idempotent_and_locked_down() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    for constraint in re.findall(r"add constraint (\w+)", LOWER):
        assert f"conname = '{constraint}'" in LOWER, constraint
    for table in ("document_categories", "knowledge_documents"):
        assert re.search(rf"alter table {table}\s+enable row level security", LOWER), table
    assert "revoke all on table document_categories, knowledge_documents from anon" in LOWER
    assert "on conflict do nothing" in LOWER
