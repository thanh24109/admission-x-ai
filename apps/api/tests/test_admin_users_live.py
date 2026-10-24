"""/api/v1/admin/users over HTTP against a real PostgreSQL (throwaway schema per test).

Needs AUTH_TEST_DATABASE_URL (see conftest.py). Reuses the `api` fixture of
conftest.py: migrated schema, three seeded accounts (admin, staff, student).
"""

import pytest
from conftest import EMAILS, requires_test_db
from test_auth_flow_live import _bearer, _login

from app.core.roles import RoleCode

pytestmark = [pytest.mark.anyio, requires_test_db]

BASE = "/api/v1/admin/users"


async def _token(client, role: RoleCode = RoleCode.ADMIN) -> dict:
    response = await _login(client, role)
    assert response.status_code == 200, response.text
    return _bearer(response.json()["access_token"])


async def _insert_user(
    db, email, role, *, name, code=None, department=None, status="active", created_days_ago=0
):
    return await db.conn.fetchval(
        "insert into users (email, full_name, role_id, code, department, status, created_at) "
        "select $1, $2, id, $3, $4, $5, now() - make_interval(days => $6) "
        "from roles where code = $7 returning id",
        email,
        name,
        code,
        department,
        status,
        created_days_ago,
        role.value,
    )


async def _sample_users(db) -> None:
    await _insert_user(
        db,
        "an.nguyen@test.epu.local",
        RoleCode.STUDENT,
        name="Nguyễn Văn An",
        code="SV001",
        department="Khoa Điện",
        created_days_ago=100,
    )
    await _insert_user(
        db,
        "binh.tran@test.epu.local",
        RoleCode.STUDENT,
        name="Trần Thị Bình",
        code="SV002",
        department="Khoa Công nghệ thông tin",
        status="locked",
        created_days_ago=50,
    )
    await _insert_user(
        db,
        "cuong.le@test.epu.local",
        RoleCode.ACADEMIC_STAFF,
        name="Lê Văn Cường",
        code="CB001",
        department="Phòng Đào tạo",
        created_days_ago=5,
    )
    await _insert_user(
        db, "100%_match@test.epu.local", RoleCode.STUDENT, name="Ký tự đặc biệt", created_days_ago=1
    )


@pytest.mark.parametrize("role", [RoleCode.STUDENT, RoleCode.ACADEMIC_STAFF])
async def test_non_admins_are_forbidden(api, role) -> None:
    client, _ = api
    headers = await _token(client, role)
    for path in (BASE, f"{BASE}/stats", f"{BASE}/departments"):
        response = await client.get(path, headers=headers)
        assert response.status_code == 403, path
        assert response.json()["detail"]["code"] == "forbidden"


async def test_requires_authentication(api) -> None:
    client, _ = api
    client.cookies.clear()
    response = await client.get(BASE)
    assert response.status_code == 401


async def test_list_filters_sorting_and_pagination(api) -> None:
    client, db = api
    await _sample_users(db)
    headers = await _token(client)

    everyone = (await client.get(BASE, params={"page_size": 100}, headers=headers)).json()
    assert everyone["total"] == 7  # 3 seeded + 4 sample
    first = everyone["items"][0]
    assert {"id", "email", "full_name", "role", "role_name", "status", "created_at"} <= set(first)
    assert "password_hash" not in first and "token_version" not in first
    created = [item["created_at"] for item in everyone["items"]]
    assert created == sorted(created, reverse=True)  # default: newest first

    async def emails(**params) -> list[str]:
        response = await client.get(BASE, params={"page_size": 100, **params}, headers=headers)
        assert response.status_code == 200, response.text
        return [item["email"] for item in response.json()["items"]]

    assert await emails(q="nguyễn") == ["an.nguyen@test.epu.local"]
    assert await emails(q="SV002") == ["binh.tran@test.epu.local"]
    # LIKE wildcards in the search term are literal.
    assert await emails(q="100%_") == ["100%_match@test.epu.local"]
    assert await emails(q="%") == ["100%_match@test.epu.local"]
    assert set(await emails(role="ACADEMIC_STAFF")) == {
        "cuong.le@test.epu.local",
        EMAILS[RoleCode.ACADEMIC_STAFF],
    }
    assert await emails(status="locked") == ["binh.tran@test.epu.local"]
    assert await emails(department="Phòng Đào tạo") == ["cuong.le@test.epu.local"]
    recent = await emails(sort_by="created_at", sort_order="asc")
    assert recent[0] == "an.nguyen@test.epu.local"
    by_name = await emails(sort_by="full_name", sort_order="asc", role="STUDENT")
    assert by_name.index("binh.tran@test.epu.local") > by_name.index("an.nguyen@test.epu.local")

    page = (await client.get(BASE, params={"page": 2, "page_size": 3}, headers=headers)).json()
    assert page["page"] == 2 and page["page_size"] == 3
    assert page["total"] == 7 and page["total_pages"] == 3 and len(page["items"]) == 3

    assert (await client.get(BASE, params={"page_size": 101}, headers=headers)).status_code == 422
    assert (await client.get(BASE, params={"role": "officer"}, headers=headers)).status_code == 422


async def test_created_range_filter(api) -> None:
    client, db = api
    await _sample_users(db)
    headers = await _token(client)
    from datetime import UTC, datetime, timedelta

    since = (datetime.now(UTC) - timedelta(days=30)).isoformat()
    response = await client.get(
        BASE, params={"created_from": since, "page_size": 100}, headers=headers
    )
    emails = {item["email"] for item in response.json()["items"]}
    assert "cuong.le@test.epu.local" in emails
    assert "an.nguyen@test.epu.local" not in emails and "binh.tran@test.epu.local" not in emails

    until = (datetime.now(UTC) - timedelta(days=30)).isoformat()
    response = await client.get(
        BASE, params={"created_to": until, "page_size": 100}, headers=headers
    )
    assert {item["email"] for item in response.json()["items"]} == {
        "an.nguyen@test.epu.local",
        "binh.tran@test.epu.local",
    }


async def test_soft_deleted_users_are_hidden(api) -> None:
    client, db = api
    await _sample_users(db)
    await db.conn.execute("update users set deleted_at = now() where code = 'SV001'")
    headers = await _token(client)
    listing = (await client.get(BASE, params={"q": "SV001"}, headers=headers)).json()
    assert listing["total"] == 0
    stats = (await client.get(f"{BASE}/stats", headers=headers)).json()
    assert stats["total"]["count"] == 6


async def test_stats_and_departments(api) -> None:
    client, db = api
    await _sample_users(db)
    headers = await _token(client)

    stats = (await client.get(f"{BASE}/stats", headers=headers)).json()
    assert stats["period_days"] == 30
    # Seeded accounts and two samples were created within the period, two samples before it.
    assert stats["total"] == {"count": 7, "new_in_period": 5, "growth_percent": 250.0}
    assert stats["by_role"]["STUDENT"] == {"count": 4, "new_in_period": 2, "growth_percent": 100.0}
    assert stats["by_role"]["ACADEMIC_STAFF"]["count"] == 2
    # Nothing existed before the period: growth is undefined, not infinite.
    assert stats["by_role"]["ADMIN"] == {"count": 1, "new_in_period": 1, "growth_percent": None}
    assert (stats["active"], stats["suspended"], stats["locked"]) == (6, 0, 1)
    assert stats["locked_in_period"] == 0

    departments = (await client.get(f"{BASE}/departments", headers=headers)).json()
    assert departments == sorted(departments)
    assert {"Khoa Điện", "Khoa Công nghệ thông tin", "Phòng Đào tạo"} <= set(departments)
