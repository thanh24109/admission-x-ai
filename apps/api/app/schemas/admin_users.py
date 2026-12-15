"""Request/response models for /api/v1/admin/users (docs/admin-users/01-audit.md §3.2)."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.roles import RoleCode
from app.db.models import Gender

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


_EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
_PHONE_PATTERN = r"^\+?[0-9 .()-]{6,20}$"


class _UserProfileFields(BaseModel):
    """Profile fields shared by create and update. Blank strings are stored as NULL."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    code: str | None = Field(default=None, max_length=50)
    phone: str | None = Field(default=None, max_length=20, pattern=_PHONE_PATTERN)
    department: str | None = Field(default=None, max_length=200)
    class_name: str | None = Field(default=None, max_length=50)
    academic_year: str | None = Field(default=None, max_length=20)
    date_of_birth: date | None = None
    gender: Gender | None = None

    @field_validator(
        "code", "phone", "department", "class_name", "academic_year", "gender", mode="before"
    )
    @classmethod
    def _blank_is_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("date_of_birth")
    @classmethod
    def _plausible_birth_date(cls, value: date | None) -> date | None:
        if value is not None and not (date(1900, 1, 1) <= value <= date.today()):
            raise ValueError("Ngày sinh không hợp lệ.")
        return value


class AdminUserCreate(_UserProfileFields):
    email: str = Field(max_length=320, pattern=_EMAIL_PATTERN)
    full_name: str = Field(min_length=1, max_length=200)
    role: RoleCode


class AdminUserUpdate(_UserProfileFields):
    """Partial update: only fields present in the request are changed."""

    email: str | None = Field(default=None, max_length=320, pattern=_EMAIL_PATTERN)
    full_name: str | None = Field(default=None, min_length=1, max_length=200)

    @field_validator("email", "full_name")
    @classmethod
    def _not_null(cls, value):
        if value is None:
            raise ValueError("Trường này không được để trống.")
        return value


class EmailSuggestionOut(BaseModel):
    # None when the name has no usable letters.
    email: str | None


class ImportRowOut(BaseModel):
    row: int  # row number in the Excel sheet
    full_name: str
    code: str
    email: str
    email_generated: bool
    department: str
    class_name: str
    errors: list[str]


class ImportPreviewOut(BaseModel):
    total: int
    valid: int
    invalid: int
    rows: list[ImportRowOut]


class ImportResultOut(ImportPreviewOut):
    """`valid` accounts were created; rows with errors were skipped."""

    temporary_password: str
    # Base64 .xlsx with the sign-in details of the created accounts; it is not stored.
    accounts_file: str


class AdminUserCreated(BaseModel):
    user: AdminUserOut
    # Shown once to the administrator so it can be handed over to the user.
    temporary_password: str


class RoleChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: RoleCode


class LockRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    reason: str | None = Field(default=None, max_length=500)

    @field_validator("reason", mode="before")
    @classmethod
    def _blank_is_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value


class TemporaryPasswordOut(BaseModel):
    user: AdminUserOut
    temporary_password: str


class ActivityOut(BaseModel):
    id: uuid.UUID
    action: str
    actor_id: uuid.UUID | None = None
    # None when the actor is the system or the actor account no longer exists.
    actor_name: str | None = None
    details: dict[str, Any]
    ip_address: str | None = None
    created_at: datetime


class PermissionOut(BaseModel):
    code: str
    label: str


class RoleOut(BaseModel):
    code: str
    name: str
    description: str | None = None
    is_system: bool
    user_count: int
    permissions: list[PermissionOut]
