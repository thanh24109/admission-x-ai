"""user admin: profile columns, must_change_password, user_activity_logs

Revision ID: 0002_user_admin
Revises: 0001_auth
Create Date: 2026-10-25

Upgrade runs migrations/sql/0002_user_admin.sql (additive, idempotent; see
docs/admin-users/01-audit.md §3.1).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0002_user_admin"
down_revision: str | Sequence[str] | None = "0001_auth"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0002_user_admin.sql"

DOWNGRADE_STATEMENTS = (
    "drop table if exists user_activity_logs",
    "alter table users drop constraint if exists users_gender_chk",
    "drop index if exists users_created_at_idx",
    "alter table users drop column if exists created_by",
    "alter table users drop column if exists must_change_password",
    "alter table users drop column if exists gender",
    "alter table users drop column if exists date_of_birth",
)


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    # Destructive: drops the activity history and the added profile columns.
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0002_user_admin drops user_activity_logs and profile columns. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    for statement in DOWNGRADE_STATEMENTS:
        op.execute(statement)
