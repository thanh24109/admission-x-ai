"""support_tickets: tickets sent by students to three units, the IT_SUPPORT role

Revision ID: 0014_support_tickets
Revises: 0013_student_affairs_role
Create Date: 2026-12-12

Upgrade runs migrations/sql/0014_support_tickets.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0014_support_tickets"
down_revision: str | Sequence[str] | None = "0013_student_affairs_role"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0014_support_tickets.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0014_support_tickets drops every support ticket, its messages and "
            "attachments rows, and the IT_SUPPORT role (it fails while users still have it). "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    for table in (
        "support_ticket_attachments",
        "support_ticket_events",
        "support_ticket_messages",
        "support_tickets",
        "support_unit_members",
        "support_units",
    ):
        op.execute(f"drop table if exists {table}")
    op.execute("drop sequence if exists support_ticket_code_seq")
    op.execute("delete from roles where code = 'IT_SUPPORT'")
