"""personal_email_unique: a personal email belongs to one account (Google login)

Revision ID: 0016_personal_email_unique
Revises: 0015_student_profile
Create Date: 2026-12-16

Upgrade runs migrations/sql/0016_personal_email_unique.sql (idempotent).
"""

from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0016_personal_email_unique"
down_revision: str | Sequence[str] | None = "0015_student_profile"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0016_personal_email_unique.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    op.execute("drop index if exists users_personal_email_lower_key")
