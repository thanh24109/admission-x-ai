"""ingestion: review events, sections and the pgvector chunk index

Revision ID: 0007_review_and_index
Revises: 0006_vlm_stage
Create Date: 2026-11-03

Upgrade runs migrations/sql/0007_review_and_index.sql (idempotent). The pgvector extension is
created in the `extensions` schema and left in place on downgrade (other objects may use it).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0007_review_and_index"
down_revision: str | Sequence[str] | None = "0006_vlm_stage"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0007_review_and_index.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0007_review_and_index drops document_chunks, document_sections and "
            "document_review_events. Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm "
            "(development only)."
        )
    for table in ("document_chunks", "document_sections", "document_review_events"):
        op.execute(f"drop table if exists {table}")
