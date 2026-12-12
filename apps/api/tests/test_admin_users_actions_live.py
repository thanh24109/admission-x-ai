"""Role change, lock/unlock, password reset/change, activity log and roles (real PostgreSQL).

Needs AUTH_TEST_DATABASE_URL (see conftest.py).
"""

import json
import uuid

import pytest
from conftest import EMAILS, PASSWORDS, requires_test_db
from test_admin_users_crud_live import NEW_USER, _create
from test_admin_users_live import BASE, _token
from test_auth_flow_live import _bearer, _login

from app.core.config import settings
from app.core.roles import SYSTEM_ROLES, RoleCode

pytestmark = [pytest.mark.anyio, requires_test_db]

ME = "/api/v1/auth/me"


async def _user_id(db, role: RoleCode) -> str:
    return str(await db.conn.fetchval("select id from users where email = $1", EMAILS[role]))


async def _sign_in(client, email: str, password: str):
    client.cookies.clear()
    return await client.post("/api/v1/auth/login", json={"email": email, "password": password})


async def test_change_role_signs_the_user_out_and_is_logged(api) -> None:
    client, db = api
    admin = await _token(client)
    student = await _token(client, RoleCode.STUDENT)
    student_id = await _user_id(db, RoleCode.STUDENT)
    url = f"{BASE}/{student_id}/role"

    response = await client.patch(url, json={"role": "ACADEMIC_STAFF"}, headers=admin)
    assert response.status_code == 200, response.text
    assert response.json()["role"] == "ACADEMIC_STAFF"
    assert response.json()["role_name"] == "Cán bộ học vụ"
    # The old token carried STUDENT: it is rejected; a new login gets the new role.
    assert (await client.get(ME, headers=student)).status_code == 401
    relogin = await _login(client, RoleCode.STUDENT)
    assert relogin.json()["user"]["role"] == "ACADEMIC_STAFF"

    admin = await _token(client)
    unchanged = await client.patch(url, json={"role": "ACADEMIC_STAFF"}, headers=admin)
    assert unchanged.status_code == 200
    logs = await db.conn.fetch(
        "select details from user_activity_logs where user_id = $1 and action = 'role_changed'",
        uuid.UUID(student_id),
    )
    assert [json.loads(log["details"]) for log in logs] == [
        {"from": "STUDENT", "to": "ACADEMIC_STAFF"}
    ]

    assert (await client.patch(url, json={"role": "officer"}, headers=admin)).status_code == 422
    own = await client.patch(
        f"{BASE}/{await _user_id(db, RoleCode.ADMIN)}/role",
        json={"role": "STUDENT"},
        headers=admin,
    )
    assert own.status_code == 409 and own.json()["detail"]["code"] == "cannot_modify_self"


async def test_lock_blocks_login_and_unlock_restores_it(api) -> None:
    client, db = api
    login = await _login(client, RoleCode.STUDENT)
    student = _bearer(login.json()["access_token"])
    refresh_cookie = login.cookies[settings.refresh_cookie_name]
    admin = await _token(client)
    student_id = await _user_id(db, RoleCode.STUDENT)

    locked = await client.post(
        f"{BASE}/{student_id}/lock", json={"reason": "  Vi phạm quy chế  "}, headers=admin
    )
    assert locked.status_code == 200, locked.text
    assert locked.json()["status"] == "locked"

    assert (await client.get(ME, headers=student)).status_code == 401
    client.cookies.clear()
    refreshed = await client.post(
        "/api/v1/auth/refresh",
        headers={"Cookie": f"{settings.refresh_cookie_name}={refresh_cookie}"},
    )
    assert refreshed.status_code == 401
    refused = await _login(client, RoleCode.STUDENT)
    assert refused.status_code == 403
    assert refused.json()["detail"]["code"] == "account_disabled"

    admin = await _token(client)
    again = await client.post(f"{BASE}/{student_id}/lock", headers=admin)  # no body is fine
    assert again.status_code == 409 and again.json()["detail"]["code"] == "already_locked"
    stats = (await client.get(f"{BASE}/stats", headers=admin)).json()
    assert stats["locked"] == 1 and stats["locked_in_period"] == 1

    unlocked = await client.post(f"{BASE}/{student_id}/unlock", headers=admin)
    assert unlocked.status_code == 200 and unlocked.json()["status"] == "active"
    assert (await _login(client, RoleCode.STUDENT)).status_code == 200
    admin = await _token(client)
    not_locked = await client.post(f"{BASE}/{student_id}/unlock", headers=admin)
    assert not_locked.status_code == 409 and not_locked.json()["detail"]["code"] == "not_locked"

    activities = (await client.get(f"{BASE}/{student_id}/activities", headers=admin)).json()
    actions = [entry["action"] for entry in activities]
    assert actions[:3] == ["login", "user_unlocked", "user_locked"]  # newest first
    locked_entry = activities[2]
    assert locked_entry["details"]["reason"] == "Vi phạm quy chế"
    assert locked_entry["actor_name"]  # the administrator

    own = await client.post(f"{BASE}/{await _user_id(db, RoleCode.ADMIN)}/lock", headers=admin)
    assert own.status_code == 409 and own.json()["detail"]["code"] == "cannot_modify_self"


async def test_temporary_password_must_be_changed_then_reset_works(api) -> None:
    client, db = api
    admin = await _token(client)
    created = (await _create(client, admin)).json()
    user_id = created["user"]["id"]
    email = NEW_USER["email"]

    first = await _sign_in(client, email, "123456789")
    assert first.json()["user"]["must_change_password"] is True
    first_headers = _bearer(first.json()["access_token"])
    second = await _sign_in(client, email, "123456789")  # another device
    second_headers = _bearer(second.json()["access_token"])

    change = "/api/v1/auth/change-password"
    wrong = await client.post(
        change,
        json={"current_password": "nope-nope", "new_password": "a-new-pass-1"},
        headers=second_headers,
    )
    assert wrong.status_code == 400
    assert wrong.json()["detail"]["code"] == "invalid_current_password"
    same = await client.post(
        change,
        json={"current_password": "123456789", "new_password": "123456789"},
        headers=second_headers,
    )
    assert same.status_code == 422
    short = await client.post(
        change,
        json={"current_password": "123456789", "new_password": "short"},
        headers=second_headers,
    )
    assert short.status_code == 422

    ok = await client.post(
        change,
        json={"current_password": "123456789", "new_password": "a-new-pass-1"},
        headers=second_headers,
    )
    assert ok.status_code == 204, ok.text
    me = await client.get(ME, headers=second_headers)
    assert me.status_code == 200 and me.json()["must_change_password"] is False
    assert (await client.get(ME, headers=first_headers)).status_code == 401  # other login
    assert (await _sign_in(client, email, "123456789")).status_code == 401
    assert (await _sign_in(client, email, "a-new-pass-1")).status_code == 200

    # The administrator resets it: back to the temporary password, user signed out.
    user_headers = _bearer((await _sign_in(client, email, "a-new-pass-1")).json()["access_token"])
    admin = await _token(client)
    reset = await client.post(f"{BASE}/{user_id}/reset-password", headers=admin)
    assert reset.status_code == 200, reset.text
    assert reset.json()["temporary_password"] == "123456789"
    assert reset.json()["user"]["must_change_password"] is True
    assert (await client.get(ME, headers=user_headers)).status_code == 401
    assert (await _sign_in(client, email, "123456789")).status_code == 200

    admin = await _token(client)
    actions = [
        entry["action"]
        for entry in (await client.get(f"{BASE}/{user_id}/activities", headers=admin)).json()
    ]
    assert "password_changed" in actions and "password_reset" in actions
    assert actions[-1] == "user_created"
    own = await client.post(
        f"{BASE}/{await _user_id(db, RoleCode.ADMIN)}/reset-password", headers=admin
    )
    assert own.status_code == 409


async def test_activities_survive_deletion_and_unknown_user_is_404(api) -> None:
    client, _ = api
    admin = await _token(client)
    user_id = (await _create(client, admin)).json()["user"]["id"]
    assert (await client.delete(f"{BASE}/{user_id}", headers=admin)).status_code == 204
    history = await client.get(f"{BASE}/{user_id}/activities", headers=admin, params={"limit": 1})
    assert history.status_code == 200
    assert [entry["action"] for entry in history.json()] == ["user_deleted"]
    missing = await client.get(f"{BASE}/{uuid.uuid4()}/activities", headers=admin)
    assert missing.status_code == 404


async def test_roles_list_counts_and_permissions(api) -> None:
    client, _ = api
    admin = await _token(client)
    created = (await _create(client, admin)).json()["user"]
    await client.delete(f"{BASE}/{created['id']}", headers=admin)  # deleted users not counted

    response = await client.get("/api/v1/admin/roles", headers=admin)
    assert response.status_code == 200
    roles = {role["code"]: role for role in response.json()}
    assert set(roles) == {role.code.value for role in SYSTEM_ROLES}
    assert all(role["is_system"] for role in roles.values())
    # conftest seeds one STUDENT, ACADEMIC_STAFF and ADMIN account.
    assert all(roles[code]["user_count"] == 1 for code in ("STUDENT", "ACADEMIC_STAFF", "ADMIN"))
    codes = {code: {p["code"] for p in role["permissions"]} for code, role in roles.items()}
    assert "users:manage" in codes["ADMIN"] and "users:manage" not in codes["ACADEMIC_STAFF"]
    # Only students send tickets; staff work them.
    assert codes["STUDENT"] - {"tickets:create"} < codes["ACADEMIC_STAFF"] < codes["ADMIN"]
    assert "tickets:handle" in codes["IT_SUPPORT"] and "handovers:read" not in codes["IT_SUPPORT"]

    student = await _token(client, RoleCode.STUDENT)
    assert (await client.get("/api/v1/admin/roles", headers=student)).status_code == 403


async def test_logins_are_recorded(api) -> None:
    client, db = api
    await _login(client, RoleCode.STUDENT, password=PASSWORDS[RoleCode.STUDENT])
    rows = await db.conn.fetch(
        "select details from user_activity_logs where action = 'login' and user_id = $1",
        uuid.UUID(await _user_id(db, RoleCode.STUDENT)),
    )
    assert [json.loads(row["details"]) for row in rows] == [{"method": "password"}]
