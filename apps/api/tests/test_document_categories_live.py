"""/api/v1/document-categories against a real PostgreSQL (throwaway schema per test).

Needs AUTH_TEST_DATABASE_URL (see conftest.py). The migration seeds the seven default
categories; documents are inserted directly since there is no document API yet.
"""

import uuid

import asyncpg
import pytest
from conftest import requires_test_db
from test_admin_users_live import _token

from app.core.roles import RoleCode

pytestmark = [pytest.mark.anyio, requires_test_db]

BASE = "/api/v1/document-categories"


async def _category_id(db, slug: str) -> uuid.UUID:
    return await db.conn.fetchval("select id from document_categories where slug = $1", slug)


async def _add_documents(db, category_id: uuid.UUID, count: int) -> None:
    for i in range(count):
        await db.conn.execute(
            "insert into knowledge_documents (title, category_id) values ($1, $2)",
            f"Tài liệu {i}",
            category_id,
        )


async def test_any_signed_in_user_can_list_and_only_admins_can_write(api) -> None:
    client, _ = api
    client.cookies.clear()
    assert (await client.get(BASE)).status_code == 401

    student = await _token(client, RoleCode.STUDENT)
    listing = await client.get(BASE, headers=student)
    assert listing.status_code == 200
    assert len(listing.json()) == 7
    assert all(item["document_count"] == 0 for item in listing.json())

    for role in (RoleCode.STUDENT, RoleCode.ACADEMIC_STAFF):
        headers = await _token(client, role)
        created = await client.post(BASE, json={"name": "Thử quyền"}, headers=headers)
        assert created.status_code == 403
        some_id = listing.json()[0]["id"]
        assert (
            await client.patch(f"{BASE}/{some_id}", json={}, headers=headers)
        ).status_code == 403
        assert (await client.delete(f"{BASE}/{some_id}", headers=headers)).status_code == 403


async def test_create_generates_the_slug(api) -> None:
    client, _ = api
    admin = await _token(client)
    response = await client.post(
        BASE,
        json={"name": "  Đề án   Nghiên cứu khoa học ", "description": "NCKH sinh viên"},
        headers=admin,
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["name"] == "Đề án Nghiên cứu khoa học"
    assert body["slug"] == "de-an-nghien-cuu-khoa-hoc"
    assert body["document_count"] == 0
    uuid.UUID(body["id"])  # stable uuid identifier

    fetched = await client.get(f"{BASE}/{body['id']}", headers=admin)
    assert fetched.status_code == 200 and fetched.json()["slug"] == body["slug"]
    assert (await client.get(f"{BASE}/{uuid.uuid4()}", headers=admin)).status_code == 404

    # The client cannot choose the slug.
    forced = await client.post(BASE, json={"name": "Mới", "slug": "tu-chon"}, headers=admin)
    assert forced.status_code == 422
    unusable = await client.post(BASE, json={"name": "!!!"}, headers=admin)
    assert unusable.status_code == 422 and unusable.json()["detail"]["code"] == "invalid_name"


async def test_names_are_unique_case_insensitively(api) -> None:
    client, _ = api
    admin = await _token(client)
    duplicate = await client.post(BASE, json={"name": "TỐT NGHIỆP"}, headers=admin)
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"]["code"] == "name_taken"


async def test_rename_regenerates_the_slug_and_keeps_documents(api) -> None:
    client, db = api
    admin = await _token(client)
    category_id = await _category_id(db, "khac")
    await _add_documents(db, category_id, 2)

    renamed = await client.patch(
        f"{BASE}/{category_id}", json={"name": "Tài liệu khác"}, headers=admin
    )
    assert renamed.status_code == 200, renamed.text
    assert renamed.json()["slug"] == "tai-lieu-khac"
    assert renamed.json()["id"] == str(category_id)
    assert renamed.json()["document_count"] == 2  # linked by id, unaffected by the slug

    described = await client.patch(
        f"{BASE}/{category_id}", json={"description": "Mô tả mới"}, headers=admin
    )
    assert described.json()["slug"] == "tai-lieu-khac"
    assert described.json()["description"] == "Mô tả mới"

    taken = await client.patch(f"{BASE}/{category_id}", json={"name": "Tốt nghiệp"}, headers=admin)
    assert taken.status_code == 409
    for bad in ({"name": None}, {"name": "  "}, {"slug": "x"}):
        assert (
            await client.patch(f"{BASE}/{category_id}", json=bad, headers=admin)
        ).status_code == 422


async def test_delete_is_refused_while_documents_reference_the_category(api) -> None:
    client, db = api
    admin = await _token(client)
    source = await _category_id(db, "lich-hoc-thi")
    target = await _category_id(db, "khac")
    await _add_documents(db, source, 3)
    await _add_documents(db, target, 1)

    refused = await client.delete(f"{BASE}/{source}", headers=admin)
    assert refused.status_code == 409
    detail = refused.json()["detail"]
    assert detail["code"] == "category_in_use" and detail["document_count"] == 3
    assert await db.conn.fetchval("select count(*) from document_categories where id = $1", source)

    # The database refuses it too (ON DELETE RESTRICT), whatever the API does.
    with pytest.raises(asyncpg.ForeignKeyViolationError):
        await db.conn.execute("delete from document_categories where id = $1", source)

    for bad_target in (source, uuid.uuid4()):
        bad = await client.delete(
            f"{BASE}/{source}", params={"move_to": str(bad_target)}, headers=admin
        )
        assert bad.status_code == 422 and bad.json()["detail"]["code"] == "invalid_move_target"

    moved = await client.delete(f"{BASE}/{source}", params={"move_to": str(target)}, headers=admin)
    assert moved.status_code == 204
    assert (
        await db.conn.fetchval(
            "select count(*) from knowledge_documents where category_id = $1", target
        )
        == 4
    )
    assert not await db.conn.fetchval(
        "select count(*) from document_categories where id = $1", source
    )
    assert (await client.get(f"{BASE}/{source}", headers=admin)).status_code == 404


async def test_empty_category_is_deleted(api) -> None:
    client, db = api
    admin = await _token(client)
    category_id = await _category_id(db, "tot-nghiep")
    assert (await client.delete(f"{BASE}/{category_id}", headers=admin)).status_code == 204
    assert (await client.delete(f"{BASE}/{category_id}", headers=admin)).status_code == 404
    assert len((await client.get(BASE, headers=admin)).json()) == 6


async def test_slug_collisions_get_a_suffix_and_preview_matches(api) -> None:
    client, _ = api
    admin = await _token(client)
    preview = await client.get(
        f"{BASE}/slug-preview", params={"name": "Học phí học bổng"}, headers=admin
    )
    assert preview.status_code == 200
    assert preview.json()["slug"] == "hoc-phi-hoc-bong-2"  # seeded "Học phí & học bổng"

    first = await client.post(BASE, json={"name": "Học phí học bổng"}, headers=admin)
    assert first.status_code == 201 and first.json()["slug"] == "hoc-phi-hoc-bong-2"
    second = await client.post(BASE, json={"name": "Học phí - học bổng"}, headers=admin)
    assert second.json()["slug"] == "hoc-phi-hoc-bong-3"

    # Renaming a category to a name whose slug it already owns keeps that slug.
    own = await client.get(
        f"{BASE}/slug-preview",
        params={"name": "Học Phí Học Bổng", "exclude": first.json()["id"]},
        headers=admin,
    )
    assert own.json()["slug"] == "hoc-phi-hoc-bong-2"
    bad = await client.get(f"{BASE}/slug-preview", params={"name": "???"}, headers=admin)
    assert bad.status_code == 422 and bad.json()["detail"]["code"] == "invalid_name"
    student = await _token(client, RoleCode.STUDENT)
    assert (
        await client.get(f"{BASE}/slug-preview", params={"name": "x"}, headers=student)
    ).status_code == 403


async def test_search_counts_and_order(api) -> None:
    client, db = api
    admin = await _token(client)
    await _add_documents(db, await _category_id(db, "quy-che-dao-tao"), 3)
    await _add_documents(db, await _category_id(db, "hoc-phi-hoc-bong"), 1)

    listing = (await client.get(BASE, headers=admin)).json()
    counts = {item["slug"]: item["document_count"] for item in listing}
    assert counts["quy-che-dao-tao"] == 3 and counts["hoc-phi-hoc-bong"] == 1
    assert counts["khac"] == 0
    names = [item["name"] for item in listing]
    # Sorted by letters, ignoring accents ("Học" before "Khác" before "Lịch").
    assert names == [
        "Học phí & học bổng",
        "Khác",
        "Lịch học & thi",
        "Quy chế đào tạo",
        "Rèn luyện & khen thưởng",
        "Thủ tục hành chính",
        "Tốt nghiệp",
    ]

    async def slugs(q: str) -> list[str]:
        response = await client.get(BASE, params={"q": q}, headers=admin)
        assert response.status_code == 200
        return [item["slug"] for item in response.json()]

    assert await slugs("hoc phi") == ["hoc-phi-hoc-bong"]
    assert await slugs("TỐT NGHIỆP") == ["tot-nghiep"]
    assert await slugs("phuc khao") == ["lich-hoc-thi"]  # description
    assert await slugs("thu-tuc") == ["thu-tuc-hanh-chinh"]  # slug
    assert await slugs("không có") == []
    assert len(await slugs("")) == 7
