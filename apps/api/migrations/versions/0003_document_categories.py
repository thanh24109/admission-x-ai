"""documents: document_categories and knowledge_documents (category_id, ON DELETE RESTRICT)

Revision ID: 0003_document_categories
Revises: 0002_user_admin
Create Date: 2026-10-25

Upgrade runs migrations/sql/0003_document_categories.sql (idempotent; see
docs/document-categories/01-audit.md §3.2).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0003_document_categories"
down_revision: str | Sequence[str] | None = "0002_user_admin"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0003_document_categories.sql"

DOWNGRADE_STATEMENTS = (
    "drop table if exists knowledge_documents",
    "drop table if exists document_categories",
)


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    # Destructive: drops every category and document row.
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0003_document_categories drops document_categories and "
            "knowledge_documents. Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm "
            "(development only)."
        )
    for statement in DOWNGRADE_STATEMENTS:
        op.execute(statement)
