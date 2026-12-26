"""bge_m3: embedding columns move to BGE-M3 (1024 dimensions); chunk vectors become nullable

Revision ID: 0019_bge_m3
Revises: 0018_keyword_index
Create Date: 2026-12-26

Upgrade runs migrations/sql/0019_bge_m3.sql. It clears the existing (OpenAI) vectors once: the
corpus import and seed:faq write the BGE-M3 ones. Downgrading clears the BGE-M3 vectors.
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0019_bge_m3"
down_revision: str | Sequence[str] | None = "0018_keyword_index"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0019_bge_m3.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0019_bge_m3 clears every chunk and FAQ vector. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("drop index if exists document_chunks_embedding_idx")
    op.execute(
        "alter table document_chunks alter column embedding type extensions.vector(1536) using null"
    )
    op.execute("alter table faqs alter column embedding type extensions.vector(1536) using null")
    op.execute("update faqs set embedding_provider = null, embedding_model = null")
    op.execute(
        "create index if not exists document_chunks_embedding_idx "
        "on document_chunks using hnsw (embedding extensions.vector_cosine_ops)"
    )
