"""ingestion: document versions, page provenance and the background job queue

Revision ID: 0005_document_ingestion
Revises: 0004_knowledge_documents_files
Create Date: 2026-10-30

Upgrade runs migrations/sql/0005_document_ingestion.sql (idempotent; see
docs/ingestion/01-audit.md §4).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0005_document_ingestion"
down_revision: str | Sequence[str] | None = "0004_knowledge_documents_files"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0005_document_ingestion.sql"

ADDED_COLUMNS = (
    "current_version_id",
    "extraction_status",
    "review_status",
    "index_status",
    "page_count",
)
CHECKS = (
    "knowledge_documents_extraction_status_chk",
    "knowledge_documents_review_status_chk",
    "knowledge_documents_index_status_chk",
)


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    # Destructive: drops every extraction version, page and job (Markdown objects stay behind).
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0005_document_ingestion drops document_versions, document_pages and "
            "ingestion_jobs. Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm "
            "(development only)."
        )
    for check in CHECKS:
        op.execute(f"alter table knowledge_documents drop constraint if exists {check}")
    for column in ADDED_COLUMNS:
        op.execute(f"alter table knowledge_documents drop column if exists {column}")
    for table in ("ingestion_jobs", "document_pages", "document_versions"):
        op.execute(f"drop table if exists {table}")
