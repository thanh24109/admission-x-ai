"""Request/response models for /api/v1/me/profile (the signed-in user's own profile)."""

from __future__ import annotations

from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.models import Gender

_PHONE_PATTERN = r"^\+?[0-9 .()-]{6,20}$"
_EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class ProfileOut(BaseModel):
    email: str
    full_name: str
    role: str
    code: str | None = None
    phone: str | None = None
    department: str | None = None
    class_name: str | None = None
    academic_year: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    # Fixed for every student for now (column defaults, never written by the API).
    education_level: str
    training_type: str
    personal_email: str | None = None


class ProfileUpdate(BaseModel):
    """Fields a user may change on their own account; only fields sent are changed.

    Name, account email, student code and role are identity data managed by an administrator;
    education level and training type are fixed.
    Blank strings are stored as NULL.
    """

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    phone: str | None = Field(default=None, max_length=20, pattern=_PHONE_PATTERN)
    department: str | None = Field(default=None, max_length=200)
    class_name: str | None = Field(default=None, max_length=50)
    academic_year: str | None = Field(default=None, max_length=20)
    date_of_birth: date | None = None
    gender: Gender | None = None
    personal_email: str | None = Field(default=None, max_length=320, pattern=_EMAIL_PATTERN)

    @field_validator(
        "phone",
        "department",
        "class_name",
        "academic_year",
        "gender",
        "date_of_birth",
        "personal_email",
        mode="before",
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
