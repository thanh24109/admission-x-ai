"""Admin user management use cases (docs/admin-users/01-audit.md).

Every query excludes soft-deleted users (deleted_at is not null). Write operations own their
transaction and record a user_activity_logs row in the same commit.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import Select, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.roles import RoleCode
from app.db.models import ActivityAction, Role, User, UserActivityLog, UserStatus
from app.schemas.admin_users import CountStat, SortField, SortOrder, UserStatsOut

STATS_PERIOD_DAYS = 30


@dataclass(frozen=True)
class UserListQuery:
    q: str | None = None
    role: RoleCode | None = None
    status: UserStatus | None = None
    department: str | None = None
    created_from: datetime | None = None
    created_to: datetime | None = None
    page: int = 1
    page_size: int = 10
    sort_by: SortField = "created_at"
    sort_order: SortOrder = "desc"


@dataclass(frozen=True)
class UserPage:
    items: list[User]
    total: int
    page: int
    page_size: int

    @property
    def total_pages(self) -> int:
        return max(1, math.ceil(self.total / self.page_size))


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _filtered(query: UserListQuery) -> Select:
    stmt = select(User).join(Role, User.role_id == Role.id).where(User.deleted_at.is_(None))
    if query.q and query.q.strip():
        pattern = f"%{_escape_like(query.q.strip())}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(pattern, escape="\\"),
                User.email.ilike(pattern, escape="\\"),
                User.code.ilike(pattern, escape="\\"),
                User.department.ilike(pattern, escape="\\"),
                User.phone.ilike(pattern, escape="\\"),
            )
        )
    if query.role is not None:
        stmt = stmt.where(Role.code == query.role.value)
    if query.status is not None:
        stmt = stmt.where(User.status == query.status.value)
    if query.department:
        stmt = stmt.where(User.department == query.department)
    if query.created_from is not None:
        stmt = stmt.where(User.created_at >= query.created_from)
    if query.created_to is not None:
        stmt = stmt.where(User.created_at <= query.created_to)
    return stmt


async def list_users(db: AsyncSession, query: UserListQuery) -> UserPage:
    stmt = _filtered(query)
    total = await db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    column = {
        "created_at": User.created_at,
        "full_name": User.full_name,
        "email": func.lower(User.email),
    }[query.sort_by]
    ordering = column.asc() if query.sort_order == "asc" else column.desc()
    rows = await db.scalars(
        stmt.order_by(ordering, User.id)
        .offset((query.page - 1) * query.page_size)
        .limit(query.page_size)
    )
    return UserPage(list(rows.unique()), total or 0, query.page, query.page_size)


def _count_stat(count: int, new_in_period: int) -> CountStat:
    before = count - new_in_period
    growth = round(new_in_period / before * 100, 1) if before > 0 else None
    return CountStat(count=count, new_in_period=new_in_period, growth_percent=growth)


async def user_stats(db: AsyncSession, *, now: datetime | None = None) -> UserStatsOut:
    now = now or datetime.now(UTC)
    since = now - timedelta(days=STATS_PERIOD_DAYS)
    rows = await db.execute(
        select(
            Role.code,
            User.status,
            func.count(),
            func.count().filter(User.created_at >= since),
        )
        .join(Role, User.role_id == Role.id)
        .where(User.deleted_at.is_(None))
        .group_by(Role.code, User.status)
    )
    by_role = {role: [0, 0] for role in RoleCode}
    by_status = {status: 0 for status in UserStatus}
    total = [0, 0]
    for role_code, status, count, recent in rows:
        if role_code in by_role:
            by_role[RoleCode(role_code)][0] += count
            by_role[RoleCode(role_code)][1] += recent
        if status in by_status:
            by_status[UserStatus(status)] += count
        total[0] += count
        total[1] += recent

    locked_in_period = await db.scalar(
        select(func.count())
        .select_from(UserActivityLog)
        .where(
            UserActivityLog.action == ActivityAction.USER_LOCKED.value,
            UserActivityLog.created_at >= since,
        )
    )
    return UserStatsOut(
        period_days=STATS_PERIOD_DAYS,
        total=_count_stat(*total),
        by_role={role: _count_stat(*counts) for role, counts in by_role.items()},
        active=by_status[UserStatus.ACTIVE],
        suspended=by_status[UserStatus.SUSPENDED],
        locked=by_status[UserStatus.LOCKED],
        locked_in_period=locked_in_period or 0,
    )


async def list_departments(db: AsyncSession) -> list[str]:
    rows = await db.scalars(
        select(User.department)
        .where(User.deleted_at.is_(None), User.department.is_not(None), User.department != "")
        .distinct()
        .order_by(User.department)
    )
    return list(rows)

