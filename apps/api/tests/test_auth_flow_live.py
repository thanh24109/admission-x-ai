"""End-to-end auth flow over HTTP against a real PostgreSQL (throwaway schema per test).

Needs AUTH_TEST_DATABASE_URL (see conftest.py). Uses the real app, Alembic migrations and
the ORM dev seed; only the session factory is pointed at the throwaway schema.
"""

import pytest
from alembic import command
from conftest import requires_test_db
from pydantic import SecretStr

from app.api import deps
from app.core.config import settings
from app.core.roles import RoleCode
from app.db.models import hash_refresh_token
from app.main import app

pytestmark = [pytest.mark.anyio, requires_test_db]

PASSWORDS = {
    RoleCode.ADMIN: "admin-pass-123",
    RoleCode.ACADEMIC_STAFF: "staff-pass-123",
    RoleCode.STUDENT: "student-pass-123",
}
EMAILS = {
    RoleCode.ADMIN: "admin@test.epu.local",
    RoleCode.ACADEMIC_STAFF: "staff@test.epu.local",
    RoleCode.STUDENT: "student@test.epu.local",
}
COOKIE = settings.refresh_cookie_name


@pytest.fixture
async def api(pg_schema, monkeypatch):
    import httpx
    from scripts.seed_dev_accounts import DevAccount, seed_accounts
    from sqlalchemy.ext.asyncio import async_sessionmaker

    monkeypatch.setattr(settings, "jwt_secret", SecretStr("flow-test-secret-" + "z" * 32))
    monkeypatch.setattr(settings, "refresh_cookie_secure", False)

    await pg_schema.alembic(command.upgrade, "head")
    # Guard against writing to a real schema: the tables must live in the throwaway one.
    assert await pg_schema.conn.fetchval("select to_regclass($1)", f"{pg_schema.name}.users")
    factory = async_sessionmaker(pg_schema.engine, expire_on_commit=False)
    accounts = [
        DevAccount(EMAILS[role], SecretStr(PASSWORDS[role]), role.value, role) for role in RoleCode
    ]
    async with factory() as session, session.begin():
        await seed_accounts(session, accounts)

    async def test_factory():
        return factory

    app.dependency_overrides[deps.get_session_factory] = test_factory
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client, pg_schema
    app.dependency_overrides.clear()


async def _login(client, role: RoleCode, *, remember_me: bool = True, password: str | None = None):
    client.cookies.clear()
    return await client.post(
        "/api/v1/auth/login",
        json={
            "email": EMAILS[role].upper(),  # email matching is case-insensitive
            "password": password or PASSWORDS[role],
            "rememberMe": remember_me,
        },
    )


async def _refresh(client, refresh_token: str):
    client.cookies.clear()
    return await client.post(
        "/api/v1/auth/refresh", headers={"Cookie": f"{COOKIE}={refresh_token}"}
    )


def _bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


async def test_login_me_refresh_logout_happy_path(api) -> None:
    client, db = api
    login = await _login(client, RoleCode.STUDENT)
    assert login.status_code == 200, login.text
    body = login.json()
    assert body["token_type"] == "bearer" and body["expires_in"] == 900
    assert body["user"]["role"] == "STUDENT" and body["user"]["email"] == EMAILS[RoleCode.STUDENT]

    set_cookie = login.headers["set-cookie"].lower()
    assert "httponly" in set_cookie and "path=/api/v1/auth" in set_cookie
    assert "samesite=lax" in set_cookie and "max-age=" in set_cookie
    refresh_1 = login.cookies[COOKIE]
    stored = await db.conn.fetchval(
        "select refresh_token_hash from auth_sessions where revoked_at is null"
    )
    assert stored == hash_refresh_token(refresh_1)  # only the hash is stored

    me = await client.get("/api/v1/auth/me", headers=_bearer(body["access_token"]))
    assert me.status_code == 200 and me.json()["role"] == "STUDENT"

    rotated = await _refresh(client, refresh_1)
    assert rotated.status_code == 200, rotated.text
    refresh_2 = rotated.cookies[COOKIE]
    assert refresh_2 != refresh_1
    new_access = rotated.json()["access_token"]
    # Pre-rotation access token stays valid while the login is alive.
    assert (
        await client.get("/api/v1/auth/me", headers=_bearer(body["access_token"]))
    ).status_code == 200

    family = await db.conn.fetch(
        "select revoked_reason, replaced_by_id, family_id, expires_at from auth_sessions "
        "order by created_at"
    )
    assert len(family) == 2 and family[0]["revoked_reason"] == "rotated"
    assert family[0]["family_id"] == family[1]["family_id"]
    assert family[0]["expires_at"] == family[1]["expires_at"]  # absolute 7-day cap kept

    client.cookies.clear()
    logout = await client.post("/api/v1/auth/logout", headers={"Cookie": f"{COOKIE}={refresh_2}"})
    assert logout.status_code == 204
    assert 'epu_refresh_token=""' in logout.headers["set-cookie"] or "max-age=0" in (
        logout.headers["set-cookie"].lower()
    )
    for token in (body["access_token"], new_access):
        assert (await client.get("/api/v1/auth/me", headers=_bearer(token))).status_code == 401
    assert (await _refresh(client, refresh_2)).status_code == 401


async def test_login_failures_are_generic_and_lock_the_account(api) -> None:
    client, db = api
    unknown = await client.post(
        "/api/v1/auth/login", json={"email": "nobody@test.epu.local", "password": "whatever-123"}
    )
    wrong = await _login(client, RoleCode.STUDENT, password="wrong-password")
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()
    assert "set-cookie" not in wrong.headers

    for _ in range(settings.login_max_failed_attempts - 1):
        assert (
            await _login(client, RoleCode.STUDENT, password="wrong-password")
        ).status_code == 401
    locked = await _login(client, RoleCode.STUDENT)  # correct password, but locked now
    assert locked.status_code == 423
    assert int(locked.headers["retry-after"]) > 0

    await db.conn.execute("update users set locked_until = now() - interval '1 second'")
    assert (await _login(client, RoleCode.STUDENT)).status_code == 200


async def test_refresh_reuse_revokes_the_whole_login(api) -> None:
    client, db = api
    refresh_1 = (await _login(client, RoleCode.STUDENT)).cookies[COOKIE]
    rotated = await _refresh(client, refresh_1)
    refresh_2 = rotated.cookies[COOKIE]

    # Replayed right away: treated as a concurrent refresh, nothing revoked.
    race = await _refresh(client, refresh_1)
    assert race.status_code == 409 and race.json()["detail"]["code"] == "refresh_race"
    assert "set-cookie" not in race.headers

    # Replayed after the grace window: theft assumed, whole family revoked.
    await db.conn.execute(
        "update auth_sessions set revoked_at = revoked_at - interval '1 minute' "
        "where refresh_token_hash = $1",
        hash_refresh_token(refresh_1),
    )
    reuse = await _refresh(client, refresh_1)
    assert reuse.status_code == 401 and reuse.json()["detail"]["code"] == "refresh_token_reuse"
    assert (await _refresh(client, refresh_2)).status_code == 401
    assert (
        await client.get("/api/v1/auth/me", headers=_bearer(rotated.json()["access_token"]))
    ).status_code == 401
    reasons = {
        r["revoked_reason"] for r in await db.conn.fetch("select revoked_reason from auth_sessions")
    }
    assert reasons == {"rotated", "reuse_detected"}


async def test_unknown_or_expired_refresh_token(api) -> None:
    client, db = api
    assert (await _refresh(client, "not-a-real-token")).status_code == 401
    refresh_1 = (await _login(client, RoleCode.STUDENT)).cookies[COOKIE]
    await db.conn.execute(
        "update auth_sessions set created_at = now() - interval '8 days', "
        "expires_at = now() - interval '1 day'"
    )
    assert (await _refresh(client, refresh_1)).status_code == 401


async def test_logout_all_invalidates_every_session_and_access_token(api) -> None:
    client, db = api
    first = await _login(client, RoleCode.ADMIN)
    second = await _login(client, RoleCode.ADMIN)
    access_1 = first.json()["access_token"]

    response = await client.post("/api/v1/auth/logout-all", headers=_bearer(access_1))
    assert response.status_code == 204
    for login in (first, second):
        assert (
            await client.get("/api/v1/auth/me", headers=_bearer(login.json()["access_token"]))
        ).status_code == 401
        assert (await _refresh(client, login.cookies[COOKIE])).status_code == 401
    assert (
        await db.conn.fetchval(
            "select token_version from users where email = $1", EMAILS[RoleCode.ADMIN]
        )
        == 1
    )


async def test_remember_me_false_sets_a_session_cookie(api) -> None:
    client, _ = api
    login = await _login(client, RoleCode.STUDENT, remember_me=False)
    assert "max-age" not in login.headers["set-cookie"].lower()
    rotated = await _refresh(client, login.cookies[COOKIE])
    assert "max-age" not in rotated.headers["set-cookie"].lower()


async def test_disabled_account_cannot_login_or_refresh(api) -> None:
    client, db = api
    refresh_1 = (await _login(client, RoleCode.ACADEMIC_STAFF)).cookies[COOKIE]
    await db.conn.execute(
        "update users set status = 'suspended' where email = $1", EMAILS[RoleCode.ACADEMIC_STAFF]
    )
    login = await _login(client, RoleCode.ACADEMIC_STAFF)
    assert login.status_code == 403 and login.json()["detail"]["code"] == "account_disabled"
    assert (await _refresh(client, refresh_1)).status_code == 401


@pytest.fixture
def demo_enabled(monkeypatch):
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "demo_login_enabled", True)
    monkeypatch.setattr(settings, "dev_admin_email", EMAILS[RoleCode.ADMIN])
    monkeypatch.setattr(settings, "dev_staff_email", EMAILS[RoleCode.ACADEMIC_STAFF])
    monkeypatch.setattr(settings, "dev_student_email", EMAILS[RoleCode.STUDENT])


@pytest.mark.parametrize("role", list(RoleCode))
async def test_demo_login_issues_real_tokens(api, demo_enabled, role: RoleCode) -> None:
    client, _ = api
    client.cookies.clear()
    response = await client.post(
        "/api/v1/auth/demo-login", json={"role": role.value, "rememberMe": True}
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["user"]["role"] == role.value
    assert body["user"]["email"] == EMAILS[role]
    me = await client.get("/api/v1/auth/me", headers=_bearer(body["access_token"]))
    assert me.status_code == 200
    # The demo session is a normal one: it can be refreshed and logged out.
    assert (await _refresh(client, response.cookies[COOKIE])).status_code == 200


async def test_demo_login_refuses_account_with_other_role(api, demo_enabled, monkeypatch) -> None:
    client, _ = api
    # Misconfiguration: the "student" demo email points at the admin account.
    monkeypatch.setattr(settings, "dev_student_email", EMAILS[RoleCode.ADMIN])
    response = await client.post("/api/v1/auth/demo-login", json={"role": "STUDENT"})
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "demo_account_unavailable"


async def test_demo_login_disabled_without_flag(api, monkeypatch) -> None:
    client, _ = api
    monkeypatch.setattr(settings, "demo_login_enabled", False)  # local .env may enable it
    assert (await client.post("/api/v1/auth/demo-login", json={"role": "ADMIN"})).status_code == 404


@pytest.mark.parametrize(
    ("role", "method", "path", "expected"),
    [
        (RoleCode.STUDENT, "get", "/api/v1/handovers", 403),
        (RoleCode.ACADEMIC_STAFF, "get", "/api/v1/handovers", 200),
        (RoleCode.ADMIN, "get", "/api/v1/handovers", 200),
        (RoleCode.STUDENT, "get", "/api/v1/metrics", 403),
        (RoleCode.ACADEMIC_STAFF, "get", "/api/v1/metrics", 403),
        (RoleCode.ADMIN, "get", "/api/v1/metrics", 200),
        (RoleCode.STUDENT, "get", "/api/v1/conversations", 200),
        (RoleCode.STUDENT, "post", "/api/v1/handovers", 200),
        (RoleCode.STUDENT, "post", "/api/v1/chat", 200),
    ],
)
async def test_rbac_with_real_tokens(api, role, method, path, expected) -> None:
    client, _ = api
    access = (await _login(client, role)).json()["access_token"]
    kwargs = {"headers": _bearer(access)}
    if method == "post":
        kwargs["json"] = (
            {"message": "Điều kiện tốt nghiệp?"}
            if path.endswith("/chat")
            else {"conversation_id": "c-1", "reason": "need staff"}
        )
    response = await getattr(client, method)(path, **kwargs)
    assert response.status_code == expected, response.text
