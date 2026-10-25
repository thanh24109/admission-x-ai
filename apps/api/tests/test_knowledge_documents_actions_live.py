"""Edit, move, reprocess, download and delete knowledge documents (real PostgreSQL, fake Storage).

Needs AUTH_TEST_DATABASE_URL (see conftest.py).
"""

from __future__ import annotations

import uuid

import pytest
from conftest import requires_test_db
from fake_storage import pdf_bytes
from test_admin_users_live import _token
from test_knowledge_documents_live import category_id, insert_document
from test_knowledge_documents_upload_live import BASE, docs_api, upload

from app.core.config import settings
from app.core.roles import RoleCode

pytestmark = [pytest.mark.anyio, requires_test_db]

__all__ = ["docs_api"]  # fixture re-exported for pytest


async def uploaded(client, db, headers, title: str, category: str = "khac") -> dict:
    form = {"title": title, "category_id": str(await category_id(db, category))}
    response = await upload(client, headers, name=f"{title}.pdf", data=pdf_bytes(title), form=form)
    assert response.status_code == 201, response.text
    return response.json()


async def test_patch_updates_fields_and_search(docs_api) -> None:
    client, db, _ = docs_api
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    doc = await uploaded(client, db, staff, "Bản nháp")
    target = await category_id(db, "tot-nghiep")

    response = await client.patch(
        f"{BASE}/{doc['id']}",
        json={
            "title": " Điều kiện   tốt nghiệp ",
            "description": "Chuẩn đầu ra",
            "keywords": ["TOEIC", "toeic", "tin học"],
            "category_id": str(target),
        },
        headers=staff,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["title"] == "Điều kiện tốt nghiệp"
    assert body["keywords"] == ["TOEIC", "tin học"]
    assert body["category"]["name"] == "Tốt nghiệp"
    assert body["file_name"] == "Bản nháp.pdf"  # the file is unchanged
    assert body["updated_at"] > doc["updated_at"]

    found = await client.get(BASE, params={"q": "dieu kien tot"}, headers=staff)
    assert [item["id"] for item in found.json()["items"]] == [doc["id"]]
    assert (await client.get(BASE, params={"q": "ban nhap"}, headers=staff)).json()["total"] == 1

    for bad in ({"title": ""}, {"category_id": None}, {"file_name": "x.pdf"}):
        assert (
            await client.patch(f"{BASE}/{doc['id']}", json=bad, headers=staff)
        ).status_code == 422
    unknown_category = await client.patch(
        f"{BASE}/{doc['id']}", json={"category_id": str(uuid.uuid4())}, headers=staff
    )
    assert unknown_category.json()["detail"]["code"] == "invalid_category"
    missing = await client.patch(f"{BASE}/{uuid.uuid4()}", json={"title": "x"}, headers=staff)
    assert missing.status_code == 404


async def test_bulk_category_moves_existing_documents(docs_api) -> None:
    client, db, _ = docs_api
    admin = await _token(client)
    ids = [await insert_document(db, f"Tài liệu {i}") for i in range(3)]
    target = await category_id(db, "lich-hoc-thi")
    response = await client.post(
        f"{BASE}/bulk/category",
        json={"ids": [str(i) for i in ids[:2]] + [str(uuid.uuid4())], "category_id": str(target)},
        headers=admin,
    )
    assert response.status_code == 200 and response.json() == {"affected": 2}
    moved = await db.conn.fetchval(
        "select count(*) from knowledge_documents where category_id = $1", target
    )
    assert moved == 2
    bad = await client.post(
        f"{BASE}/bulk/category",
        json={"ids": [str(ids[2])], "category_id": str(uuid.uuid4())},
        headers=admin,
    )
    assert bad.status_code == 422 and bad.json()["detail"]["code"] == "invalid_category"
    empty = await client.post(
        f"{BASE}/bulk/category", json={"ids": [], "category_id": str(target)}, headers=admin
    )
    assert empty.status_code == 422


async def test_reprocess_only_from_a_final_state(docs_api) -> None:
    client, db, _ = docs_api
    admin = await _token(client)
    failed = await insert_document(db, "Lỗi", processing_status="failed")
    await db.conn.execute(
        "update knowledge_documents set processing_error = 'OCR lỗi' where id = $1", failed
    )
    pending = await insert_document(db, "Chờ")

    response = await client.post(f"{BASE}/{failed}/reprocess", headers=admin)
    assert response.status_code == 200
    assert response.json()["processing_status"] == "pending"
    assert response.json()["processing_error"] is None
    busy = await client.post(f"{BASE}/{pending}/reprocess", headers=admin)
    assert busy.status_code == 409 and busy.json()["detail"]["code"] == "document_busy"


async def test_download_returns_a_signed_url(docs_api) -> None:
    client, db, storage = docs_api
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    doc = await uploaded(client, db, staff, "Quy chế đào tạo")

    response = await client.get(f"{BASE}/{doc['id']}/download", headers=staff)
    assert response.status_code == 200
    body = response.json()
    assert body["url"].startswith("https://storage.test/sign/documents/")
    assert body["expires_in"] == settings.storage_signed_url_ttl_seconds
    assert body["file_name"] == "Quy chế đào tạo.pdf"
    assert storage.signed[-1][2] == "Quy chế đào tạo.pdf"  # saved under its original name

    inline = await client.get(f"{BASE}/{doc['id']}/download?inline=true", headers=staff)
    assert inline.status_code == 200 and storage.signed[-1][2] is None

    no_file = await insert_document(db, "Không có tệp")
    await db.conn.execute(
        "update knowledge_documents set storage_key = null where id = $1", no_file
    )
    missing = await client.get(f"{BASE}/{no_file}/download", headers=staff)
    assert missing.status_code == 404 and missing.json()["detail"]["code"] == "file_missing"

    storage.objects.clear()  # file gone from the bucket
    gone = await client.get(f"{BASE}/{doc['id']}/download", headers=staff)
    assert gone.json()["detail"]["code"] == "file_missing"


async def test_delete_removes_row_and_file_and_is_admin_only(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    doc = await uploaded(client, db, admin, "Xóa tôi")
    assert len(storage.objects) == 1

    assert (await client.delete(f"{BASE}/{doc['id']}", headers=staff)).status_code == 403
    assert (await client.delete(f"{BASE}/{doc['id']}", headers=admin)).status_code == 204
    assert storage.objects == {}
    assert (await client.get(f"{BASE}/{doc['id']}", headers=admin)).status_code == 404
    assert (await client.delete(f"{BASE}/{doc['id']}", headers=admin)).status_code == 404

    # A storage failure does not bring the row back: the database is the source of truth.
    other = await uploaded(client, db, admin, "Tệp mồ côi")
    storage.fail_remove = True
    assert (await client.delete(f"{BASE}/{other['id']}", headers=admin)).status_code == 204
    assert await db.conn.fetchval("select count(*) from knowledge_documents") == 0


async def test_bulk_delete(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    docs = [await uploaded(client, db, admin, f"Tài liệu {i}") for i in range(3)]
    ids = [doc["id"] for doc in docs[:2]] + [str(uuid.uuid4())]

    denied = await client.post(f"{BASE}/bulk/delete", json={"ids": ids}, headers=staff)
    assert denied.status_code == 403
    response = await client.post(f"{BASE}/bulk/delete", json={"ids": ids}, headers=admin)
    assert response.status_code == 200 and response.json() == {"affected": 2}
    remaining = (await client.get(BASE, headers=admin)).json()
    assert [item["id"] for item in remaining["items"]] == [docs[2]["id"]]
    assert len(storage.objects) == 1
