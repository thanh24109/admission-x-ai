"""agentic_chat: expand chat_messages_source_chk and add chat_turn_traces

Revision ID: 0011_agentic_chat
Revises: 0010_docling_page_method
Create Date: 2026-11-20

Upgrade runs migrations/sql/0011_agentic_chat.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0011_agentic_chat"
down_revision: str | Sequence[str] | None = "0010_docling_page_method"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0011_agentic_chat.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0011_agentic_chat drops chat_turn_traces. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("drop table if exists chat_turn_traces")
    op.execute("alter table chat_messages drop constraint if exists chat_messages_source_chk")
    op.execute(
        "alter table chat_messages add constraint chat_messages_source_chk "
        "check (source is null or source in ('faq', 'rag', 'handover', 'unavailable'))"
    )
