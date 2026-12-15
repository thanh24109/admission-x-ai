"""Admin user management use cases (docs/admin-users/01-audit.md).

Every query excludes soft-deleted users (deleted_at is not null). Write operations own their
transaction and record a user_activity_logs row in the same commit.
"""

from __future__ import annotations

import math
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

from sqlalchemy import Select, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, settings
from app.core.passwords import hash_password
from app.core.permissions import ROLE_PERMISSIONS
from app.core.roles import RoleCode
from app.core.school_email import SCHOOL_EMAIL_DOMAIN, email_local_part, next_free_email
from app.db.models import (
    ActivityAction,
    AuthSession,
    Role,
    SessionRevokeReason,
    User,
    UserActivityLog,
    UserStatus,
)
from app.schemas.admin_users import (
    AdminUserCreate,
    AdminUserUpdate,
    CountStat,
    PermissionOut,
    RoleOut,
    SortField,
    SortOrder,
    UserStatsOut,
)
from app.services.activity_log import log_activity

STATS_PERIOD_DAYS = 30
# Profile fields an administrator may edit with PATCH /admin/users/{id}.
EDITABLE_FIELDS = (
    "email",
    "full_name",
    "code",
    "phone",
    "department",
    "class_name",
    "academic_year",
    "date_of_birth",
    "gender",
)


class AdminUserError(Exception):
    status_code = 400
    code = "bad_request"
    message = "Yêu cầu không hợp lệ."

    def __init__(self, message: str | None = None) -> None:
        super().__init__(message or self.message)
        self.message = message or self.message


class UserNotFound(AdminUserError):
    status_code = 404
    code = "user_not_found"
    message = "Không tìm thấy người dùng."


class EmailTaken(AdminUserError):
    status_code = 409
    code = "email_taken"
    message = "Email đã được sử dụng cho một tài khoản khác."


class CodeTaken(AdminUserError):
    status_code = 409
    code = "code_taken"
    message = "Mã định danh đã được sử dụng cho một tài khoản khác."


class CannotModifySelf(AdminUserError):
    status_code = 409
    code = "cannot_modify_self"
    message = "Bạn không thể thực hiện thao tác này trên chính tài khoản của mình."


class LastAdmin(AdminUserError):
    status_code = 409
    code = "last_admin"
    message = "Không thể thực hiện: đây là quản trị viên đang hoạt động cuối cùng."


class AlreadyLocked(AdminUserError):
    status_code = 409
    code = "already_locked"
    message = "Tài khoản đang ở trạng thái khóa."


class NotLocked(AdminUserError):
    status_code = 409
    code = "not_locked"
    message = "Tài khoản không ở trạng thái khóa."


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


async def suggest_email(db: AsyncSession, full_name: str) -> str | None:
    """Free school address for a new account; a suggestion only, create_user still checks it."""
    local_part = email_local_part(full_name)
    if not local_part:
        return None
    # Soft-deleted rows count too: the unique index covers every row.
    email = func.lower(User.email)
    taken = await db.scalars(
        select(email).where(
            email.startswith(local_part, autoescape=True),
            email.endswith(f"@{SCHOOL_EMAIL_DOMAIN}", autoescape=True),
        )
    )
    return next_free_email(local_part, set(taken))


# --- single user ---------------------------------------------------------------------------


async def get_user(db: AsyncSession, user_id: uuid.UUID) -> User:
    user = await db.scalar(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
    if user is None:
        raise UserNotFound()
    return user


async def _role(db: AsyncSession, code: RoleCode) -> Role:
    role = await db.scalar(select(Role).where(Role.code == code.value))
    if role is None:  # seeded by 0001_auth; missing means a broken database
        raise AdminUserError(f"Vai trò {code.value} chưa được khởi tạo.")
    return role


async def _ensure_unique(
    db: AsyncSession, *, email: str | None, code: str | None, exclude: uuid.UUID | None = None
) -> None:
    # Soft-deleted rows keep their email/code: the unique indexes cover every row.
    if email is not None:
        stmt = select(User.id).where(func.lower(User.email) == email.lower())
        if exclude is not None:
            stmt = stmt.where(User.id != exclude)
        if await db.scalar(stmt.limit(1)) is not None:
            raise EmailTaken()
    if code is not None:
        stmt = select(User.id).where(User.code == code)
        if exclude is not None:
            stmt = stmt.where(User.id != exclude)
        if await db.scalar(stmt.limit(1)) is not None:
            raise CodeTaken()


@asynccontextmanager
async def uniqueness_conflicts(db: AsyncSession) -> AsyncIterator[None]:
    """Translate a lost uniqueness race into the matching 409 (the transaction is rolled back)."""
    try:
        yield
    except IntegrityError as exc:
        await db.rollback()
        message = str(exc.orig)
        if "users_email_lower_key" in message:
            raise EmailTaken() from exc
        if "users_code_key" in message:
            raise CodeTaken() from exc
        raise


async def _commit(db: AsyncSession) -> None:
    async with uniqueness_conflicts(db):
        await db.commit()


def _json_value(value: Any) -> Any:
    return value.isoformat() if isinstance(value, date) else value


async def _revoke_sessions(
    db: AsyncSession, user: User, reason: SessionRevokeReason, now: datetime
) -> None:
    """Sign the user out everywhere; load_principal rejects their access tokens right away."""
    await db.execute(
        update(AuthSession)
        .where(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=now, revoked_reason=reason.value)
    )
    user.token_version += 1


async def _ensure_not_last_admin(db: AsyncSession, user: User) -> None:
    """Refuse to remove the last active administrator (lock, delete or demote)."""
    if user.role.code != RoleCode.ADMIN or user.status != UserStatus.ACTIVE:
        return
    others = await db.scalar(
        select(func.count())
        .select_from(User)
        .join(Role, User.role_id == Role.id)
        .where(
            Role.code == RoleCode.ADMIN.value,
            User.status == UserStatus.ACTIVE.value,
            User.deleted_at.is_(None),
            User.id != user.id,
        )
    )
    if not others:
        raise LastAdmin()


async def create_user(
    db: AsyncSession,
    data: AdminUserCreate,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> tuple[User, str]:
    """Create an active account with the configured temporary password.

    Returns the user and the temporary password to hand over. The account is flagged
    must_change_password until the user changes it (POST /auth/change-password).
    """
    now = now or datetime.now(UTC)
    await _ensure_unique(db, email=data.email, code=data.code)
    role = await _role(db, data.role)
    temporary_password = cfg.admin_temp_password.get_secret_value()
    user = User(
        id=uuid.uuid4(),
        email=data.email,
        full_name=data.full_name,
        role_id=role.id,
        code=data.code,
        phone=data.phone,
        department=data.department,
        class_name=data.class_name,
        academic_year=data.academic_year,
        date_of_birth=data.date_of_birth,
        gender=data.gender.value if data.gender else None,
        status=UserStatus.ACTIVE.value,
        password_hash=hash_password(temporary_password),
        must_change_password=True,
        created_by=actor.id,
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    await db.flush()
    log_activity(
        db,
        user.id,
        ActivityAction.USER_CREATED,
        actor_id=actor.id,
        details={"role": role.code, "email": user.email},
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)
    await db.refresh(user)
    return user, temporary_password


async def update_user(
    db: AsyncSession,
    user_id: uuid.UUID,
    data: AdminUserUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> User:
    """Apply the fields present in `data`; unchanged values are not logged."""
    now = now or datetime.now(UTC)
    user = await get_user(db, user_id)
    new_values: dict[str, Any] = {}
    for field in EDITABLE_FIELDS:
        if field not in data.model_fields_set:
            continue
        new = getattr(data, field)
        if field == "gender" and new is not None:
            new = new.value
        if new != getattr(user, field):
            new_values[field] = new
    if not new_values:
        return user

    await _ensure_unique(
        db, email=new_values.get("email"), code=new_values.get("code"), exclude=user.id
    )
    changes = {
        field: {"from": _json_value(getattr(user, field)), "to": _json_value(new)}
        for field, new in new_values.items()
    }
    for field, new in new_values.items():
        setattr(user, field, new)
    user.updated_at = now
    log_activity(
        db,
        user.id,
        ActivityAction.USER_UPDATED,
        actor_id=actor.id,
        details={"changes": changes},
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)
    await db.refresh(user)
    return user


async def delete_user(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> None:
    """Soft delete: hide the account, keep its history, sign it out everywhere."""
    now = now or datetime.now(UTC)
    user = await get_user(db, user_id)
    if user.id == actor.id:
        raise CannotModifySelf()
    await _ensure_not_last_admin(db, user)
    user.deleted_at = now
    await _revoke_sessions(db, user, SessionRevokeReason.ADMIN, now)
    log_activity(
        db,
        user.id,
        ActivityAction.USER_DELETED,
        actor_id=actor.id,
        details={"email": user.email},
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)


# --- role, lock / unlock, password ----------------------------------------------------------


async def change_role(
    db: AsyncSession,
    user_id: uuid.UUID,
    role: RoleCode,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> User:
    """Assign another system role. Sessions are revoked: access tokens carry the old role."""
    now = now or datetime.now(UTC)
    user = await get_user(db, user_id)
    if user.role.code == role.value:
        return user
    if user.id == actor.id:
        raise CannotModifySelf()
    await _ensure_not_last_admin(db, user)
    previous = user.role.code
    new_role = await _role(db, role)
    user.role_id = new_role.id
    user.role = new_role
    user.updated_at = now
    await _revoke_sessions(db, user, SessionRevokeReason.ADMIN, now)
    log_activity(
        db,
        user.id,
        ActivityAction.ROLE_CHANGED,
        actor_id=actor.id,
        details={"from": previous, "to": new_role.code},
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)
    await db.refresh(user)
    return user


async def lock_user(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    reason: str | None,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> User:
    """Lock the account and sign it out everywhere; login is refused until unlocked."""
    now = now or datetime.now(UTC)
    user = await get_user(db, user_id)
    if user.id == actor.id:
        raise CannotModifySelf()
    if user.status == UserStatus.LOCKED:
        raise AlreadyLocked()
    await _ensure_not_last_admin(db, user)
    previous = user.status
    user.status = UserStatus.LOCKED.value
    user.updated_at = now
    await _revoke_sessions(db, user, SessionRevokeReason.ACCOUNT_LOCKED, now)
    log_activity(
        db,
        user.id,
        ActivityAction.USER_LOCKED,
        actor_id=actor.id,
        details={"reason": reason, "previous_status": previous},
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)
    await db.refresh(user)
    return user


async def unlock_user(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
) -> User:
    """Reactivate a locked or suspended account and clear the failed-login lockout."""
    now = now or datetime.now(UTC)
    user = await get_user(db, user_id)
    if user.status == UserStatus.ACTIVE:
        raise NotLocked()
    previous = user.status
    user.status = UserStatus.ACTIVE.value
    user.failed_login_count = 0
    user.locked_until = None
    user.updated_at = now
    log_activity(
        db,
        user.id,
        ActivityAction.USER_UNLOCKED,
        actor_id=actor.id,
        details={"previous_status": previous},
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)
    await db.refresh(user)
    return user


async def reset_password(
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> tuple[User, str]:
    """Set the temporary password again, require a change and sign the user out."""
    now = now or datetime.now(UTC)
    user = await get_user(db, user_id)
    if user.id == actor.id:
        raise CannotModifySelf("Hãy dùng chức năng đổi mật khẩu cho tài khoản của bạn.")
    temporary_password = cfg.admin_temp_password.get_secret_value()
    user.password_hash = hash_password(temporary_password)
    user.must_change_password = True
    user.failed_login_count = 0
    user.locked_until = None
    user.updated_at = now
    await _revoke_sessions(db, user, SessionRevokeReason.PASSWORD_CHANGED, now)
    log_activity(
        db,
        user.id,
        ActivityAction.PASSWORD_RESET,
        actor_id=actor.id,
        ip_address=ip_address,
        now=now,
    )
    await _commit(db)
    await db.refresh(user)
    return user, temporary_password


# --- roles ----------------------------------------------------------------------------------


async def list_roles(db: AsyncSession) -> list[RoleOut]:
    counts = dict(
        (
            await db.execute(
                select(Role.code, func.count(User.id))
                .outerjoin(User, (User.role_id == Role.id) & User.deleted_at.is_(None))
                .group_by(Role.code)
            )
        ).all()
    )
    roles = await db.scalars(select(Role).order_by(Role.created_at, Role.code))
    result = []
    for role in roles:
        try:
            permissions = ROLE_PERMISSIONS[RoleCode(role.code)]
        except ValueError:
            permissions = ()
        result.append(
            RoleOut(
                code=role.code,
                name=role.name,
                description=role.description,
                is_system=role.is_system,
                user_count=counts.get(role.code, 0),
                permissions=[PermissionOut(code=p.code, label=p.label) for p in permissions],
            )
        )
    return result
