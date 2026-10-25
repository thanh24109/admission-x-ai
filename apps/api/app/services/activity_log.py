"""Writing and reading user_activity_logs (Alembic revision 0002_user_admin)."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ActivityAction, UserActivityLog


def log_activity(
    db: AsyncSession,
    user_id: uuid.UUID,
    action: ActivityAction,
    *,
    actor_id: uuid.UUID | None,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> UserActivityLog:
    """Stage an activity row; it is written by the caller's commit."""
    entry = UserActivityLog(
        id=uuid.uuid4(),
        user_id=user_id,
        actor_id=actor_id,
        action=action.value,
        details=details or {},
        ip_address=ip_address,
        created_at=now or datetime.now(UTC),
    )
    db.add(entry)
    return entry


async def list_activities(
    db: AsyncSession, user_id: uuid.UUID, *, limit: int = 50
) -> list[UserActivityLog]:
    """Newest first; the actor is loaded with the row (UserActivityLog.actor is joined)."""
    rows = await db.scalars(
        select(UserActivityLog)
        .where(UserActivityLog.user_id == user_id)
        .order_by(UserActivityLog.created_at.desc(), UserActivityLog.id)
        .limit(limit)
    )
    return list(rows.unique())
