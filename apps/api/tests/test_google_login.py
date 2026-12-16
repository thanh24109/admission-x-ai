"""Google login without a database or network: token checks, account rules and the endpoint."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app.api import deps
from app.core import google_identity
from app.core.config import settings
from app.core.google_identity import GoogleIdentity, GoogleTokenError, verify_google_id_token
from app.main import app
from app.services import auth_service, profile_service
from app.services.auth_service import ClientInfo

CLIENT_ID = "test.apps.googleusercontent.com"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def _google(monkeypatch):
    jwks = SimpleNamespace(
        get_signing_key_from_jwt=lambda token: SimpleNamespace(key=KEY.public_key())
    )
    monkeypatch.setattr(google_identity, "_jwks_client", lambda: jwks)
    monkeypatch.setattr(settings, "google_client_id", CLIENT_ID)
    yield
    app.dependency_overrides.clear()


def _token(key=KEY, **overrides) -> str:
    now = datetime.now(UTC)
    claims = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "sub": "1234567890",
        "email": "An.Nguyen@gmail.com",
        "email_verified": True,
        "iat": now,
        "exp": now + timedelta(hours=1),
        **overrides,
    }
    return jwt.encode(claims, key, algorithm="RS256")


def test_valid_token_gives_the_google_email() -> None:
    assert verify_google_id_token(_token(), CLIENT_ID).email == "An.Nguyen@gmail.com"


@pytest.mark.parametrize(
    "token",
    [
        _token(OTHER_KEY),
        _token(aud="another-app"),
        _token(iss="https://evil.example"),
        _token(exp=datetime.now(UTC) - timedelta(minutes=5)),
        _token(email_verified=False),
        _token(email=None),
        jwt.encode({"aud": CLIENT_ID}, "x" * 32, algorithm="HS256"),
        "not-a-token",
    ],
    ids=["signature", "audience", "issuer", "expired", "unverified", "no-email", "hs256", "junk"],
)
def test_bad_tokens_are_refused(token: str) -> None:
    with pytest.raises(GoogleTokenError):
        verify_google_id_token(token, CLIENT_ID)


def _user(**overrides):
    return SimpleNamespace(
        **{
            "status": "active",
            "role": SimpleNamespace(code="STUDENT"),
            "must_change_password": False,
            **overrides,
        }
    )


async def _login(monkeypatch, *users):
    async def scalars(_stmt):
        return SimpleNamespace(all=lambda: list(users))

    async def start(_db, user, **kwargs):
        return user, kwargs["method"]

    monkeypatch.setattr(auth_service, "_start_login", start)
    return await auth_service.authenticate_google(
        SimpleNamespace(scalars=scalars),
        identity=GoogleIdentity(email="an@gmail.com"),
        remember_me=True,
        client=ClientInfo(),
    )


@pytest.mark.anyio
async def test_active_student_signs_in(monkeypatch) -> None:
    user = _user()
    assert await _login(monkeypatch, user) == (user, "google")


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("users", "code"),
    [
        ([], "google_not_linked"),
        ([_user(), _user()], "google_not_linked"),
        ([_user(role=SimpleNamespace(code="ADMIN"))], "google_not_linked"),
        ([_user(status="locked")], "account_disabled"),
        ([_user(must_change_password=True)], "google_password_change_required"),
    ],
    ids=["unknown", "ambiguous", "not-a-student", "locked", "temporary-password"],
)
async def test_other_accounts_are_refused(monkeypatch, users, code: str) -> None:
    with pytest.raises(auth_service.AuthError) as caught:
        await _login(monkeypatch, *users)
    assert caught.value.code == code


def _client() -> TestClient:
    async def fake_db():
        yield None

    app.dependency_overrides[deps.get_auth_db] = fake_db
    return TestClient(app)


def test_endpoint_is_off_without_a_client_id(monkeypatch) -> None:
    client = _client()
    assert client.get("/api/v1/auth/google").json() == {"client_id": CLIENT_ID}
    monkeypatch.setattr(settings, "google_client_id", "")
    assert client.get("/api/v1/auth/google").json() == {"client_id": None}
    response = client.post("/api/v1/auth/google", json={"credential": _token()})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "google_login_disabled"


def test_endpoint_rejects_bad_token_and_foreign_origin(monkeypatch) -> None:
    monkeypatch.setattr("app.api.routes.auth.require_token_config", lambda: None)
    client = _client()
    response = client.post("/api/v1/auth/google", json={"credential": "junk"})
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "invalid_google_token"
    response = client.post(
        "/api/v1/auth/google",
        json={"credential": _token()},
        headers={"Origin": "https://evil.example"},
    )
    assert response.status_code == 403


@pytest.mark.anyio
async def test_personal_email_of_another_account_is_refused() -> None:
    async def scalar(_stmt):
        return "other-user-id"

    with pytest.raises(profile_service.PersonalEmailTaken):
        await profile_service.ensure_personal_email_free(
            SimpleNamespace(scalar=scalar), "an@gmail.com", user_id="me"
        )
