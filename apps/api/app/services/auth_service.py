"""Authentication use cases: login, refresh-token rotation, logout, principal loading.

Persistence goes through the ORM models in app.db.models. Each public function owns its
transaction (commits on success, and also on failures that must be recorded, e.g. failed
login counters or reuse-triggered revocations).
"""

from __future__ import annotations

import ipaddress
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import lru_cache

from sqlalchemy import exists, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, settings
from app.core.google_identity import GoogleIdentity
from app.core.passwords import hash_password, needs_rehash, verify_password
from app.core.roles import RoleCode
from app.core.security import (
    AccessTokenClaims,
    create_access_token,
    generate_refresh_token,
)
from app.db.models import (
    ActivityAction,
    AuthSession,
    SessionRevokeReason,
    User,
    UserStatus,
    hash_refresh_token,
)
from app.services.activity_log import log_activity

# A rotated token presented again within this window is treated as a concurrent refresh
# (e.g. two tabs) rather than theft: the caller is told to retry with the newer cookie.
REFRESH_RACE_GRACE = timedelta(seconds=20)
_USER_AGENT_MAX = 512
_CANONICAL_ROLES = {role.value for role in RoleCode}


class AuthError(Exception):
    status_code = 401
    code = "unauthorized"
    message = "Phiên đăng nhập không hợp lệ."

    def __init__(self, message: str | None = None, *, retry_after: int | None = None) -> None:
        super().__init__(message or self.message)
        self.message = message or self.message
        self.retry_after = retry_after


class InvalidCredentials(AuthError):
    code = "invalid_credentials"
    message = "Email hoặc mật khẩu không đúng."


class AccountLocked(AuthError):
    status_code = 423
    code = "account_locked"
    message = "Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau."


class AccountDisabled(AuthError):
    status_code = 403
    code = "account_disabled"
    message = "Tài khoản đã bị khóa hoặc tạm ngưng. Vui lòng liên hệ quản trị viên."


class InvalidRefreshToken(AuthError):
    code = "invalid_refresh_token"
    message = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."


class RefreshTokenReuse(InvalidRefreshToken):
    code = "refresh_token_reuse"


class RefreshRace(AuthError):
    status_code = 409
    code = "refresh_race"
    message = "Phiên đang được làm mới ở nơi khác. Vui lòng thử lại."


class InvalidPrincipal(AuthError):
    code = "invalid_token"


class InvalidCurrentPassword(AuthError):
    status_code = 400
    code = "invalid_current_password"
    message = "Mật khẩu hiện tại không đúng."


class PasswordNotChanged(AuthError):
    status_code = 422
    code = "password_not_changed"
    message = "Mật khẩu mới phải khác mật khẩu hiện tại và mật khẩu tạm được cấp."


class DemoAccountUnavailable(AuthError):
    status_code = 404
    code = "demo_account_unavailable"
    message = "Tài khoản demo cho vai trò này chưa được tạo. Chạy `npm run seed:dev -- --apply`."


class GoogleLoginDisabled(AuthError):
    status_code = 503
    code = "google_login_disabled"
    message = "Đăng nhập bằng Google chưa được cấu hình."


class GoogleLoginUnavailable(AuthError):
    status_code = 503
    code = "google_unavailable"
    message = "Chưa kết nối được tới Google. Vui lòng thử lại sau."


class InvalidGoogleToken(AuthError):
    code = "invalid_google_token"
    message = "Không xác thực được tài khoản Google. Vui lòng thử lại."


class GoogleNotLinked(AuthError):
    status_code = 403
    code = "google_not_linked"


class GooglePasswordChangeRequired(AuthError):
    status_code = 403
    code = "google_password_change_required"
    message = (
        "Tài khoản đang dùng mật khẩu tạm. Hãy đăng nhập bằng email trường và đổi mật khẩu "
        "trước khi dùng Google."
    )


@dataclass(frozen=True)
class IssuedTokens:
    access_token: str
    expires_in: int
    refresh_token: str
    refresh_expires_at: datetime
    is_persistent: bool
    user: User


@dataclass(frozen=True)
class ClientInfo:
    user_agent: str | None = None
    ip_address: str | None = None

    @classmethod
    def from_raw(cls, user_agent: str | None, host: str | None) -> ClientInfo:
        ip = None
        if host:
            try:
                ip = str(ipaddress.ip_address(host))
            except ValueError:
                ip = None  # e.g. "testclient"
        return cls(user_agent=(user_agent or None) and user_agent[:_USER_AGENT_MAX], ip_address=ip)


@lru_cache(maxsize=1)
def _dummy_password_hash() -> str:
    # Verifying against this keeps response time similar for unknown emails.
    return hash_password(uuid.uuid4().hex)


def _role_code(user: User) -> str:
    code = user.role.code if user.role is not None else None
    if code not in _CANONICAL_ROLES:
        raise AccountDisabled()
    return code


def _issue(
    user: User, auth_session: AuthSession, refresh_token: str, now: datetime, cfg: Settings
) -> IssuedTokens:
    access_token, expires_in = create_access_token(
        user_id=user.id,
        session_id=auth_session.id,
        role=_role_code(user),
        token_version=user.token_version,
        now=now,
        cfg=cfg,
    )
    return IssuedTokens(
        access_token=access_token,
        expires_in=expires_in,
        refresh_token=refresh_token,
        refresh_expires_at=auth_session.expires_at,
        is_persistent=auth_session.is_persistent,
        user=user,
    )


def _new_session(
    *,
    user_id: uuid.UUID,
    family_id: uuid.UUID,
    expires_at: datetime,
    is_persistent: bool,
    client: ClientInfo,
    now: datetime,
) -> tuple[AuthSession, str]:
    refresh_token = generate_refresh_token()
    auth_session = AuthSession(
        id=uuid.uuid4(),
        user_id=user_id,
        family_id=family_id,
        refresh_token_hash=hash_refresh_token(refresh_token),
        created_at=now,
        last_used_at=now,
        expires_at=expires_at,
        is_persistent=is_persistent,
        user_agent=client.user_agent,
        ip_address=client.ip_address,
    )
    return auth_session, refresh_token


async def authenticate(
    db: AsyncSession,
    *,
    email: str,
    password: str,
    remember_me: bool,
    client: ClientInfo,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> IssuedTokens:
    now = now or datetime.now(UTC)
    user = await db.scalar(
        select(User).where(
            func.lower(User.email) == email.strip().lower(), User.deleted_at.is_(None)
        )
    )
    if user is None or not user.password_hash:
        verify_password(_dummy_password_hash(), password)
        raise InvalidCredentials()

    if user.locked_until is not None and user.locked_until > now:
        raise AccountLocked(retry_after=int((user.locked_until - now).total_seconds()) + 1)

    if not verify_password(user.password_hash, password):
        user.failed_login_count += 1
        if user.failed_login_count >= cfg.login_max_failed_attempts:
            user.failed_login_count = 0
            user.locked_until = now + timedelta(seconds=cfg.login_lockout_seconds)
        await db.commit()
        raise InvalidCredentials()

    if user.status != UserStatus.ACTIVE:
        raise AccountDisabled()
    _role_code(user)

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    return await _start_login(db, user, remember_me=remember_me, client=client, now=now, cfg=cfg)


async def _start_login(
    db: AsyncSession,
    user: User,
    *,
    remember_me: bool,
    client: ClientInfo,
    now: datetime,
    cfg: Settings,
    method: str = "password",
) -> IssuedTokens:
    """Open a new login (session family) for an already-verified, active user."""
    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = now
    auth_session, refresh_token = _new_session(
        user_id=user.id,
        family_id=uuid.uuid4(),
        expires_at=now + timedelta(seconds=cfg.refresh_token_ttl_seconds),
        is_persistent=remember_me,
        client=client,
        now=now,
    )
    db.add(auth_session)
    log_activity(
        db,
        user.id,
        ActivityAction.LOGIN,
        actor_id=user.id,
        details={"method": method},
        ip_address=client.ip_address,
        now=now,
    )
    await db.commit()
    return _issue(user, auth_session, refresh_token, now, cfg)


async def authenticate_google(
    db: AsyncSession,
    *,
    identity: GoogleIdentity,
    remember_me: bool,
    client: ClientInfo,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> IssuedTokens:
    """Sign in the student whose personal email is this (already verified) Google account.

    Never creates or links accounts: the student sets the personal email in their profile.
    """
    now = now or datetime.now(UTC)
    result = await db.scalars(
        select(User)
        .where(func.lower(User.personal_email) == identity.email.lower(), User.deleted_at.is_(None))
        .limit(2)
    )
    users = result.all()
    if len(users) != 1 or users[0].role is None or users[0].role.code != RoleCode.STUDENT.value:
        raise GoogleNotLinked(
            f"Email {identity.email} chưa được liên kết với tài khoản sinh viên nào. Hãy đăng nhập "
            "bằng email trường, rồi cập nhật Email cá nhân trong Hồ sơ."
        )
    user = users[0]
    if user.status != UserStatus.ACTIVE:
        raise AccountDisabled()
    if user.must_change_password:
        # After an administrator's reset only the holder of the new password may come back in,
        # not whoever set the personal email before.
        raise GooglePasswordChangeRequired()
    return await _start_login(
        db, user, remember_me=remember_me, client=client, now=now, cfg=cfg, method="google"
    )


def demo_account_email(role: RoleCode, cfg: Settings = settings) -> str:
    return {
        RoleCode.ADMIN: cfg.dev_admin_email,
        RoleCode.ACADEMIC_STAFF: cfg.dev_staff_email,
        RoleCode.STUDENT_AFFAIRS: cfg.dev_student_affairs_email,
        RoleCode.IT_SUPPORT: cfg.dev_it_support_email,
        RoleCode.STUDENT: cfg.dev_student_email,
    }[role]


async def authenticate_demo(
    db: AsyncSession,
    *,
    role: RoleCode,
    remember_me: bool,
    client: ClientInfo,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> IssuedTokens:
    """Passwordless login into the seeded dev account of `role`.

    The caller must check cfg.demo_login_active first. Only the configured DEV_*_EMAIL
    account is used, and only if it really has `role` and is active (seed it with
    `npm run seed:dev -- --apply`).
    """
    now = now or datetime.now(UTC)
    email = demo_account_email(role, cfg)
    user = await db.scalar(
        select(User).where(
            func.lower(User.email) == email.strip().lower(), User.deleted_at.is_(None)
        )
    )
    if user is None or user.role is None or user.role.code != role.value:
        raise DemoAccountUnavailable()
    if user.status != UserStatus.ACTIVE:
        raise AccountDisabled()
    return await _start_login(
        db, user, remember_me=remember_me, client=client, now=now, cfg=cfg, method="demo"
    )


async def _revoke_family(
    db: AsyncSession, family_id: uuid.UUID, reason: SessionRevokeReason, now: datetime
) -> None:
    await db.execute(
        update(AuthSession)
        .where(AuthSession.family_id == family_id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=now, revoked_reason=reason.value)
    )


async def rotate_refresh_token(
    db: AsyncSession,
    raw_refresh_token: str,
    *,
    client: ClientInfo,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> IssuedTokens:
    now = now or datetime.now(UTC)
    current = await db.scalar(
        select(AuthSession)
        .where(AuthSession.refresh_token_hash == hash_refresh_token(raw_refresh_token))
        .with_for_update()
    )
    if current is None:
        raise InvalidRefreshToken()

    if current.revoked_at is not None:
        if current.revoked_reason == SessionRevokeReason.ROTATED:
            if current.revoked_at + REFRESH_RACE_GRACE >= now:
                raise RefreshRace()
            # A token that was already exchanged is being replayed: assume it leaked.
            await _revoke_family(db, current.family_id, SessionRevokeReason.REUSE_DETECTED, now)
            await db.commit()
            raise RefreshTokenReuse()
        raise InvalidRefreshToken()

    if current.is_expired(now):
        raise InvalidRefreshToken()

    user = await db.get(User, current.user_id)
    if (
        user is None
        or not user.is_active
        or (user.locked_until is not None and user.locked_until > now)
        or user.role is None
        or user.role.code not in _CANONICAL_ROLES
    ):
        await _revoke_family(db, current.family_id, SessionRevokeReason.ACCOUNT_LOCKED, now)
        await db.commit()
        raise InvalidRefreshToken()

    replacement, refresh_token = _new_session(
        user_id=user.id,
        family_id=current.family_id,
        expires_at=current.expires_at,  # absolute cap from the original login
        is_persistent=current.is_persistent,
        client=client,
        now=now,
    )
    db.add(replacement)
    await db.flush()
    current.revoked_at = now
    current.revoked_reason = SessionRevokeReason.ROTATED.value
    current.replaced_by_id = replacement.id
    current.last_used_at = now
    await db.commit()
    return _issue(user, replacement, refresh_token, now, cfg)


async def revoke_refresh_token(
    db: AsyncSession, raw_refresh_token: str, *, now: datetime | None = None
) -> bool:
    """Log out the login (session family) that owns this refresh token."""
    now = now or datetime.now(UTC)
    current = await db.scalar(
        select(AuthSession).where(
            AuthSession.refresh_token_hash == hash_refresh_token(raw_refresh_token)
        )
    )
    if current is None:
        return False
    await _revoke_family(db, current.family_id, SessionRevokeReason.LOGOUT, now)
    await db.commit()
    return True


async def revoke_all_sessions(db: AsyncSession, user: User, *, now: datetime | None = None) -> None:
    """Log out everywhere: revoke every session and invalidate outstanding access tokens."""
    now = now or datetime.now(UTC)
    await db.execute(
        update(AuthSession)
        .where(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=now, revoked_reason=SessionRevokeReason.LOGOUT_ALL.value)
    )
    user.token_version += 1
    await db.commit()


async def load_principal(
    db: AsyncSession, claims: AccessTokenClaims, *, now: datetime | None = None
) -> User:
    """Return the active user behind a decoded access token, or raise InvalidPrincipal."""
    now = now or datetime.now(UTC)
    user = await db.get(User, claims.user_id)
    if (
        user is None
        or not user.is_active
        or user.token_version != claims.token_version
        or user.role is None
        or user.role.code != claims.role
    ):
        raise InvalidPrincipal()

    auth_session = await db.get(AuthSession, claims.session_id)
    if auth_session is None or auth_session.user_id != user.id or auth_session.is_expired(now):
        raise InvalidPrincipal()
    if auth_session.revoked_at is not None:
        # A token minted before the latest rotation stays valid while its login is alive.
        if auth_session.revoked_reason != SessionRevokeReason.ROTATED:
            raise InvalidPrincipal()
        family_alive = await db.scalar(
            select(
                exists().where(
                    AuthSession.family_id == auth_session.family_id,
                    AuthSession.revoked_at.is_(None),
                )
            )
        )
        if not family_alive:
            raise InvalidPrincipal()
    return user


async def change_password(
    db: AsyncSession,
    user: User,
    *,
    current_password: str,
    new_password: str,
    session_id: uuid.UUID,
    client: ClientInfo,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> None:
    """Set a new password, clear must_change_password, sign out every other login."""
    now = now or datetime.now(UTC)
    if not user.password_hash or not verify_password(user.password_hash, current_password):
        raise InvalidCurrentPassword()
    if new_password in (current_password, cfg.admin_temp_password.get_secret_value()):
        raise PasswordNotChanged()

    current = await db.get(AuthSession, session_id)
    revoke = update(AuthSession).where(
        AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None)
    )
    if current is not None:
        revoke = revoke.where(AuthSession.family_id != current.family_id)
    await db.execute(
        revoke.values(revoked_at=now, revoked_reason=SessionRevokeReason.PASSWORD_CHANGED.value)
    )
    user.password_hash = hash_password(new_password)
    user.must_change_password = False
    user.password_changed_at = now
    log_activity(
        db,
        user.id,
        ActivityAction.PASSWORD_CHANGED,
        actor_id=user.id,
        ip_address=client.ip_address,
        now=now,
    )
    await db.commit()
