"""documents: uploaded file columns and processing state on knowledge_documents

Revision ID: 0004_knowledge_documents_files
Revises: 0003_document_categories
Create Date: 2026-10-25

Upgrade runs migrations/sql/0004_knowledge_documents_files.sql (idempotent; see
docs/knowledge-sources/01-audit.md §3.1).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0004_knowledge_documents_files"
down_revision: str | Sequence[str] | None = "0003_document_categories"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0004_knowledge_documents_files.sql"

ADDED_COLUMNS = (
    "description",
    "keywords",
    "original_filename",
    "file_type",
    "mime_type",
    "size_bytes",
    "sha256",
    "storage_key",
    "processing_status",
    "processing_error",
    "search_text",
    "title_key",
    "uploaded_by",
)


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    # Destructive: drops the file metadata (the objects in Storage are left behind).
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0004_knowledge_documents_files drops the file columns of "
            "knowledge_documents. Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm "
            "(development only)."
        )
    op.execute(
        "alter table knowledge_documents drop constraint if exists "
        "knowledge_documents_title_not_blank_chk"
    )
    for column in ADDED_COLUMNS:
        op.execute(f"alter table knowledge_documents drop column if exists {column}")
