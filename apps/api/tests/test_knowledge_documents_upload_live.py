"""POST /api/v1/knowledge-documents (upload) against a real PostgreSQL and a fake Storage.

Needs AUTH_TEST_DATABASE_URL (see conftest.py). Storage is replaced by tests/fake_storage.py so
these tests never touch the Supabase bucket.
"""

from __future__ import annotations

import pytest
from conftest import requires_test_db
from fake_storage import FakeStorage, jpg_bytes, ooxml_bytes, pdf_bytes, png_bytes
from test_admin_users_live import _token
from test_knowledge_documents_live import category_id

from app.api import deps
from app.core.roles import RoleCode
from app.main import app
from app.services.storage import MAX_FILE_BYTES

pytestmark = [pytest.mark.anyio, requires_test_db]

BASE = "/api/v1/knowledge-documents"


@pytest.fixture
async def docs_api(api):
    client, db = api
    storage = FakeStorage()
    markdown = FakeStorage()
    markdown.bucket = "knowledge-markdown"

    async def fake_storage():
        yield storage

    async def fake_markdown_storage():
        yield markdown

    app.dependency_overrides[deps.get_storage] = fake_storage
    app.dependency_overrides[deps.get_markdown_storage] = fake_markdown_storage
    storage.markdown = markdown
    yield client, db, storage


async def upload(client, headers, *, name="quy-che.pdf", data=None, form=None, mime=None):
    files = {
        "file": (name, data if data is not None else pdf_bytes(name), mime or "application/pdf")
    }
    return await client.post(BASE, files=files, data=form or {}, headers=headers)


async def test_upload_stores_the_file_and_the_row(docs_api) -> None:
    client, db, storage = docs_api
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    category = await category_id(db, "quy-che-dao-tao")
    response = await upload(
        client,
        staff,
        name="C:\\Users\\a\\Quy chế đào tạo 2026.pdf",
        form={
            "title": "  Quy chế   đào tạo 2026 ",
            "category_id": str(category),
            "description": "Bản cập nhật",
            "keywords": "tín chỉ, Tín Chỉ, học phần",
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["title"] == "Quy chế đào tạo 2026"
    assert body["file_name"] == "Quy chế đào tạo 2026.pdf"  # client path dropped
    assert body["file_type"] == "pdf" and body["mime_type"] == "application/pdf"
    assert body["processing_status"] == "pending"
    assert body["keywords"] == ["tín chỉ", "học phần"]
    assert body["uploaded_by"]["full_name"] == "ACADEMIC_STAFF"
    assert body["category"] == {"id": str(category), "name": "Quy chế đào tạo"}

    row = await db.conn.fetchrow(
        "select storage_key, sha256, size_bytes, search_text from knowledge_documents"
        " where id = $1",
        body["id"],
    )
    assert row["storage_key"] == f"documents/{body['id']}/quy-che-dao-tao-2026.pdf"
    assert storage.objects[row["storage_key"]][1] == "application/pdf"
    assert row["size_bytes"] == body["size_bytes"] == len(storage.objects[row["storage_key"]][0])
    assert len(row["sha256"]) == 64
    assert "quy che dao tao 2026" in row["search_text"]

    # Searchable right away, and counted in the statistics.
    listed = await client.get(BASE, params={"q": "tin chi"}, headers=staff)
    assert [item["id"] for item in listed.json()["items"]] == [body["id"]]
    stats = (await client.get(f"{BASE}/stats", headers=staff)).json()
    assert stats["pending"] == 1 and stats["added_last_7_days"] == 1


@pytest.mark.parametrize(
    ("name", "data", "file_type"),
    [
        ("anh.JPEG", jpg_bytes("a"), "jpg"),
        ("so-do.png", png_bytes("b"), "png"),
        ("mau-don.docx", ooxml_bytes("word/", "c"), "docx"),
        ("slide.pptx", ooxml_bytes("ppt/", "d"), "pptx"),
        ("bang.xlsx", ooxml_bytes("xl/", "e"), "xlsx"),
        ("cu.doc", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\x00" * 8, "doc"),
    ],
)
async def test_every_allowed_type_is_accepted(docs_api, name, data, file_type) -> None:
    client, db, _ = docs_api
    admin = await _token(client)
    form = {"title": f"Tệp {name}", "category_id": str(await category_id(db, "khac"))}
    response = await upload(client, admin, name=name, data=data, form=form)
    assert response.status_code == 201, response.text
    assert response.json()["file_type"] == file_type


async def test_validation_errors(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    form = {"title": "Tài liệu", "category_id": str(await category_id(db, "khac"))}

    async def code(**kwargs) -> tuple[int, str]:
        response = await upload(client, admin, **kwargs)
        return response.status_code, response.json()["detail"]["code"]

    assert await code(name="notes.txt", data=b"hello", form=form) == (415, "unsupported_file_type")
    assert await code(name="virus.pdf", data=b"MZ\x90\x00", form=form) == (
        415,
        "file_content_mismatch",
    )
    # A Word package renamed to .xlsx is refused too.
    assert await code(name="bang.xlsx", data=ooxml_bytes("word/"), form=form) == (
        415,
        "file_content_mismatch",
    )
    assert await code(name="rong.pdf", data=b"", form=form) == (422, "empty_file")
    big = b"%PDF-" + b"0" * MAX_FILE_BYTES
    assert await code(name="lon.pdf", data=big, form=form) == (413, "file_too_large")
    assert await code(form={**form, "title": "   "}) == (422, "invalid_title")
    assert await code(form={**form, "title": "x" * 256}) == (422, "invalid_title")
    unknown = {**form, "category_id": "8f14e45f-ceea-467a-9f05-4e2b1f0d3c11"}
    assert await code(form=unknown) == (422, "invalid_category")
    assert await code(form={**form, "keywords": ",".join(f"k{i}" for i in range(21))}) == (
        422,
        "invalid_keywords",
    )
    missing = await client.post(BASE, data=form, headers=admin)
    assert missing.status_code == 422
    assert storage.objects == {}  # nothing stored for a refused upload
    assert await db.conn.fetchval("select count(*) from knowledge_documents") == 0


async def test_duplicate_content_is_refused(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    form = {"title": "Bản gốc", "category_id": str(await category_id(db, "khac"))}
    data = pdf_bytes("same")
    first = await upload(client, admin, name="a.pdf", data=data, form=form)
    assert first.status_code == 201
    again = await upload(client, admin, name="b.pdf", data=data, form={**form, "title": "Bản sao"})
    assert again.status_code == 409
    detail = again.json()["detail"]
    assert detail["code"] == "duplicate_file" and detail["document_id"] == first.json()["id"]
    assert "Bản gốc" in detail["message"]
    assert len(storage.objects) == 1


async def test_storage_failure_leaves_no_row(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    storage.fail_upload = True
    form = {"title": "Lỗi kho", "category_id": str(await category_id(db, "khac"))}
    response = await upload(client, admin, form=form)
    assert response.status_code == 502 and response.json()["detail"]["code"] == "storage_error"
    assert await db.conn.fetchval("select count(*) from knowledge_documents") == 0


async def test_students_cannot_upload(docs_api) -> None:
    client, db, storage = docs_api
    student = await _token(client, RoleCode.STUDENT)
    form = {"title": "x", "category_id": str(await category_id(db, "khac"))}
    assert (await upload(client, student, form=form)).status_code == 403
    assert storage.objects == {}
