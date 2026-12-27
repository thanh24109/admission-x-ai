"""page_provenance: page methods of the EPU corpus, page confidence and raw text, provenance

Revision ID: 0021_page_provenance
Revises: 0020_chat_answer_details
Create Date: 2026-12-27

Upgrade runs migrations/sql/0021_page_provenance.sql. Downgrading drops the new columns and
deletes the pages written with the new methods, so the older check can be restored.
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0021_page_provenance"
down_revision: str | Sequence[str] | None = "0020_chat_answer_details"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0021_page_provenance.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0021_page_provenance deletes the pages of imported documents. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("delete from document_pages where method in ('tesseract', 'transcribed', 'native')")
    op.execute("alter table document_pages drop constraint if exists document_pages_method_chk")
    op.execute(
        "alter table document_pages add constraint document_pages_method_chk check (method in "
        "('pymupdf', 'markitdown', 'docling', 'gemini', 'none'))"
    )
    op.execute("alter table document_pages drop column if exists original_text")
    op.execute("alter table document_pages drop column if exists confidence")
    op.execute("alter table document_versions drop column if exists provenance")
