"""intent_trace: intent, intent_kind and slots on chat_turn_traces

Revision ID: 0012_intent_trace
Revises: 0011_agentic_chat
Create Date: 2026-12-05

Upgrade runs migrations/sql/0012_intent_trace.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0012_intent_trace"
down_revision: str | Sequence[str] | None = "0011_agentic_chat"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0012_intent_trace.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0012_intent_trace drops the intent columns of chat_turn_traces. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("drop index if exists chat_turn_traces_intent_idx")
    op.execute("alter table chat_turn_traces drop column if exists slots")
    op.execute("alter table chat_turn_traces drop column if exists intent_kind")
    op.execute("alter table chat_turn_traces drop column if exists intent")
