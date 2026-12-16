"""The signed-in user's own profile (GET/PATCH /api/v1/me/profile)."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ActivityAction, User
from app.schemas.profile import ProfileOut, ProfileUpdate
from app.services.activity_log import log_activity

SELF_EDITABLE_FIELDS = (
    "phone",
    "department",
    "class_name",
    "academic_year",
    "date_of_birth",
    "gender",
    "personal_email",
)


class PersonalEmailTaken(Exception):
    code = "personal_email_taken"
    message = "Email cá nhân này đã được dùng cho một tài khoản khác."


def profile_out(user: User) -> ProfileOut:
    return ProfileOut(
        email=user.email,
        full_name=user.full_name,
        role=user.role.code,
        code=user.code,
        phone=user.phone,
        department=user.department,
        class_name=user.class_name,
        academic_year=user.academic_year,
        date_of_birth=user.date_of_birth,
        gender=user.gender,
        education_level=user.education_level,
        training_type=user.training_type,
        personal_email=user.personal_email,
    )


def _json_value(value: Any) -> Any:
    return value.isoformat() if isinstance(value, date) else value


def profile_changes(user: User, data: ProfileUpdate) -> dict[str, Any]:
    """New values of the fields present in `data` that differ from the stored ones."""
    changes: dict[str, Any] = {}
    for field in SELF_EDITABLE_FIELDS:
        if field not in data.model_fields_set:
            continue
        new = getattr(data, field)
        if field == "gender" and new is not None:
            new = new.value
        if new != getattr(user, field):
            changes[field] = new
    return changes


async def ensure_personal_email_free(db: AsyncSession, email: str, *, user_id: uuid.UUID) -> None:
    """Google login finds the student by this address, so it belongs to one account only."""
    other = await db.scalar(
        select(User.id)
        .where(
            func.lower(User.personal_email) == email.lower(),
            User.deleted_at.is_(None),
            User.id != user_id,
        )
        .limit(1)
    )
    if other is not None:
        raise PersonalEmailTaken()


async def update_own_profile(
    db: AsyncSession,
    user: User,
    data: ProfileUpdate,
    *,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> User:
    """Apply the changes and log them (actor = the user), in one transaction."""
    changes = profile_changes(user, data)
    if not changes:
        return user
    if changes.get("personal_email"):
        await ensure_personal_email_free(db, changes["personal_email"], user_id=user.id)
    now = now or datetime.now(UTC)
    details = {
        field: {"from": _json_value(getattr(user, field)), "to": _json_value(new)}
        for field, new in changes.items()
    }
    for field, new in changes.items():
        setattr(user, field, new)
    user.updated_at = now
    log_activity(
        db,
        user.id,
        ActivityAction.USER_UPDATED,
        actor_id=user.id,
        details={"changes": details, "self_service": True},
        ip_address=ip_address,
        now=now,
    )
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        if "users_personal_email_lower_key" in str(exc.orig):
            raise PersonalEmailTaken() from exc
        raise
    await db.refresh(user)
    return user
