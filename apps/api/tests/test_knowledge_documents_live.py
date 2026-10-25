"""/api/v1/knowledge-documents list and statistics against a real PostgreSQL.

Needs AUTH_TEST_DATABASE_URL (see conftest.py); each test runs on a throwaway schema. Rows are
inserted directly here; the upload API has its own tests (test_knowledge_documents_upload_live).
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from conftest import requires_test_db
from test_admin_users_live import _token

from app.core.roles import RoleCode
from app.services.document_category_service import search_key
from app.services.knowledge_document_service import build_search_text

pytestmark = [pytest.mark.anyio, requires_test_db]

BASE = "/api/v1/knowledge-documents"


async def category_id(db, slug: str) -> uuid.UUID:
    return await db.conn.fetchval("select id from document_categories where slug = $1", slug)


async def insert_document(
    db,
    title: str,
    *,
    category: str = "quy-che-dao-tao",
    file_name: str | None = None,
    file_type: str = "pdf",
    size_bytes: int = 1000,
    processing_status: str = "pending",
    description: str = "",
    keywords: tuple[str, ...] = (),
    created_at: datetime | None = None,
) -> uuid.UUID:
    file_name = file_name or f"{title}.{file_type}"
    return await db.conn.fetchval(
        """
        insert into knowledge_documents
          (title, category_id, description, keywords, original_filename, file_type, mime_type,
           size_bytes, processing_status, search_text, title_key, created_at)
        values ($1, $2, $3, $4, $5, $6, 'application/pdf', $7, $8, $9, $10,
                coalesce($11, now()))
        returning id
        """,
        title,
        await category_id(db, category),
        description,
        list(keywords),
        file_name,
        file_type,
        size_bytes,
        processing_status,
        build_search_text(title, file_name, description, list(keywords)),
        search_key(title),
        created_at,
    )


async def test_only_admins_and_staff_have_access(api) -> None:
    client, _ = api
    student = await _token(client, RoleCode.STUDENT)
    for path in (BASE, f"{BASE}/stats", f"{BASE}/{uuid.uuid4()}"):
        assert (await client.get(path, headers=student)).status_code == 403
    for role in (RoleCode.ADMIN, RoleCode.ACADEMIC_STAFF):
        headers = await _token(client, role)
        response = await client.get(BASE, headers=headers)
        assert response.status_code == 200
        assert response.json() == {"items": [], "total": 0, "page": 1, "page_size": 10}


async def test_list_shape_paging_and_default_order(api) -> None:
    client, db = api
    admin = await _token(client)
    now = datetime.now(UTC)
    ids = [
        await insert_document(db, f"Tài liệu {i}", created_at=now - timedelta(hours=i))
        for i in range(12)
    ]
    first = (await client.get(BASE, params={"page_size": 5}, headers=admin)).json()
    assert first["total"] == 12 and len(first["items"]) == 5
    assert [item["id"] for item in first["items"]] == [str(i) for i in ids[:5]]  # newest first
    item = first["items"][0]
    assert item["category"]["name"] == "Quy chế đào tạo"
    assert item["file_name"] == "Tài liệu 0.pdf" and item["file_type"] == "pdf"
    assert item["processing_status"] == "pending" and item["uploaded_by"] is None

    last = (await client.get(BASE, params={"page": 3, "page_size": 5}, headers=admin)).json()
    assert [item["id"] for item in last["items"]] == [str(i) for i in ids[10:]]
    oldest = (await client.get(BASE, params={"sort": "oldest"}, headers=admin)).json()
    assert oldest["items"][0]["id"] == str(ids[-1])

    for bad in ({"page": 0}, {"page_size": 101}, {"sort": "random"}, {"status": "draft"}):
        assert (await client.get(BASE, params=bad, headers=admin)).status_code == 422


async def test_search_ignores_accents_and_covers_every_text_field(api) -> None:
    client, db = api
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    tuition = await insert_document(db, "Quy định học phí 2026", category="hoc-phi-hoc-bong")
    await insert_document(db, "Lịch thi học kỳ 1", description="Thi lại và phúc khảo")
    await insert_document(db, "Sổ tay", keywords=("rèn luyện",), file_name="so-tay-sv.docx")
    await insert_document(db, "100% miễn giảm")

    async def titles(q: str) -> list[str]:
        response = await client.get(BASE, params={"q": q}, headers=staff)
        return sorted(item["title"] for item in response.json()["items"])

    assert await titles("HOC PHI") == ["Quy định học phí 2026"]
    assert await titles("phuc khao") == ["Lịch thi học kỳ 1"]
    assert await titles("ren luyen") == ["Sổ tay"]
    assert await titles("so-tay-sv") == ["Sổ tay"]
    assert await titles("100%") == ["100% miễn giảm"]
    assert await titles("%") == ["100% miễn giảm"]  # LIKE wildcards are literal
    assert await titles("  ") == sorted(
        ["Quy định học phí 2026", "Lịch thi học kỳ 1", "Sổ tay", "100% miễn giảm"]
    )

    fetched = await client.get(f"{BASE}/{tuition}", headers=staff)
    assert fetched.status_code == 200 and fetched.json()["category"]["name"] == "Học phí & học bổng"
    missing = await client.get(f"{BASE}/{uuid.uuid4()}", headers=staff)
    assert missing.status_code == 404 and missing.json()["detail"]["code"] == "document_not_found"


async def test_filters_and_sorting(api) -> None:
    client, db = api
    admin = await _token(client)
    await insert_document(db, "Ảnh sơ đồ", file_type="png", size_bytes=300)
    await insert_document(db, "biểu mẫu", file_type="docx", size_bytes=200, category="khac")
    await insert_document(db, "Quy chế", size_bytes=900, processing_status="indexed")
    await insert_document(db, "Đề án", size_bytes=100, processing_status="failed")

    async def titles(**params) -> list[str]:
        response = await client.get(BASE, params=params, headers=admin)
        assert response.status_code == 200, response.text
        return [item["title"] for item in response.json()["items"]]

    assert await titles(file_type="png") == ["Ảnh sơ đồ"]
    assert await titles(status="indexed") == ["Quy chế"]
    assert await titles(category_id=str(await category_id(db, "khac"))) == ["biểu mẫu"]
    # Name order ignores accents and case: Ảnh, biểu, Đề, Quy.
    assert await titles(sort="name_asc") == ["Ảnh sơ đồ", "biểu mẫu", "Đề án", "Quy chế"]
    assert await titles(sort="name_desc") == ["Quy chế", "Đề án", "biểu mẫu", "Ảnh sơ đồ"]
    assert await titles(sort="size_desc") == ["Quy chế", "Ảnh sơ đồ", "biểu mẫu", "Đề án"]
    assert await titles(sort="size_asc", status="failed") == ["Đề án"]


async def test_stats_count_by_state_and_recent_uploads(api) -> None:
    client, db = api
    admin = await _token(client)
    old = datetime.now(UTC) - timedelta(days=30)
    for status, count in (("indexed", 3), ("processing", 1), ("pending", 2), ("failed", 1)):
        for i in range(count):
            await insert_document(db, f"{status} {i}", processing_status=status, created_at=old)
    await insert_document(db, "Mới tải lên")

    response = await client.get(f"{BASE}/stats", headers=admin)
    assert response.status_code == 200
    assert response.json() == {
        "total": 8,
        "indexed": 3,
        "processing": 1,
        "pending": 3,
        "failed": 1,
        "added_last_7_days": 1,
    }
