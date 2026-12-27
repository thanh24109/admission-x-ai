"""Static checks for Alembic revision 0005_document_ingestion and ORM parity (no DB)."""

import re
from pathlib import Path

from app.db.models import (
    DocumentPage,
    DocumentVersion,
    ExtractionStatus,
    IndexStatus,
    IngestionJob,
    JobStage,
    JobStatus,
    KnowledgeDocument,
    PageKind,
    PageMethod,
    PageStatus,
    ReviewStatus,
)

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0005_document_ingestion.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()
# 0006 replaces the stage CHECK of ingestion_jobs (adds 'vlm').
SQL_0006 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0006_vlm_stage.sql"
).read_text(encoding="utf-8")
LOWER_0006 = re.sub(r"--[^\n]*", "", SQL_0006).lower()
# 0010 replaces the method CHECK of document_pages (adds 'docling').
SQL_0010 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0010_docling_page_method.sql"
).read_text(encoding="utf-8")
LOWER_0010 = re.sub(r"--[^\n]*", "", SQL_0010).lower()
# 0021 replaces it again (pages of the EPU corpus) and adds columns to pages and versions.
SQL_0021 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0021_page_provenance.sql"
).read_text(encoding="utf-8")
LOWER_0021 = re.sub(r"--[^\n]*", "", SQL_0021).lower()


def _added_columns(table: str) -> set[str]:
    return set(re.findall(rf"alter table {table} add column if not exists (\w+)", LOWER_0021))


def _table_columns(table: str) -> set[str]:
    block = re.search(rf"create table if not exists {table} \((.*?)\n\);", LOWER, re.DOTALL)
    assert block, table
    names = set()
    for line in block.group(1).splitlines():
        match = re.match(r"\s+(\w+)\s+(?:uuid|int|text|jsonb|timestamptz)\b", line)
        if match:
            names.add(match.group(1))
    return names


def _check_values(constraint: str, sql: str = LOWER) -> set[str]:
    block = re.search(rf"add constraint {constraint}\s+check \((.*?)\);", sql, re.DOTALL)
    assert block, constraint
    return set(re.findall(r"'(\w+)'", block.group(1)))


def test_new_tables_match_the_models() -> None:
    for model in (DocumentVersion, DocumentPage, IngestionJob):
        table = model.__tablename__
        columns = _table_columns(table) | _added_columns(table)
        assert columns == set(model.__table__.columns.keys()), table


def test_columns_added_to_knowledge_documents_exist_on_the_model() -> None:
    added = set(
        re.findall(r"alter table knowledge_documents add column if not exists (\w+)", LOWER)
    ) | set(re.findall(r"alter table knowledge_documents add column (?!if\b)(\w+)", LOWER))
    assert added == {
        "extraction_status",
        "review_status",
        "index_status",
        "page_count",
        "current_version_id",
    }
    assert added <= set(KnowledgeDocument.__table__.columns.keys())


def test_checks_match_the_enums() -> None:
    for table in ("document_versions", "knowledge_documents"):
        assert _check_values(f"{table}_extraction_status_chk") == {
            s.value for s in ExtractionStatus
        }
        assert _check_values(f"{table}_review_status_chk") == {s.value for s in ReviewStatus}
        assert _check_values(f"{table}_index_status_chk") == {s.value for s in IndexStatus}
    assert _check_values("document_pages_kind_chk") == {k.value for k in PageKind}
    assert _check_values("document_pages_method_chk", LOWER_0021) == {m.value for m in PageMethod}
    assert _check_values("document_pages_method_chk", LOWER_0010) < {m.value for m in PageMethod}
    assert _check_values("document_pages_status_chk") == {s.value for s in PageStatus}
    assert _check_values("ingestion_jobs_stage_chk", LOWER_0006) == {s.value for s in JobStage}
    assert _check_values("ingestion_jobs_status_chk") == {s.value for s in JobStatus}


def test_one_active_job_per_document_and_stage() -> None:
    assert re.search(
        r"create unique index if not exists ingestion_jobs_active_key\s+on ingestion_jobs "
        r"\(document_id, stage\) where status in \('queued', 'running'\)",
        LOWER,
    )


def test_0005_is_additive_idempotent_and_closed_to_the_data_api() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    for constraint in re.findall(r"add constraint (\w+)", LOWER):
        assert f"conname = '{constraint}'" in LOWER, constraint
    for table in ("document_versions", "document_pages", "ingestion_jobs"):
        assert f"alter table {table} enable row level security" in LOWER
    assert (
        "revoke all on table document_versions, document_pages, ingestion_jobs from anon" in LOWER
    )
