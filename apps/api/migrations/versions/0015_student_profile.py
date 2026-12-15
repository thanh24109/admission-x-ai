"""student_profile: education level, training type and personal email on users

Revision ID: 0015_student_profile
Revises: 0014_support_tickets
Create Date: 2026-12-15

Upgrade runs migrations/sql/0015_student_profile.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0015_student_profile"
down_revision: str | Sequence[str] | None = "0014_support_tickets"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0015_student_profile.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0015_student_profile drops the personal emails students entered. "
            "Set ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    for column in ("personal_email", "training_type", "education_level"):
        op.execute(f"alter table users drop column if exists {column}")
