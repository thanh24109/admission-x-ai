"""document_pages: allow the docling extraction method

Revision ID: 0010_docling_page_method
Revises: 0009_faq_metadata
Create Date: 2026-11-06

Upgrade runs migrations/sql/0010_docling_page_method.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0010_docling_page_method"
down_revision: str | Sequence[str] | None = "0009_faq_metadata"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0010_docling_page_method.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0010_docling_page_method fails if any page was extracted with Docling. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("alter table document_pages drop constraint if exists document_pages_method_chk")
    op.execute(
        "alter table document_pages add constraint document_pages_method_chk "
        "check (method in ('pymupdf', 'markitdown', 'gemini', 'none'))"
    )
