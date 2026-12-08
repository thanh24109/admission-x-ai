"""student_affairs_role: seed the STUDENT_AFFAIRS system role (Công tác sinh viên)

Revision ID: 0013_student_affairs_role
Revises: 0012_intent_trace
Create Date: 2026-12-08

Upgrade runs migrations/sql/0013_student_affairs_role.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0013_student_affairs_role"
down_revision: str | Sequence[str] | None = "0012_intent_trace"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0013_student_affairs_role.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0013_student_affairs_role deletes the STUDENT_AFFAIRS role "
            "(it fails while users still have it). "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("delete from roles where code = 'STUDENT_AFFAIRS'")
