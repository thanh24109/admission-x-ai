"""Create / read / update / delete of /api/v1/admin/users against a real PostgreSQL.

Needs AUTH_TEST_DATABASE_URL (see conftest.py). Covers the hand-over flow: the administrator
creates an account, the backend sets the temporary password, the user signs in with JWT.
"""

import json
import uuid

import pytest
from conftest import EMAILS, requires_test_db
from test_admin_users_live import BASE, _token
from test_auth_flow_live import _bearer

from app.core.roles import RoleCode

pytestmark = [pytest.mark.anyio, requires_test_db]

NEW_USER = {
    "email": "Moi.SinhVien@test.epu.local",
    "full_name": "Sinh Viên Mới",
    "role": "STUDENT",
    "code": "SV900",
    "phone": "0987 654 321",
    "department": "Khoa Điện",
    "class_name": "D17CNPM1",
    "academic_year": "2023 - 2027",
    "date_of_birth": "2005-03-14",
    "gender": "female",
}


async def _create(client, headers, **overrides):
    return await client.post(BASE, json={**NEW_USER, **overrides}, headers=headers)


async def _activities(db, user_id) -> list:
    return await db.conn.fetch(
        "select action, actor_id, details from user_activity_logs where user_id = $1 "
        "order by created_at",
        uuid.UUID(user_id),
    )


async def test_create_hands_over_a_temporary_password_usable_for_login(api) -> None:
    client, db = api
    headers = await _token(client)
    response = await _create(client, headers)
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["temporary_password"] == "123456789"
    user = body["user"]
    assert user["email"] == NEW_USER["email"]
    assert user["role"] == "STUDENT" and user["role_name"] == "Sinh viên"
    assert user["status"] == "active" and user["must_change_password"] is True
    assert user["date_of_birth"] == "2005-03-14" and user["gender"] == "female"
    assert user["last_login_at"] is None

    row = await db.conn.fetchrow(
        "select password_hash, created_by from users where id = $1", uuid.UUID(user["id"])
    )
    assert row["password_hash"].startswith("$argon2id$")  # never stored in clear
    admin_id = await db.conn.fetchval(
        "select id from users where email = $1", EMAILS[RoleCode.ADMIN]
    )
    assert row["created_by"] == admin_id
    [log] = await _activities(db, user["id"])
    assert log["action"] == "user_created" and log["actor_id"] == admin_id

    # The user signs in with the temporary password (email is case-insensitive).
    client.cookies.clear()
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": NEW_USER["email"].lower(), "password": "123456789"},
    )
    assert login.status_code == 200, login.text
    me = await client.get("/api/v1/auth/me", headers=_bearer(login.json()["access_token"]))
    assert me.status_code == 200 and me.json()["email"] == NEW_USER["email"]


async def test_create_conflicts_and_validation(api) -> None:
    client, _ = api
    headers = await _token(client)
    assert (await _create(client, headers)).status_code == 201

    same_email = await _create(client, headers, email=NEW_USER["email"].upper(), code="SV901")
    assert same_email.status_code == 409
    assert same_email.json()["detail"]["code"] == "email_taken"
    same_code = await _create(client, headers, email="other@test.epu.local")
    assert same_code.status_code == 409
    assert same_code.json()["detail"]["code"] == "code_taken"

    for bad in ({"role": "officer"}, {"email": "nope"}, {"password": "x" * 12}):
        payload = {"email": "x@test.epu.local", "code": "SV999", **bad}
        assert (await _create(client, headers, **payload)).status_code == 422

    # Optional fields may be omitted entirely.
    minimal = await client.post(
        BASE,
        json={"email": "staff2@test.epu.local", "full_name": "Cán bộ", "role": "ACADEMIC_STAFF"},
        headers=headers,
    )
    assert minimal.status_code == 201, minimal.text
    assert minimal.json()["user"]["code"] is None


async def test_get_and_update(api) -> None:
    client, db = api
    headers = await _token(client)
    user = (await _create(client, headers)).json()["user"]
    url = f"{BASE}/{user['id']}"

    fetched = await client.get(url, headers=headers)
    assert fetched.status_code == 200 and fetched.json()["id"] == user["id"]
    missing = await client.get(f"{BASE}/{uuid.uuid4()}", headers=headers)
    assert missing.status_code == 404
    assert missing.json()["detail"]["code"] == "user_not_found"
    assert (await client.get(f"{BASE}/not-a-uuid", headers=headers)).status_code == 422

    patch = await client.patch(
        url,
        json={"full_name": "Sinh Viên Đã Sửa", "department": "Khoa Cơ khí", "class_name": ""},
        headers=headers,
    )
    assert patch.status_code == 200, patch.text
    updated = patch.json()
    assert updated["full_name"] == "Sinh Viên Đã Sửa" and updated["department"] == "Khoa Cơ khí"
    assert updated["class_name"] is None  # blank clears the field
    assert updated["code"] == "SV900"  # fields not sent are left alone

    logs = await _activities(db, user["id"])
    assert [log["action"] for log in logs] == ["user_created", "user_updated"]
    changes = json.loads(logs[-1]["details"])["changes"]
    assert changes["full_name"] == {"from": "Sinh Viên Mới", "to": "Sinh Viên Đã Sửa"}
    assert changes["class_name"] == {"from": "D17CNPM1", "to": None}

    # Same values again: nothing changes, nothing is logged.
    again = await client.patch(url, json={"department": "Khoa Cơ khí"}, headers=headers)
    assert again.status_code == 200
    assert len(await _activities(db, user["id"])) == 2

    taken = await client.patch(url, json={"email": EMAILS[RoleCode.STUDENT]}, headers=headers)
    assert taken.status_code == 409 and taken.json()["detail"]["code"] == "email_taken"
    for bad in ({"role": "ADMIN"}, {"full_name": None}, {"status": "locked"}):
        assert (await client.patch(url, json=bad, headers=headers)).status_code == 422


async def test_delete_is_soft_and_signs_the_user_out(api) -> None:
    client, db = api
    admin_headers = await _token(client)
    user = (await _create(client, admin_headers)).json()["user"]

    client.cookies.clear()
    login = await client.post(
        "/api/v1/auth/login", json={"email": NEW_USER["email"], "password": "123456789"}
    )
    user_headers = _bearer(login.json()["access_token"])
    assert (await client.get("/api/v1/auth/me", headers=user_headers)).status_code == 200

    deleted = await client.delete(f"{BASE}/{user['id']}", headers=admin_headers)
    assert deleted.status_code == 204
    assert (await client.get(f"{BASE}/{user['id']}", headers=admin_headers)).status_code == 404
    assert (await client.delete(f"{BASE}/{user['id']}", headers=admin_headers)).status_code == 404

    # The row and its history stay; sessions are revoked and the access token stops working.
    row = await db.conn.fetchrow(
        "select deleted_at from users where id = $1", uuid.UUID(user["id"])
    )
    assert row["deleted_at"] is not None
    assert (
        await db.conn.fetchval(
            "select count(*) from auth_sessions where user_id = $1 and revoked_at is null",
            uuid.UUID(user["id"]),
        )
        == 0
    )
    assert (await client.get("/api/v1/auth/me", headers=user_headers)).status_code == 401
    client.cookies.clear()
    relogin = await client.post(
        "/api/v1/auth/login", json={"email": NEW_USER["email"], "password": "123456789"}
    )
    assert relogin.status_code == 401
    assert [log["action"] for log in await _activities(db, user["id"])][-1] == "user_deleted"


async def test_admin_cannot_delete_themselves(api) -> None:
    client, db = api
    headers = await _token(client)
    admin_id = await db.conn.fetchval(
        "select id from users where email = $1", EMAILS[RoleCode.ADMIN]
    )
    response = await client.delete(f"{BASE}/{admin_id}", headers=headers)
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "cannot_modify_self"
