"""auth: roles, users, auth_sessions + system role seed

Revision ID: 0001_auth
Revises:
Create Date: 2026-10-24

Upgrade runs migrations/sql/0001_auth_users_roles_sessions.sql (idempotent, legacy-safe;
see docs/auth/02-database.md). Raw SQL is used because the legacy-compatibility guards
(ADD COLUMN IF NOT EXISTS, NOT VALID checks, pg_constraint lookups) have no op.* equivalent.
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0001_auth"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0001_auth_users_roles_sessions.sql"

DOWNGRADE_STATEMENTS = (
    "drop table if exists auth_sessions",
    "drop table if exists users",
    "drop table if exists roles",
    "drop function if exists set_updated_at()",
)


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    # Destructive: drops users/roles even if they pre-dated this revision (legacy tables).
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0001_auth drops roles, users and auth_sessions. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    for statement in DOWNGRADE_STATEMENTS:
        op.execute(statement)
