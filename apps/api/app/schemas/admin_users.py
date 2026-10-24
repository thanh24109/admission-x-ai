"""Request/response models for /api/v1/admin/users (docs/admin-users/01-audit.md §3.2)."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from app.core.roles import RoleCode

SortField = Literal["created_at", "full_name", "email"]
SortOrder = Literal["asc", "desc"]


class AdminUserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: str
    role_name: str
    status: str
    code: str | None = None
    phone: str | None = None
    department: str | None = None
    class_name: str | None = None
    academic_year: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    must_change_password: bool = False
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class AdminUserPage(BaseModel):
    items: list[AdminUserOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class CountStat(BaseModel):
    count: int
    # Accounts created during the last `period_days` days.
    new_in_period: int
    # Growth of the count over the period in percent; None when there was nothing before.
    growth_percent: float | None


class UserStatsOut(BaseModel):
    period_days: int
    total: CountStat
    by_role: dict[RoleCode, CountStat]
    active: int
    suspended: int
    locked: int
    # Lock events recorded during the period.
    locked_in_period: int

