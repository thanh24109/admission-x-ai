"""keyword_index: BM25 inverted index of the chunks (chunk_terms, document_chunks.term_count)

Revision ID: 0018_keyword_index
Revises: 0017_document_metadata
Create Date: 2026-12-26

Upgrade runs migrations/sql/0018_keyword_index.sql (idempotent). The index can be rebuilt from
the chunks at any time (npm run index:keywords), so the downgrade loses nothing that matters.
"""

from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0018_keyword_index"
down_revision: str | Sequence[str] | None = "0017_document_metadata"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0018_keyword_index.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    op.execute("drop table if exists chunk_terms")
    op.execute("alter table document_chunks drop column if exists term_count")
