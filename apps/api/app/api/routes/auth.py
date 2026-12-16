"""/api/v1/auth — login, Google login, refresh (rotation), logout, logout-all, me.

The refresh token only travels in an HttpOnly cookie scoped to settings.refresh_cookie_path;
the access token is returned in the JSON body and sent back as `Authorization: Bearer`.
Cookie-authenticated endpoints reject foreign `Origin` headers (CSRF defence on top of
SameSite).
"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_access_claims, get_auth_db, get_current_user
from app.core.config import settings
from app.core.google_identity import GoogleTokenError, GoogleUnavailable, verify_google_id_token
from app.core.roles import RoleCode
from app.core.security import AccessTokenClaims, TokenConfigError, require_token_config
from app.db.models import User
from app.schemas.auth import (
    ChangePasswordRequest,
    DemoAccount,
    DemoLoginRequest,
    GoogleLoginConfig,
    GoogleLoginRequest,
    LoginRequest,
    TokenResponse,
    UserPublic,
)
from app.services import auth_service
from app.services.auth_service import AuthError, ClientInfo, IssuedTokens

router = APIRouter(prefix="/auth", tags=["auth"])


def user_public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.code,
        status=user.status,
        code=user.code,
        department=user.department,
        must_change_password=user.must_change_password,
    )


def _client(request: Request) -> ClientInfo:
    return ClientInfo.from_raw(
        request.headers.get("user-agent"), request.client.host if request.client else None
    )


def _check_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin is not None and origin not in settings.cors_origins:
        raise auth_error(status.HTTP_403_FORBIDDEN, "bad_origin", "Nguồn yêu cầu không hợp lệ.")


def _cookie_kwargs() -> dict:
    return {
        "path": settings.refresh_cookie_path,
        "secure": settings.effective_refresh_cookie_secure,
        "httponly": True,
        "samesite": settings.refresh_cookie_samesite,
    }


def _set_refresh_cookie(response: Response, issued: IssuedTokens) -> None:
    max_age = None
    expires = None
    if issued.is_persistent:
        remaining = int((issued.refresh_expires_at - datetime.now(UTC)).total_seconds())
        max_age = max(remaining, 0)
        expires = issued.refresh_expires_at
    response.set_cookie(
        settings.refresh_cookie_name,
        issued.refresh_token,
        max_age=max_age,
        expires=expires,
        **_cookie_kwargs(),
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(settings.refresh_cookie_name, **_cookie_kwargs())


def _token_body(issued: IssuedTokens) -> TokenResponse:
    return TokenResponse(
        access_token=issued.access_token,
        expires_in=issued.expires_in,
        user=user_public(issued.user),
    )


def _error_response(exc: AuthError, *, clear_cookie: bool) -> JSONResponse:
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    if exc.status_code == status.HTTP_401_UNAUTHORIZED:
        headers = {**(headers or {}), "WWW-Authenticate": "Bearer"}
    response = JSONResponse(
        status_code=exc.status_code,
        content={"detail": {"code": exc.code, "message": exc.message}},
        headers=headers,
    )
    if clear_cookie:
        _clear_refresh_cookie(response)
    return response


def _token_config_unavailable() -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "detail": {
                "code": "auth_unavailable",
                "message": "Hệ thống xác thực chưa được cấu hình.",
            }
        },
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_auth_db),
):
    _check_origin(request)
    try:
        require_token_config()
        issued = await auth_service.authenticate(
            db,
            email=payload.email,
            password=payload.password,
            remember_me=payload.remember_me,
            client=_client(request),
        )
    except AuthError as exc:
        return _error_response(exc, clear_cookie=False)
    except TokenConfigError:
        return _token_config_unavailable()
    _set_refresh_cookie(response, issued)
    return _token_body(issued)


@router.get("/google", response_model=GoogleLoginConfig)
async def google_config() -> GoogleLoginConfig:
    """Client id the login page needs to draw Google's button; null when the feature is off."""
    return GoogleLoginConfig(client_id=settings.google_client_id.strip() or None)


@router.post("/google", response_model=TokenResponse)
async def google_login(
    payload: GoogleLoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_auth_db),
):
    """Sign in a student with the Google account of their personal email."""
    _check_origin(request)
    try:
        client_id = settings.google_client_id.strip()
        if not client_id:
            raise auth_service.GoogleLoginDisabled()
        require_token_config()
        try:
            identity = await asyncio.to_thread(
                verify_google_id_token, payload.credential, client_id
            )
        except GoogleTokenError as exc:
            raise auth_service.InvalidGoogleToken() from exc
        except GoogleUnavailable as exc:
            raise auth_service.GoogleLoginUnavailable() from exc
        issued = await auth_service.authenticate_google(
            db, identity=identity, remember_me=payload.remember_me, client=_client(request)
        )
    except AuthError as exc:
        return _error_response(exc, clear_cookie=False)
    except TokenConfigError:
        return _token_config_unavailable()
    _set_refresh_cookie(response, issued)
    return _token_body(issued)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(request: Request, response: Response, db: AsyncSession = Depends(get_auth_db)):
    _check_origin(request)
    raw = request.cookies.get(settings.refresh_cookie_name)
    if not raw:
        return _error_response(auth_service.InvalidRefreshToken(), clear_cookie=False)
    try:
        require_token_config()
        issued = await auth_service.rotate_refresh_token(db, raw, client=_client(request))
    except auth_service.RefreshRace as exc:
        # Keep the cookie: another tab already stored the newer one.
        return _error_response(exc, clear_cookie=False)
    except AuthError as exc:
        return _error_response(exc, clear_cookie=True)
    except TokenConfigError:
        return _token_config_unavailable()
    _set_refresh_cookie(response, issued)
    return _token_body(issued)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, db: AsyncSession = Depends(get_auth_db)) -> Response:
    """Idempotent: always clears the cookie, revokes the login if the token is known."""
    _check_origin(request)
    raw = request.cookies.get(settings.refresh_cookie_name)
    if raw:
        await auth_service.revoke_refresh_token(db, raw)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_refresh_cookie(response)
    return response


@router.post("/logout-all", status_code=status.HTTP_204_NO_CONTENT)
async def logout_all(
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    _check_origin(request)
    # get_auth_db is cached per request, so `user` already belongs to `db`.
    await auth_service.revoke_all_sessions(db, user)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_refresh_cookie(response)
    return response


def _require_demo_login() -> None:
    # 404, not 403: when disabled the endpoints should look like they do not exist.
    if not settings.demo_login_active:
        raise auth_error(status.HTTP_404_NOT_FOUND, "not_found", "Not Found")


@router.get("/demo-accounts", response_model=list[DemoAccount])
async def demo_accounts(_enabled: None = Depends(_require_demo_login)) -> list[DemoAccount]:
    """Seeded dev accounts offered as quick logins (development + DEMO_LOGIN_ENABLED only)."""
    return [
        DemoAccount(role=role, email=auth_service.demo_account_email(role))
        for role in (
            RoleCode.ADMIN,
            RoleCode.ACADEMIC_STAFF,
            RoleCode.STUDENT_AFFAIRS,
            RoleCode.IT_SUPPORT,
            RoleCode.STUDENT,
        )
    ]


@router.post("/demo-login", response_model=TokenResponse)
async def demo_login(
    payload: DemoLoginRequest,
    request: Request,
    response: Response,
    _enabled: None = Depends(_require_demo_login),  # before get_auth_db: 404 wins over 503
    db: AsyncSession = Depends(get_auth_db),
):
    """Passwordless sign-in into a seeded dev account; issues real tokens and cookie."""
    _check_origin(request)
    try:
        require_token_config()
        issued = await auth_service.authenticate_demo(
            db, role=payload.role, remember_me=payload.remember_me, client=_client(request)
        )
    except AuthError as exc:
        return _error_response(exc, clear_cookie=False)
    except TokenConfigError:
        return _token_config_unavailable()
    _set_refresh_cookie(response, issued)
    return _token_body(issued)


@router.get("/me", response_model=UserPublic)
async def me(user: User = Depends(get_current_user)) -> UserPublic:
    return user_public(user)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    claims: AccessTokenClaims = Depends(get_access_claims),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    """Replace the password (e.g. the temporary one handed over by an administrator).

    Clears must_change_password and signs out every other login; this one stays valid.
    """
    try:
        await auth_service.change_password(
            db,
            user,
            current_password=payload.current_password,
            new_password=payload.new_password,
            session_id=claims.session_id,
            client=_client(request),
        )
    except AuthError as exc:
        raise auth_error(exc.status_code, exc.code, exc.message) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
