"""Auth unit tests that need no database: tokens, dependencies, RBAC, error mapping."""

import uuid
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api import deps
from app.core.config import Settings
from app.core.roles import RoleCode
from app.core.security import (
    InvalidTokenError,
    TokenConfigError,
    create_access_token,
    decode_access_token,
    generate_refresh_token,
)
from app.main import app
from app.schemas.auth import LoginRequest
from app.services import chat_service
from app.services.auth_service import ClientInfo

SECRET = "unit-test-secret-" + "x" * 32


@pytest.fixture
def cfg() -> Settings:
    return Settings(_env_file=None, jwt_secret=SecretStr(SECRET))


def _token(cfg: Settings, **overrides) -> str:
    token, _ = create_access_token(
        user_id=overrides.pop("user_id", uuid.uuid4()),
        session_id=overrides.pop("session_id", uuid.uuid4()),
        role=overrides.pop("role", "STUDENT"),
        token_version=overrides.pop("token_version", 0),
        now=overrides.pop("now", None),
        cfg=cfg,
    )
    return token


# --- security ---------------------------------------------------------------------


def test_access_token_roundtrip(cfg: Settings) -> None:
    user_id, session_id = uuid.uuid4(), uuid.uuid4()
    token, ttl = create_access_token(
        user_id=user_id, session_id=session_id, role="ADMIN", token_version=3, cfg=cfg
    )
    assert ttl == 15 * 60
    claims = decode_access_token(token, cfg=cfg)
    assert (claims.user_id, claims.session_id, claims.role, claims.token_version) == (
        user_id,
        session_id,
        "ADMIN",
        3,
    )
    header = jwt.get_unverified_header(token)
    assert header["alg"] == "HS256"


def test_expired_token_rejected(cfg: Settings) -> None:
    token = _token(cfg, now=datetime.now(UTC) - timedelta(minutes=16))
    with pytest.raises(InvalidTokenError):
        decode_access_token(token, cfg=cfg)


@pytest.mark.parametrize("field", ["jwt_issuer", "jwt_audience"])
def test_foreign_issuer_or_audience_rejected(cfg: Settings, field: str) -> None:
    other = cfg.model_copy(update={field: "someone-else"})
    with pytest.raises(InvalidTokenError):
        decode_access_token(_token(other), cfg=cfg)


def test_wrong_secret_and_tampering_rejected(cfg: Settings) -> None:
    other = cfg.model_copy(update={"jwt_secret": SecretStr("another-secret-" + "y" * 32)})
    with pytest.raises(InvalidTokenError):
        decode_access_token(_token(other), cfg=cfg)
    token = _token(cfg)
    header, payload, signature = token.split(".")
    with pytest.raises(InvalidTokenError):
        decode_access_token(f"{header}.{payload}x.{signature}", cfg=cfg)


def test_alg_none_and_wrong_typ_rejected(cfg: Settings) -> None:
    claims = jwt.decode(_token(cfg), options={"verify_signature": False})
    unsigned = jwt.encode(claims, key=None, algorithm="none")
    with pytest.raises(InvalidTokenError):
        decode_access_token(unsigned, cfg=cfg)
    refresh_like = jwt.encode({**claims, "typ": "refresh"}, SECRET, algorithm="HS256")
    with pytest.raises(InvalidTokenError):
        decode_access_token(refresh_like, cfg=cfg)


@pytest.mark.parametrize("secret", [None, "too-short"])
def test_missing_or_short_secret_is_a_config_error(secret: str | None) -> None:
    weak = Settings(_env_file=None, jwt_secret=SecretStr(secret) if secret else None)
    with pytest.raises(TokenConfigError):
        create_access_token(
            user_id=uuid.uuid4(), session_id=uuid.uuid4(), role="ADMIN", token_version=0, cfg=weak
        )


def test_refresh_tokens_are_random_and_long() -> None:
    tokens = {generate_refresh_token() for _ in range(50)}
    assert len(tokens) == 50
    assert all(len(t) >= 43 for t in tokens)


def test_client_info_sanitises_inputs() -> None:
    info = ClientInfo.from_raw("UA" * 400, "testclient")
    assert info.ip_address is None and len(info.user_agent) == 512
    assert ClientInfo.from_raw(None, "::1").ip_address == "::1"


def test_login_request_accepts_camel_case_remember_me() -> None:
    body = LoginRequest.model_validate({"email": "a@b.vn", "password": "x", "rememberMe": False})
    assert body.remember_me is False


def test_blank_refresh_cookie_secure_in_env_file_means_default(tmp_path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("REFRESH_COOKIE_SECURE=        # comment\n", encoding="utf-8")
    assert Settings(_env_file=str(env_file)).refresh_cookie_secure is None


def test_demo_login_needs_development_and_flag() -> None:
    assert Settings(_env_file=None, app_env="development").demo_login_active is False
    assert (
        Settings(_env_file=None, app_env="development", demo_login_enabled=True).demo_login_active
        is True
    )
    assert (
        Settings(_env_file=None, app_env="production", demo_login_enabled=True).demo_login_active
        is False
    )


def test_cookie_secure_defaults() -> None:
    assert Settings(_env_file=None, app_env="development").effective_refresh_cookie_secure is False
    assert Settings(_env_file=None, app_env="production").effective_refresh_cookie_secure is True
    forced = Settings(_env_file=None, app_env="production", refresh_cookie_secure=False)
    assert forced.effective_refresh_cookie_secure is False


# --- HTTP layer without a database -------------------------------------------------


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def _fake_user(role: RoleCode) -> SimpleNamespace:
    return SimpleNamespace(
        id=uuid.uuid4(),
        email="u@dev.epu.local",
        full_name="U",
        role=SimpleNamespace(code=role.value),
        status="active",
        code=None,
        department=None,
    )


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("get", "/api/v1/auth/me"),
        ("get", "/api/v1/handovers"),
        ("post", "/api/v1/handovers"),
        ("get", "/api/v1/metrics"),
        ("get", "/api/v1/conversations"),
        ("post", "/api/v1/auth/logout-all"),
    ],
)
def test_protected_endpoints_require_a_token(client: TestClient, method: str, path: str) -> None:
    body = {"json": {"conversation_id": "c", "reason": "r"}} if method == "post" else {}
    response = getattr(client, method)(path, **body)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["detail"]["code"] == "not_authenticated"


def test_garbage_token_rejected_even_on_optional_auth(client: TestClient, monkeypatch) -> None:
    from app.core.config import settings

    # Hermetic: CI has no .env, and without JWT_SECRET the API answers 503 instead.
    monkeypatch.setattr(settings, "jwt_secret", SecretStr(SECRET))
    response = client.post(
        "/api/v1/chat", json={"message": "xin chào"}, headers={"Authorization": "Bearer abc"}
    )
    assert response.status_code == 401


def test_bearer_token_without_jwt_secret_reports_auth_unavailable(
    client: TestClient, monkeypatch
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", None)
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer abc"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_unavailable"


def test_chat_stays_open_to_guests(client: TestClient) -> None:
    # No database: the deterministic scaffold, so no model is called wherever the test runs.
    async def no_factory():
        return None

    app.dependency_overrides[deps.get_session_factory] = no_factory
    assert client.post("/api/v1/chat", json={"message": "xin chào"}).status_code == 200


@pytest.mark.parametrize(
    ("role", "path", "expected"),
    [
        (RoleCode.STUDENT, "/api/v1/handovers", 403),
        (RoleCode.ACADEMIC_STAFF, "/api/v1/handovers", 200),
        (RoleCode.ADMIN, "/api/v1/handovers", 200),
        (RoleCode.STUDENT, "/api/v1/metrics", 403),
        (RoleCode.ACADEMIC_STAFF, "/api/v1/metrics", 403),
        (RoleCode.ADMIN, "/api/v1/metrics", 200),
        (RoleCode.STUDENT, "/api/v1/conversations", 200),
    ],
)
def test_rbac_matrix(
    client: TestClient, monkeypatch, role: RoleCode, path: str, expected: int
) -> None:
    # Only the access rule is under test: no database behind the conversation list.
    async def no_session():
        yield None

    async def no_conversations(db, user_id, *, limit=30, cursor=None):
        return [], None

    monkeypatch.setattr(chat_service, "list_conversations", no_conversations)
    app.dependency_overrides[deps.get_auth_db] = no_session
    app.dependency_overrides[deps.get_current_user] = lambda: _fake_user(role)
    response = client.get(path)
    assert response.status_code == expected
    if expected == 403:
        assert response.json()["detail"]["code"] == "forbidden"


def test_auth_endpoints_report_503_without_database(client: TestClient) -> None:
    async def no_factory():
        return None

    app.dependency_overrides[deps.get_session_factory] = no_factory
    response = client.post("/api/v1/auth/login", json={"email": "a@b.vn", "password": "x"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_unavailable"


def test_login_without_jwt_secret_fails_before_touching_the_database(
    client: TestClient, monkeypatch
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", None)
    # A None session would crash authenticate(); a 503 proves it was never reached.
    app.dependency_overrides[deps.get_auth_db] = lambda: None
    response = client.post("/api/v1/auth/login", json={"email": "a@b.vn", "password": "x"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_unavailable"


@pytest.mark.parametrize(
    "path", ["/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout"]
)
def test_foreign_origin_rejected_on_cookie_endpoints(client: TestClient, path: str) -> None:
    async def fake_db():
        yield None

    app.dependency_overrides[deps.get_auth_db] = fake_db
    response = client.post(
        path,
        json={"email": "a@b.vn", "password": "x"},
        headers={"Origin": "https://evil.example"},
    )
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "bad_origin"


@pytest.mark.parametrize(
    ("app_env", "enabled"), [("development", False), ("production", True), ("staging", True)]
)
def test_demo_endpoints_hidden_unless_active(
    client: TestClient, monkeypatch, app_env: str, enabled: bool
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "app_env", app_env)
    monkeypatch.setattr(settings, "demo_login_enabled", enabled)

    async def no_factory():
        return None

    # Even without a database the answer must be 404 (not 503): the feature looks absent.
    app.dependency_overrides[deps.get_session_factory] = no_factory
    assert client.get("/api/v1/auth/demo-accounts").status_code == 404
    assert client.post("/api/v1/auth/demo-login", json={"role": "ADMIN"}).status_code == 404


def test_demo_accounts_listed_when_active(client: TestClient, monkeypatch) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "demo_login_enabled", True)
    monkeypatch.setattr(settings, "dev_staff_email", "cb@dev.epu.local")
    response = client.get("/api/v1/auth/demo-accounts")
    assert response.status_code == 200
    assert response.json() == [
        {"role": "ADMIN", "email": settings.dev_admin_email},
        {"role": "ACADEMIC_STAFF", "email": "cb@dev.epu.local"},
        {"role": "STUDENT_AFFAIRS", "email": settings.dev_student_affairs_email},
        {"role": "IT_SUPPORT", "email": settings.dev_it_support_email},
        {"role": "STUDENT", "email": settings.dev_student_email},
    ]

    # Hermetic: without a database the DB dependency would answer 503 before body validation.
    async def fake_db():
        yield None

    app.dependency_overrides[deps.get_auth_db] = fake_db
    invalid = client.post("/api/v1/auth/demo-login", json={"role": "SUPERUSER"})
    assert invalid.status_code == 422


def test_refresh_without_cookie_is_401(client: TestClient) -> None:
    async def fake_db():
        yield None

    app.dependency_overrides[deps.get_auth_db] = fake_db
    response = client.post("/api/v1/auth/refresh")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "invalid_refresh_token"


def test_logout_without_cookie_is_idempotent(client: TestClient) -> None:
    async def fake_db():
        yield None

    app.dependency_overrides[deps.get_auth_db] = fake_db
    response = client.post("/api/v1/auth/logout")
    assert response.status_code == 204
    assert "epu_refresh_token=" in response.headers["set-cookie"]
