"""chat: saved conversations and messages, FAQ answered before RAG

Revision ID: 0008_chat_and_faq
Revises: 0007_review_and_index
Create Date: 2026-11-04

Upgrade runs migrations/sql/0008_chat_and_faq.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0008_chat_and_faq"
down_revision: str | Sequence[str] | None = "0007_review_and_index"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0008_chat_and_faq.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0008_chat_and_faq drops chat_messages, chat_conversations and faqs. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    for table in ("chat_messages", "faqs", "chat_conversations"):
        op.execute(f"drop table if exists {table}")
