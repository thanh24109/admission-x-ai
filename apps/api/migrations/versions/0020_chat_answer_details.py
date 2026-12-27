"""chat_answer_details: chat_messages.details (points, documents, notices), two more sources

Revision ID: 0020_chat_answer_details
Revises: 0019_bge_m3
Create Date: 2026-12-27

Upgrade runs migrations/sql/0020_chat_answer_details.sql. Downgrading drops the column and
turns the new sources into 'handover' first, so the older check can be restored.
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0020_chat_answer_details"
down_revision: str | Sequence[str] | None = "0019_bge_m3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0020_chat_answer_details.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0020_chat_answer_details drops chat_messages.details. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute(
        "update chat_messages set source = 'handover' where source in ('personal', 'documents')"
    )
    op.execute("alter table chat_messages drop constraint if exists chat_messages_source_chk")
    op.execute(
        "alter table chat_messages add constraint chat_messages_source_chk check (source is null "
        "or source in ('faq', 'rag', 'handover', 'unavailable', 'agent', 'out_of_scope', "
        "'clarify'))"
    )
    op.execute("alter table chat_messages drop column if exists details")
