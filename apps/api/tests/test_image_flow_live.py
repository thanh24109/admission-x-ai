"""Full flow of an image document, end to end on a real database (no network):

upload → extract → Gemini (fake) → HITL 1 review → HITL 2 curation → index (fake embeddings,
real pgvector) → RAG answer with citations (fake chat model).
"""

from __future__ import annotations

import hashlib
import json
import math
import re

import pytest
from conftest import requires_test_db
from sqlalchemy.ext.asyncio import async_sessionmaker
from test_admin_users_live import _token
from test_extraction_live import worker_for
from test_ingestion_router import _png
from test_knowledge_documents_live import category_id
from test_knowledge_documents_upload_live import BASE, docs_api, upload
from test_vlm_live import FakeGemini, readers

from app.ai.vlm.pool import ModelPool
from app.core.roles import RoleCode
from app.db.models import EMBEDDING_DIMENSIONS
from app.services.rag import generation
from app.services.rag.prompts import HANDOVER_ANSWER

QUOTE = "Điểm trung bình học kỳ từ 3,20 trở lên"

pytestmark = [pytest.mark.anyio, requires_test_db]

__all__ = ["docs_api"]  # fixture re-exported for pytest

DIMENSIONS = EMBEDDING_DIMENSIONS


class WordEmbeddings:
    """Bag of words hashed into the index dimensions: similar wording → similar vectors."""

    name = "fake"
    model = "words-v1"
    dimensions = DIMENSIONS

    def __init__(self) -> None:
        self.calls: list[tuple[int, str]] = []

    async def embed(self, texts, task="document"):
        self.calls.append((len(texts), task))
        vectors = []
        for text in texts:
            vector = [0.0] * DIMENSIONS
            for word in re.findall(r"\w+", text.lower()):
                vector[int(hashlib.md5(word.encode()).hexdigest(), 16) % DIMENSIONS] += 1.0
            norm = math.sqrt(sum(v * v for v in vector)) or 1.0
            vectors.append([v / norm for v in vector])
        return vectors

    async def aclose(self) -> None:
        pass


def _blocks(*blocks: tuple[str, str]) -> str:
    return json.dumps(
        {
            "blocks": [
                {"type": kind, "level": 1, "text": text, "items": [], "rows": [], "unclear": False}
                for kind, text in blocks
            ]
        },
        ensure_ascii=False,
    )


async def test_an_image_goes_from_upload_to_a_cited_answer(docs_api, monkeypatch) -> None:
    client, db, storage = docs_api
    admin = await _token(client)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    form = {"title": "Học bổng KKHT", "category_id": str(await category_id(db, "quy-che-dao-tao"))}
    uploaded = await upload(
        client, admin, name="hoc-bong.png", data=_png((600, 400)), form=form, mime="image/png"
    )
    assert uploaded.status_code == 201, uploaded.text
    doc_id = uploaded.json()["id"]
    assert (await client.post(f"{BASE}/{doc_id}/extract", headers=admin)).status_code == 202

    gemini = FakeGemini(
        _blocks(
            ("heading", "Học bổng khuyến khích học tập"),
            ("paragraph", "Điểm trung bình học kỳ từ 3,2 trở lên, rèn luyện loại tốt."),
            ("heading", "Liên hệ"),
            ("paragraph", "Phòng Công tác sinh viên, tầng 2 nhà A."),
        )
    )
    embeddings = WordEmbeddings()
    worker = worker_for(db, storage, readers(gemini), lambda: embeddings)
    assert await worker.run_once() is True  # extract
    assert await worker.run_once() is True  # Gemini

    # --- HITL 1 ------------------------------------------------------------------------------
    review = (await client.get(f"{BASE}/{doc_id}/review", headers=staff)).json()
    assert review["review_status"] == "needs_extraction_review"
    assert "## Học bổng khuyến khích học tập" in review["extracted_markdown"]
    assert review["reviewed_markdown"] is None and review["sections"] == []
    version_id = review["version_id"]

    edited = review["extracted_markdown"].replace("3,2", "3,20")
    body = {"version_id": version_id, "markdown": edited}
    assert (
        await client.put(f"{BASE}/{doc_id}/review", json=body, headers=staff)
    ).status_code == 403
    saved = await client.put(f"{BASE}/{doc_id}/review", json=body, headers=admin)
    assert saved.status_code == 200, saved.text
    assert "3,20" in saved.json()["reviewed_markdown"]
    [event] = saved.json()["events"]
    assert (event["stage"], event["action"], event["actor"]["full_name"]) == (
        "extraction",
        "save",
        event["actor"]["full_name"],
    )
    assert event["chars_after"] == event["chars_before"] + 1

    stale = await client.post(
        f"{BASE}/{doc_id}/review/approve",
        json={"version_id": "00000000-0000-0000-0000-000000000000"},
        headers=admin,
    )
    assert stale.status_code == 409 and stale.json()["detail"]["code"] == "version_changed"
    approved = await client.post(
        f"{BASE}/{doc_id}/review/approve", json={"version_id": version_id}, headers=admin
    )
    assert approved.status_code == 200, approved.text
    review = approved.json()
    assert review["review_status"] == "needs_curation_review"
    assert [(s["heading"], s["source_pages"], s["decision"]) for s in review["sections"]] == [
        ("Học bổng khuyến khích học tập", [1], "keep"),
        ("Liên hệ", [1], "keep"),
    ]

    # --- HITL 2 ------------------------------------------------------------------------------
    contact = review["sections"][1]["id"]
    decided = await client.put(
        f"{BASE}/{doc_id}/sections",
        json={"version_id": version_id, "decisions": [{"id": contact, "decision": "exclude"}]},
        headers=admin,
    )
    assert [s["decision"] for s in decided.json()["sections"]] == ["keep", "exclude"]
    curated = await client.post(
        f"{BASE}/{doc_id}/curation/approve", json={"version_id": version_id}, headers=admin
    )
    assert curated.status_code == 202, curated.text
    assert curated.json()["review_status"] == "curation_approved"
    assert curated.json()["index_status"] == "indexing"
    key = f"documents/{doc_id}/v1/curated.md"
    curated_md = storage.markdown.objects[key][0].decode()
    assert "3,20" in curated_md and "Công tác sinh viên" not in curated_md

    # --- index ------------------------------------------------------------------------------
    assert await worker.run_once() is True
    document = (await client.get(f"{BASE}/{doc_id}", headers=admin)).json()
    assert document["index_status"] == "indexed"
    assert document["processing_status"] == "indexed"
    rows = await db.conn.fetch(
        "select heading_path, content, source_pages, provider, model, dimensions "
        "from document_chunks where document_id = $1",
        doc_id,
    )
    assert [(r["heading_path"], r["provider"], r["model"], r["dimensions"]) for r in rows] == [
        ("Học bổng khuyến khích học tập", "fake", "words-v1", DIMENSIONS)
    ]
    assert (await client.get(f"{BASE}/{doc_id}/review", headers=admin)).json()["chunk_count"] == 1
    index_job = (await client.get(f"{BASE}/{doc_id}/jobs", headers=admin)).json()[0]
    assert index_job["stage"] == "index" and index_job["status"] == "succeeded"

    # --- Chunk & Kiểm thử tab ----------------------------------------------------------------
    chunks = (await client.get(f"{BASE}/{doc_id}/chunks", headers=staff)).json()
    assert [(c["chunk_no"], c["heading_path"], c["source_pages"]) for c in chunks] == [
        (1, "Học bổng khuyến khích học tập", [1])
    ]
    from app.api.routes import document_reviews

    monkeypatch.setattr(document_reviews, "embedding_provider_from_settings", lambda s: embeddings)
    found = await client.post(
        f"{BASE}/{doc_id}/chunks/search",
        json={"query": "điểm trung bình học bổng khuyến khích"},
        headers=staff,
    )
    assert found.status_code == 200, found.text
    [hit] = found.json()["results"]
    assert hit["chunk_no"] == 1 and 0 < hit["similarity"] <= 1

    # --- RAG answer --------------------------------------------------------------------------
    asked: list[str] = []

    async def generate(model, *, system, user, schema, name):
        asked.append(user)
        return json.dumps(
            {
                "status": "answered",
                "points": [
                    {
                        "text": "Cần điểm trung bình từ 3,20 trở lên.",
                        "quotes": [{"passage": 1, "quote": QUOTE}],
                    }
                ],
            },
            ensure_ascii=False,
        )

    sessions = async_sessionmaker(db.engine, expire_on_commit=False)
    async with sessions() as session:
        result = await generation.answer_question(
            session,
            embeddings,
            generate,
            ModelPool(["gpt-x"]),
            "Điều kiện điểm trung bình để nhận học bổng khuyến khích học tập?",
            min_similarity=0.1,
        )
    assert result.handover is False and result.model == "gpt-x"
    [citation] = result.citations
    assert citation["title"] == "Học bổng KKHT"
    assert citation["source"] == "Học bổng khuyến khích học tập · trang 1"
    assert citation["page"] == "Trang 1" and "3,20" in citation["excerpt"]
    assert citation["number"] == 1 and "3,20" in citation["quote"]
    assert result.points == [{"text": "Cần điểm trung bình từ 3,20 trở lên.", "citations": [1]}]
    assert 0 < citation["relevance"] <= 100
    # Excluded sections never reach the answer model.
    assert "Công tác sinh viên" not in asked[0] and "3,20" in asked[0]

    # The model says the sources do not answer: no answer, offered to the staff.
    async def cannot(model, **kwargs):
        return json.dumps({"status": "not_found", "points": []})

    async with sessions() as session:
        result = await generation.answer_question(
            session, embeddings, cannot, ModelPool(["gpt-x"]), "Học bổng KKHT?", min_similarity=0.1
        )
    assert result.handover is True and result.citations == []
    assert result.answer == HANDOVER_ANSWER and result.status == "not_found"

    # --- reopen and index again -------------------------------------------------------------
    reopen = {"version_id": version_id, "target": "curation"}
    assert (
        await client.post(f"{BASE}/{doc_id}/review/reopen", json=reopen, headers=staff)
    ).status_code == 403
    reopened = await client.post(f"{BASE}/{doc_id}/review/reopen", json=reopen, headers=admin)
    assert reopened.status_code == 200, reopened.text
    review = reopened.json()
    assert review["review_status"] == "needs_curation_review"
    assert review["index_status"] == "not_indexed" and review["chunk_count"] == 0
    # The choices are still there, and the document no longer answers.
    assert [s["decision"] for s in review["sections"]] == ["keep", "exclude"]
    async with sessions() as session:
        result = await generation.answer_question(
            session,
            embeddings,
            generate,
            ModelPool(["gpt-x"]),
            "Học bổng KKHT?",
            min_similarity=0.1,
        )
    assert result.handover is True
    again = await client.post(f"{BASE}/{doc_id}/review/reopen", json=reopen, headers=admin)
    assert again.status_code == 409 and again.json()["detail"]["code"] == "not_reviewable"

    curated = await client.post(
        f"{BASE}/{doc_id}/curation/approve", json={"version_id": version_id}, headers=admin
    )
    assert curated.status_code == 202, curated.text
    assert await worker.run_once() is True
    reopen["target"] = "extraction"
    reopened = await client.post(f"{BASE}/{doc_id}/review/reopen", json=reopen, headers=admin)
    assert reopened.status_code == 200, reopened.text
    review = reopened.json()
    # Back to the editor: same version, the ADMIN's edit is kept, sections are cut again later.
    assert review["version_id"] == version_id and review["version_no"] == 1
    assert review["review_status"] == "needs_extraction_review"
    assert "3,20" in review["reviewed_markdown"] and review["sections"] == []
    assert review["chunk_count"] == 0
    assert (await client.get(f"{BASE}/{doc_id}", headers=admin)).json()[
        "processing_status"
    ] == "processing"
