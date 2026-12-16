"""Verification of Google ID tokens (Sign in with Google, OAuth client of type "Web").

The browser gets the token from Google Identity Services and posts it to /auth/google. Only the
public client id is needed: the token is signed by Google and checked against its public keys,
so there is no client secret to keep.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

import jwt

GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = {"https://accounts.google.com", "accounts.google.com"}
_CLOCK_SKEW_SECONDS = 30


class GoogleTokenError(Exception):
    """The token is malformed, expired, not from Google or not meant for this application."""


class GoogleUnavailable(Exception):
    """Google's public keys could not be fetched."""


@dataclass(frozen=True)
class GoogleIdentity:
    email: str


@lru_cache(maxsize=1)
def _jwks_client() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(GOOGLE_JWKS_URL, lifespan=3600, timeout=10)


def verify_google_id_token(credential: str, client_id: str) -> GoogleIdentity:
    """Blocking (may fetch Google's keys): call it from a thread."""
    try:
        key = _jwks_client().get_signing_key_from_jwt(credential).key
        claims = jwt.decode(
            credential,
            key,
            algorithms=["RS256"],
            audience=client_id,
            leeway=_CLOCK_SKEW_SECONDS,
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
    except jwt.PyJWKClientConnectionError as exc:
        raise GoogleUnavailable from exc
    except jwt.PyJWTError as exc:
        raise GoogleTokenError from exc
    email = claims.get("email")
    if claims["iss"] not in GOOGLE_ISSUERS:
        raise GoogleTokenError
    # An address Google has not verified could belong to anyone.
    if claims.get("email_verified") is not True or not isinstance(email, str) or not email:
        raise GoogleTokenError
    return GoogleIdentity(email=email)
