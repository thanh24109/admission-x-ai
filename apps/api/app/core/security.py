"""Access tokens (JWT, short-lived) and opaque refresh tokens.

- Access token: HS256 JWT, settings.access_token_ttl_seconds (15 min). Claims: sub (user id),
  role, sid (auth_sessions.id), ver (users.token_version), typ="access", jti, iat, nbf, exp,
  iss, aud. Only the configured algorithm is accepted (no "none", no algorithm switching).
- Refresh token: 256-bit random string, never a JWT; only its SHA-256 is stored
  (app.db.models.hash_refresh_token).
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt

from app.core.config import Settings, settings

MIN_JWT_SECRET_LENGTH = 32
_REQUIRED_CLAIMS = ["sub", "sid", "ver", "role", "typ", "iat", "exp", "iss", "aud"]


class TokenConfigError(RuntimeError):
    """JWT_SECRET is missing or too short."""


class InvalidTokenError(Exception):
    """The access token is malformed, expired, or not issued by this API."""


@dataclass(frozen=True)
class AccessTokenClaims:
    user_id: uuid.UUID
    session_id: uuid.UUID
    role: str
    token_version: int
    expires_at: datetime


def _secret(cfg: Settings) -> str:
    secret = cfg.jwt_secret.get_secret_value() if cfg.jwt_secret else ""
    if len(secret) < MIN_JWT_SECRET_LENGTH:
        raise TokenConfigError(
            f"JWT_SECRET must be set and at least {MIN_JWT_SECRET_LENGTH} characters long."
        )
    return secret


def require_token_config(cfg: Settings = settings) -> None:
    """Fail fast (TokenConfigError) before any session row is written."""
    _secret(cfg)


def create_access_token(
    *,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
    role: str,
    token_version: int,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> tuple[str, int]:
    """Return (encoded JWT, lifetime in seconds)."""
    issued_at = now or datetime.now(UTC)
    ttl = cfg.access_token_ttl_seconds
    payload = {
        "sub": str(user_id),
        "sid": str(session_id),
        "role": role,
        "ver": token_version,
        "typ": "access",
        "jti": uuid.uuid4().hex,
        "iat": issued_at,
        "nbf": issued_at,
        "exp": issued_at + timedelta(seconds=ttl),
        "iss": cfg.jwt_issuer,
        "aud": cfg.jwt_audience,
    }
    return jwt.encode(payload, _secret(cfg), algorithm=cfg.jwt_algorithm), ttl


def decode_access_token(
    token: str, *, cfg: Settings = settings, leeway_seconds: int = 10
) -> AccessTokenClaims:
    secret = _secret(cfg)
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[cfg.jwt_algorithm],
            audience=cfg.jwt_audience,
            issuer=cfg.jwt_issuer,
            leeway=leeway_seconds,
            options={"require": _REQUIRED_CLAIMS},
        )
    except jwt.PyJWTError as exc:
        raise InvalidTokenError(str(exc)) from exc

    if payload.get("typ") != "access":
        raise InvalidTokenError("Not an access token.")
    try:
        return AccessTokenClaims(
            user_id=uuid.UUID(payload["sub"]),
            session_id=uuid.UUID(payload["sid"]),
            role=str(payload["role"]),
            token_version=int(payload["ver"]),
            expires_at=datetime.fromtimestamp(payload["exp"], UTC),
        )
    except (TypeError, ValueError) as exc:
        raise InvalidTokenError("Malformed claims.") from exc


def generate_refresh_token() -> str:
    return secrets.token_urlsafe(32)
