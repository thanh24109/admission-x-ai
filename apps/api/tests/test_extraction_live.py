"""Extraction flow end to end: ADMIN request → worker → pages, Markdown and API reads.

Real PostgreSQL (AUTH_TEST_DATABASE_URL, see conftest.py), fake Storage for both buckets.
"""

from __future__ import annotations

import uuid

import pytest
from conftest import requires_test_db
from sqlalchemy.ext.asyncio import async_sessionmaker
from test_admin_users_live import _token
from test_ingestion_router import BROKEN, VIETNAMESE, _pdf
from test_knowledge_documents_live import category_id, insert_document
from test_knowledge_documents_upload_live import BASE, docs_api, upload

from app.core.config import settings
from app.core.roles import RoleCode
from app.services.extraction_service import ExtractStage
from app.services.index_service import IndexStage
from app.services.ingestion_worker import IngestionWorker
from app.services.vlm_service import VlmStage

pytestmark = [pytest.mark.anyio, requires_test_db]

__all__ = ["docs_api"]  # fixture re-exported for pytest


def worker_for(db, storage, readers=None, embeddings=None) -> IngestionWorker:
    """Worker with the pipeline stages; `readers` is the Gemini reader factory (None: no API
    key), `embeddings` the embedding provider factory of the index stage."""
    buckets = {storage.bucket: storage, storage.markdown.bucket: storage.markdown}
    stage = ExtractStage(
        buckets.__getitem__,
        documents_bucket=storage.bucket,
        markdown_bucket=storage.markdown.bucket,
    )
    vlm = VlmStage(
        buckets.__getitem__,
        readers,
        documents_bucket=storage.bucket,
        markdown_bucket=storage.markdown.bucket,
        render_dpi=40,
        models=["flash", "pro"],
    )
    handlers = {"extract": stage, "vlm": vlm}
    if embeddings is not None:
        handlers["index"] = IndexStage(embeddings)
    factory = async_sessionmaker(db.engine, expire_on_commit=False)
    return IngestionWorker(factory, handlers, worker_id="test-worker")


async def uploaded_pdf(client, db, headers, title: str, data: bytes) -> str:
    form = {"title": title, "category_id": str(await category_id(db, "quy-che-dao-tao"))}
    response = await upload(client, headers, name=f"{title}.pdf", data=data, form=form)
    assert response.status_code == 201, response.text
    assert response.json()["extraction_status"] == "uploaded"
    return response.json()["id"]


async def test_admin_extracts_a_pdf_and_reads_the_draft(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    doc_id = await uploaded_pdf(client, db, admin, "Quy chế 1019", _pdf(VIETNAMESE, BROKEN, ""))

    # Only ADMIN checks and starts an extraction; nothing exists before.
    assert (await client.post(f"{BASE}/{doc_id}/extract", headers=staff)).status_code == 403
    assert (
        await client.get(f"{BASE}/{doc_id}/extraction-preview", headers=staff)
    ).status_code == 403
    missing = await client.get(f"{BASE}/{doc_id}/extraction", headers=staff)
    assert missing.status_code == 404 and missing.json()["detail"]["code"] == "no_extraction"

    check = (await client.get(f"{BASE}/{doc_id}/extraction-preview", headers=admin)).json()
    assert [page["category"] for page in check["pages"]] == ["text", "unreadable", "empty"]
    assert check["counts"] == {"text": 1, "unreadable": 1, "empty": 1}
    assert check["suggested_mode"] == "auto" and check["suggested_vlm_pages"] == []
    assert check["allowed_modes"] == ["auto", "by_page"]
    assert check["needs_confirmation"] is False
    bad = await client.post(
        f"{BASE}/{doc_id}/extract", json={"mode": "by_page", "vlm_pages": [9]}, headers=admin
    )
    assert bad.status_code == 422 and bad.json()["detail"]["reason"] == "page_out_of_range"

    # The ADMIN sends the broken page to Gemini (by default Tesseract would read it).
    plan = {"mode": "by_page", "vlm_pages": [2]}
    accepted = await client.post(f"{BASE}/{doc_id}/extract", json=plan, headers=admin)
    assert accepted.status_code == 202, accepted.text
    body = accepted.json()
    assert body["version"]["version_no"] == 1
    assert body["version"]["mode"] == "by_page" and body["version"]["vlm_pages"] == [2]
    assert body["job"]["status"] == "queued" and body["job"]["stage"] == "extract"
    assert body["document"]["extraction_status"] == "extracting"
    assert body["document"]["processing_status"] == "processing"
    assert body["document"]["page_count"] == 3
    again = await client.post(f"{BASE}/{doc_id}/extract", json=plan, headers=admin)
    assert again.status_code == 409 and again.json()["detail"]["code"] == "extraction_in_progress"

    worker = worker_for(db, storage)
    assert await worker.run_once() is True

    document = (await client.get(f"{BASE}/{doc_id}", headers=staff)).json()
    # Page 2 was sent to Gemini: the version waits for it.
    assert document["extraction_status"] == "needs_vlm"
    assert document["review_status"] == "not_reviewed"
    assert document["processing_status"] == "processing"

    extraction = (await client.get(f"{BASE}/{doc_id}/extraction", headers=staff)).json()
    assert [(p["page_no"], p["status"], p["method"]) for p in extraction["pages"]] == [
        (1, "extracted", "pymupdf"),
        (2, "needs_vlm", "none"),
        (3, "skipped", "none"),
    ]
    assert extraction["pages"][1]["warnings"] == ["unreadable_text_layer", "needs_vlm"]
    assert extraction["markdown"].startswith("# Quy chế 1019")
    assert (
        "học bổng" in extraction["markdown"]
        and "<!-- page: 2 | needs_vlm -->" in (extraction["markdown"])
    )
    assert {w["code"]: w["pages"] for w in extraction["version"]["warnings"]} == {
        "unreadable_text_layer": [2],
        "needs_vlm": [2],
    }
    key = f"documents/{doc_id}/v1/extracted.md"
    assert storage.markdown.objects[key][1] == "text/markdown"

    # The extract job queued the Gemini stage for page 2.
    vlm_job, job = (await client.get(f"{BASE}/{doc_id}/jobs", headers=staff)).json()
    assert job["status"] == "succeeded" and job["done"] == job["total"] == 3
    assert (vlm_job["stage"], vlm_job["status"]) == ("vlm", "queued")
    messages = [entry["message"] for entry in job["log"]]
    assert "Trang 2: lớp chữ bị lỗi mã hóa, chờ Gemini đọc" in messages
    assert not any("học bổng" in message for message in messages)  # no document text in logs

    queue = (await client.get(f"{BASE}/jobs", headers=staff)).json()
    assert [row["stage"] for row in queue["active"]] == ["vlm"]
    busy = await client.post(f"{BASE}/{doc_id}/reprocess", headers=admin)
    assert busy.status_code == 409 and busy.json()["detail"]["code"] == "extraction_in_progress"

    # No GEMINI_API_KEY: the Gemini job fails for good, the page keeps waiting with a message.
    assert await worker.run_once() is True
    document = (await client.get(f"{BASE}/{doc_id}", headers=staff)).json()
    assert document["extraction_status"] == "needs_vlm"
    assert "GEMINI_API_KEY" in document["processing_error"]
    vlm_job = (await client.get(f"{BASE}/{doc_id}/jobs", headers=staff)).json()[0]
    assert (vlm_job["status"], vlm_job["error_code"]) == ("failed", "gemini_not_configured")

    # Extracting again on this machine makes version 2: Tesseract reads the broken page.
    again = await client.post(f"{BASE}/{doc_id}/reprocess", json={"mode": "auto"}, headers=admin)
    assert again.status_code == 202
    assert await worker.run_once() is True
    versions = (await client.get(f"{BASE}/{doc_id}/versions", headers=staff)).json()
    assert [(v["version_no"], v["mode"]) for v in versions] == [(2, "auto"), (1, "by_page")]
    assert versions[0]["extraction_status"] == "extracted"
    v2 = (await client.get(f"{BASE}/{doc_id}/extraction", headers=staff)).json()
    assert (v2["pages"][1]["status"], v2["pages"][1]["method"]) == ("extracted", "tesseract")
    assert "unreadable_text_layer" in v2["pages"][1]["warnings"]
    assert (await client.delete(f"{BASE}/{doc_id}", headers=admin)).status_code == 204
    assert not storage.markdown.objects


async def test_extraction_rules_type_page_limit_and_text_only_documents(
    docs_api, monkeypatch
) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    monkeypatch.setattr(settings, "ingestion_max_pages_without_confirmation", 1)

    sheet = await insert_document(db, "Bảng điểm")
    await db.conn.execute(
        "update knowledge_documents set file_type = 'xlsx', storage_key = 'x.xlsx' where id = $1",
        sheet,
    )
    unsupported = await client.post(f"{BASE}/{sheet}/extract", headers=admin)
    assert unsupported.status_code == 409
    assert unsupported.json()["detail"]["code"] == "unsupported_for_extraction"
    unknown = await client.post(f"{BASE}/{uuid.uuid4()}/extract", headers=admin)
    assert unknown.status_code == 404

    doc_id = await uploaded_pdf(client, db, admin, "Bản tin", _pdf(VIETNAMESE, VIETNAMESE))
    refused = await client.post(f"{BASE}/{doc_id}/extract", headers=admin)
    assert refused.status_code == 409
    detail = refused.json()["detail"]
    assert detail["code"] == "confirmation_required"
    assert detail["page_count"] == 2 and detail["max_pages"] == 1
    assert await db.conn.fetchval("select count(*) from ingestion_jobs") == 0

    confirmed = await client.post(
        f"{BASE}/{doc_id}/extract", json={"confirm_large": True}, headers=admin
    )
    assert confirmed.status_code == 202
    assert await worker_for(db, storage).run_once() is True
    document = (await client.get(f"{BASE}/{doc_id}", headers=admin)).json()
    # Every page was read here: ready for the ADMIN review (HITL 1).
    assert document["extraction_status"] == "extracted"
    assert document["review_status"] == "needs_extraction_review"
