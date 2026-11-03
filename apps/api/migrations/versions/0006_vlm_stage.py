"""ingestion: `vlm` job stage (Gemini reads scanned pages and images)

Revision ID: 0006_vlm_stage
Revises: 0005_document_ingestion
Create Date: 2026-11-02

Upgrade runs migrations/sql/0006_vlm_stage.sql (idempotent).
"""

import os
from collections.abc import Sequence
from pathlib import Path

from alembic import op

from app.db.sql_script import split_sql_statements

revision: str = "0006_vlm_stage"
down_revision: str | Sequence[str] | None = "0005_document_ingestion"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UPGRADE_SQL = Path(__file__).resolve().parents[1] / "sql" / "0006_vlm_stage.sql"


def upgrade() -> None:
    for statement in split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8")):
        op.execute(statement)


def downgrade() -> None:
    # Destructive: vlm jobs would break the old CHECK, so they are deleted first.
    if os.environ.get("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE") != "1":
        raise RuntimeError(
            "Downgrade of 0006_vlm_stage deletes every vlm job. Set "
            "ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1 to confirm (development only)."
        )
    op.execute("delete from ingestion_jobs where stage = 'vlm'")
    op.execute("alter table ingestion_jobs drop constraint if exists ingestion_jobs_stage_chk")
    op.execute(
        "alter table ingestion_jobs add constraint ingestion_jobs_stage_chk "
        "check (stage in ('extract', 'curate_suggest', 'index', 'reindex'))"
    )
