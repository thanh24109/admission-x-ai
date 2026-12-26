"""document_metadata: legal metadata of the EPU corpus documents and their chunks

Revision ID: 0017_document_metadata
Revises: 0016_personal_email_unique
Create Date: 2026-12-26

Upgrade runs migrations/sql/0017_document_metadata.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0017_document_metadata"
down_revision: str | Sequence[str] | None = "0016_personal_email_unique"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0017_document_metadata.sql"

DOCUMENT_COLUMNS = (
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
)
CHUNK_COLUMNS = ("chunk_key", "section_label", "page_from", "page_to")


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrading 0017 drops the document metadata; set "
            "ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm."
        )
    op.execute("drop index if exists document_chunks_chunk_key_idx")
    for column in CHUNK_COLUMNS:
        op.execute(f"alter table document_chunks drop column if exists {column}")
    op.execute("drop index if exists knowledge_documents_validity_idx")
    op.execute("drop index if exists knowledge_documents_doc_code_key")
    for column in DOCUMENT_COLUMNS:
        op.execute(f"alter table knowledge_documents drop column if exists {column}")
