"""FastAPI dependencies for authentication and role-based access control.

Dependencies are resolved in parameter order, so the bearer token is validated before a
database session is requested: a request without a token gets 401 even when no database
is configured.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator, Callable, Coroutine
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import settings
from app.core.roles import RoleCode
from app.core.security import (
    AccessTokenClaims,
    InvalidTokenError,
    TokenConfigError,
    decode_access_token,
)
from app.db import session as db_session
from app.db.models import User
from app.services import auth_service
from app.services.storage import StorageNotConfigured, SupabaseStorage

bearer_scheme = HTTPBearer(auto_error=False, description="Access token (JWT, 15 minutes)")


def auth_error(
    status_code: int, code: str, message: str, headers: dict[str, str] | None = None
) -> HTTPException:
    return HTTPException(
        status_code=status_code, detail={"code": code, "message": message}, headers=headers
    )


def _unauthorized(code: str = "not_authenticated", message: str | None = None) -> HTTPException:
    return auth_error(
        status.HTTP_401_UNAUTHORIZED,
        code,
        message or "Bạn cần đăng nhập để tiếp tục.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _service_unavailable(message: str) -> HTTPException:
    return auth_error(status.HTTP_503_SERVICE_UNAVAILABLE, "auth_unavailable", message)


async def get_session_factory() -> async_sessionmaker[AsyncSession] | None:
    """Session factory, initialising the pool lazily (TestClient may skip the lifespan).

    Must be async: init_db() records the running event loop to rebuild the engine when the
    loop changes, and sync dependencies run in a threadpool without one.
    """
    db_session.init_db()
    return db_session.AsyncSessionLocal


async def get_auth_db(
    factory: async_sessionmaker[AsyncSession] | None = Depends(get_session_factory),
) -> AsyncGenerator[AsyncSession, None]:
    if factory is None:
        raise _service_unavailable("Hệ thống xác thực chưa được cấu hình cơ sở dữ liệu.")
    async with factory() as session:
        yield session


async def get_storage() -> AsyncGenerator[SupabaseStorage, None]:
    """Supabase Storage client for uploaded documents (docs/storage/01-supabase-storage.md)."""
    try:
        storage = SupabaseStorage.from_settings(settings)
    except StorageNotConfigured as exc:
        raise auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "storage_unavailable",
            "Kho lưu trữ tệp chưa được cấu hình.",
        ) from exc
    async with storage:
        yield storage


async def get_markdown_storage() -> AsyncGenerator[SupabaseStorage, None]:
    """Client of the separate Markdown bucket of the document pipeline (STORAGE_MARKDOWN_BUCKET)."""
    try:
        storage = SupabaseStorage.from_settings(settings, bucket=settings.storage_markdown_bucket)
    except StorageNotConfigured as exc:
        raise auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "storage_unavailable",
            "Kho lưu trữ tệp chưa được cấu hình.",
        ) from exc
    async with storage:
        yield storage


async def get_ticket_storage() -> AsyncGenerator[SupabaseStorage, None]:
    """Client of the support ticket attachments bucket (STORAGE_TICKET_BUCKET)."""
    try:
        storage = SupabaseStorage.from_settings(settings, bucket=settings.storage_ticket_bucket)
    except StorageNotConfigured as exc:
        raise auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "storage_unavailable",
            "Kho lưu trữ tệp chưa được cấu hình.",
        ) from exc
    async with storage:
        yield storage


def _decode(credentials: HTTPAuthorizationCredentials) -> AccessTokenClaims:
    try:
        return decode_access_token(credentials.credentials)
    except TokenConfigError as exc:
        raise _service_unavailable("Hệ thống xác thực chưa được cấu hình.") from exc
    except InvalidTokenError as exc:
        raise _unauthorized(
            "invalid_token", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn."
        ) from exc


async def get_access_claims(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AccessTokenClaims:
    if credentials is None:
        raise _unauthorized()
    return _decode(credentials)


async def _principal(db: AsyncSession, claims: AccessTokenClaims) -> User:
    try:
        return await auth_service.load_principal(db, claims)
    except auth_service.InvalidPrincipal as exc:
        raise _unauthorized(
            "invalid_token", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn."
        ) from exc


async def get_current_user(
    claims: AccessTokenClaims = Depends(get_access_claims),
    db: AsyncSession = Depends(get_auth_db),
) -> User:
    return await _principal(db, claims)


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    factory: async_sessionmaker[AsyncSession] | None = Depends(get_session_factory),
) -> User | None:
    """None for anonymous callers; a present-but-invalid token is still rejected with 401."""
    if credentials is None:
        return None
    claims = _decode(credentials)
    if factory is None:
        raise _service_unavailable("Hệ thống xác thực chưa được cấu hình cơ sở dữ liệu.")
    async with factory() as session:
        return await _principal(session, claims)


def require_roles(*roles: RoleCode) -> Callable[..., Coroutine[Any, Any, User]]:
    """Dependency factory: allow only users whose role is one of `roles`."""
    allowed = {role.value for role in roles}

    async def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role.code not in allowed:
            raise auth_error(
                status.HTTP_403_FORBIDDEN,
                "forbidden",
                "Bạn không có quyền truy cập chức năng này.",
            )
        return user

    dependency.__name__ = f"require_roles_{'_'.join(sorted(allowed)).lower()}"
    return dependency
