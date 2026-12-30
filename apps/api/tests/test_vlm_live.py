"""Gemini stage end to end with a fake Gemini: extract → vlm job → pages, Markdown, provenance.

Real PostgreSQL (AUTH_TEST_DATABASE_URL, see conftest.py), fake Storage, no network.
"""

from __future__ import annotations

import contextlib
import json

import pytest
from conftest import requires_test_db
from test_admin_users_live import _token
from test_extraction_live import uploaded_pdf, worker_for
from test_ingestion_router import BROKEN, VIETNAMESE, _pdf
from test_knowledge_documents_upload_live import BASE, docs_api

from app.ai.ingestion.vlm import GeminiPageReader
from app.ai.vlm.pool import ModelPool, VlmQuotaExceeded
from app.core.roles import RoleCode

pytestmark = [pytest.mark.anyio, requires_test_db]

__all__ = ["docs_api"]  # fixture re-exported for pytest


def _reply(text: str) -> str:
    return json.dumps(
        {"blocks": [{"type": "paragraph", "text": text, "unclear": False}]}, ensure_ascii=False
    )


class FakeGemini:
    """Answers in order; an exception in the list is raised for that call."""

    def __init__(self, *replies) -> None:
        self.replies = list(replies)
        self.models: list[str] = []

    async def __call__(self, model, *, system, prompt, image, schema) -> str:
        self.models.append(model)
        assert image.mime_type == "image/png" and image.data.startswith(b"\x89PNG")
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


def readers(gemini: FakeGemini):
    pool = ModelPool(["flash", "pro"])

    @contextlib.asynccontextmanager
    async def open_reader():
        yield GeminiPageReader(gemini, pool)

    return open_reader


async def _jobs(client, doc_id, headers) -> list[dict]:
    return (await client.get(f"{BASE}/{doc_id}/jobs", headers=headers)).json()


async def test_gemini_reads_the_waiting_pages_switching_models_and_resuming(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    doc_id = await uploaded_pdf(client, db, admin, "QĐ 543", _pdf(VIETNAMESE, "IMAGE", BROKEN))
    plan = {"mode": "by_page", "vlm_pages": [2, 3]}  # Tesseract would read them otherwise
    assert (
        await client.post(f"{BASE}/{doc_id}/extract", json=plan, headers=admin)
    ).status_code == 202

    # Page 2 is read by "pro" because "flash" is over quota; then every model is over quota
    # on page 3: the job goes back to the queue without losing page 2.
    gemini = FakeGemini(
        VlmQuotaExceeded("flash: 429", retry_after=30),
        _reply("Phụ lục 1. Phiếu đánh giá kết quả rèn luyện"),
        VlmQuotaExceeded("pro: 429", retry_after=60),
    )
    worker = worker_for(db, storage, readers(gemini))
    assert await worker.run_once() is True  # extract
    assert await worker.run_once() is True  # vlm, stops on page 3
    assert gemini.models == ["flash", "pro", "pro"]

    vlm_job = (await _jobs(client, doc_id, admin))[0]
    assert (vlm_job["stage"], vlm_job["status"], vlm_job["attempts"]) == ("vlm", "queued", 0)
    assert vlm_job["error_code"] == "gemini_busy"
    messages = [entry["message"] for entry in vlm_job["log"]]
    assert "Trang 2: model flash hết hạn mức (429), chuyển model khác" in messages
    assert "Trang 2: Gemini đọc xong (pro, 43 ký tự)" in messages
    assert not any("Phụ lục" in message for message in messages)  # no document text in logs
    halfway = (await client.get(f"{BASE}/{doc_id}/extraction", headers=admin)).json()
    assert [(p["page_no"], p["status"], p["method"], p["model"]) for p in halfway["pages"]] == [
        (1, "extracted", "pymupdf", None),
        (2, "extracted", "gemini", "pro"),
        (3, "needs_vlm", "none", None),
    ]
    assert "<!-- page: 2 -->\n\nPhụ lục 1." in halfway["markdown"]
    assert halfway["version"]["extraction_status"] == "needs_vlm"

    # Quota is back: the job carries on with page 3 only.
    await db.conn.execute(
        "update ingestion_jobs set run_after = now() - interval '1 minute' where stage = 'vlm'"
    )
    gemini = FakeGemini(_reply("Quy chế đào tạo đại học hệ chính quy"))
    assert await worker_for(db, storage, readers(gemini)).run_once() is True
    assert gemini.models == ["flash"]

    done = (await client.get(f"{BASE}/{doc_id}/extraction", headers=admin)).json()
    assert [(p["status"], p["method"]) for p in done["pages"]] == [
        ("extracted", "pymupdf"),
        ("extracted", "gemini"),
        ("extracted", "gemini"),
    ]
    # The broken text layer is still reported: it explains why Gemini read the page.
    assert done["pages"][2]["warnings"] == ["unreadable_text_layer"]
    assert done["markdown"].count("<!-- page:") == 3 and "needs_vlm" not in done["markdown"]
    assert "Quy chế đào tạo đại học hệ chính quy" in done["markdown"]
    document = (await client.get(f"{BASE}/{doc_id}", headers=admin)).json()
    assert document["extraction_status"] == "extracted"
    assert document["review_status"] == "needs_extraction_review"
    assert document["processing_error"] is None
    assert (await _jobs(client, doc_id, admin))[0]["status"] == "succeeded"

    nothing = await client.post(f"{BASE}/{doc_id}/vlm", headers=admin)
    assert nothing.status_code == 409 and nothing.json()["detail"]["code"] == "nothing_for_gemini"


async def test_a_page_gemini_cannot_read_is_flagged_and_can_be_sent_again(docs_api) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    doc_id = await uploaded_pdf(client, db, admin, "Hướng dẫn", _pdf(VIETNAMESE, "IMAGE", "IMAGE"))
    plan = {"mode": "by_page", "vlm_pages": [2, 3]}
    await client.post(f"{BASE}/{doc_id}/extract", json=plan, headers=admin)

    # Page 2: two replies that do not fit the schema; page 3 is read.
    gemini = FakeGemini("{", '{"blocks": [{"type": "poem"}]}', _reply("Lịch học trực tuyến"))
    worker = worker_for(db, storage, readers(gemini))
    assert await worker.run_once() is True
    assert await worker.run_once() is True

    extraction = (await client.get(f"{BASE}/{doc_id}/extraction", headers=admin)).json()
    assert [(p["status"], p["warnings"]) for p in extraction["pages"][1:]] == [
        ("failed", ["vlm_failed"]),
        ("extracted", []),
    ]
    assert {w["code"]: w["pages"] for w in extraction["version"]["warnings"]} == {"vlm_failed": [2]}
    # The other pages are there: the version still goes to the ADMIN review, with the warning.
    assert extraction["version"]["review_status"] == "needs_extraction_review"
    job = (await _jobs(client, doc_id, admin))[0]
    assert job["status"] == "succeeded" and job["log"][-1]["level"] == "WARNING"

    assert (await client.post(f"{BASE}/{doc_id}/vlm", headers=staff)).status_code == 403
    again = await client.post(f"{BASE}/{doc_id}/vlm", headers=admin)
    assert again.status_code == 202, again.text
    assert again.json()["job"]["stage"] == "vlm"
    assert again.json()["document"]["extraction_status"] == "needs_vlm"
    busy = await client.post(f"{BASE}/{doc_id}/vlm", headers=admin)
    assert busy.status_code == 409 and busy.json()["detail"]["code"] == "extraction_in_progress"

    gemini = FakeGemini(_reply("Bước 1. Đăng nhập hệ thống"))
    assert await worker_for(db, storage, readers(gemini)).run_once() is True
    extraction = (await client.get(f"{BASE}/{doc_id}/extraction", headers=admin)).json()
    assert [p["status"] for p in extraction["pages"]] == ["extracted"] * 3
    assert extraction["version"]["warnings"] == []
    assert extraction["version"]["review_status"] == "needs_extraction_review"
