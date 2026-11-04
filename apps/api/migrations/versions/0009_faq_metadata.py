"""faq: seed id, category, keywords and source URL

Revision ID: 0009_faq_metadata
Revises: 0008_chat_and_faq
Create Date: 2026-11-04

Upgrade runs migrations/sql/0009_faq_metadata.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0009_faq_metadata"
down_revision: str | Sequence[str] | None = "0008_chat_and_faq"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0009_faq_metadata.sql"
ADDED_COLUMNS = ("source_url", "keywords", "category", "external_id")


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0009_faq_metadata drops the FAQ source columns. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("drop index if exists faqs_external_id_key")
    for column in ADDED_COLUMNS:
        op.execute(f"alter table faqs drop column if exists {column}")
