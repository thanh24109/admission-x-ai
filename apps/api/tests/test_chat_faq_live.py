"""Saved conversations and the FAQ answered before RAG, on a real database (no network).

Real PostgreSQL and pgvector (AUTH_TEST_DATABASE_URL, see conftest.py); fake embeddings and a
fake answer model. Design: docs/chat/01-chat-and-faq.md.
"""

from __future__ import annotations

import json
import uuid
from typing import ClassVar

import pytest
from conftest import requires_test_db
from sqlalchemy.ext.asyncio import async_sessionmaker
from test_admin_users_live import _token
from test_image_flow_live import WordEmbeddings

from app.ai.vlm.pool import VlmModelUnavailable
from app.api.routes import faqs as faq_route
from app.core.config import settings
from app.core.roles import RoleCode
from app.db.models import EMBEDDING_DIMENSIONS, Faq
from app.services.rag import pipeline

pytestmark = [pytest.mark.anyio, requires_test_db]

CHAT = "/api/v1/chat"
CONVERSATIONS = "/api/v1/conversations"
FAQS = "/api/v1/faqs"


class FakeOpenAI:
    """Stands in for OpenAIChat: rewrites follow-ups, finds no answer in the (empty) index."""

    calls: ClassVar[list[tuple[str, str]]] = []
    down = False
    choice = 1

    def __init__(self, *args, **kwargs) -> None:
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc_info) -> None:
        pass

    async def aclose(self) -> None:
        pass

    async def generate_json(self, model, *, system, user, schema, name):
        FakeOpenAI.calls.append((name, user))
        if FakeOpenAI.down:
            raise VlmModelUnavailable("gpt: 503")
        if name == "standalone_question":
            return json.dumps(
                {"question": "Điều kiện học bổng loại giỏi là gì?"}, ensure_ascii=False
            )
        if name == "faq_choice":
            return json.dumps({"choice": FakeOpenAI.choice})
        return json.dumps({"status": "not_found", "points": []})


@pytest.fixture
def models(monkeypatch):
    embeddings = WordEmbeddings()
    FakeOpenAI.calls = []
    FakeOpenAI.down = False
    FakeOpenAI.choice = 1
    monkeypatch.setattr(settings, "openai_api_key", "sk-test")
    monkeypatch.setattr(settings, "openai_chat_models", "gpt-x")
    monkeypatch.setattr(settings, "faq_min_similarity", 0.6)
    monkeypatch.setattr(settings, "gemini_api_key", None)
    monkeypatch.setattr(pipeline, "_pools", {})
    monkeypatch.setattr(pipeline, "OpenAIChat", FakeOpenAI)
    monkeypatch.setattr(pipeline, "embedding_provider_from_settings", lambda s: embeddings)
    monkeypatch.setattr(faq_route, "embedding_provider_from_settings", lambda s: embeddings)
    return embeddings


async def test_a_conversation_keeps_its_messages_for_its_owner_only(api, models) -> None:
    client, _db = api
    student = await _token(client, RoleCode.STUDENT)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)

    created = await client.post(CONVERSATIONS, headers=student)
    assert created.status_code == 201, created.text
    conversation = created.json()
    assert conversation["title"] == "Hội thoại mới" and conversation["message_count"] == 0
    path = f"{CONVERSATIONS}/{conversation['id']}"

    question = "Học phí ngành Công nghệ thông tin của năm học này là bao nhiêu tiền một tín chỉ?"
    body = {"message": question, "conversation_id": conversation["id"]}
    reply = await client.post(CHAT, json=body, headers=student)
    assert reply.status_code == 200, reply.text
    answer = reply.json()
    # Nothing indexed: offered to the staff. The conversation is named after the first message.
    assert answer["handover"] is True and answer["source"] == "handover"
    assert answer["conversation_title"].startswith("Học phí ngành Công nghệ thông tin")
    assert len(answer["conversation_title"]) <= 61

    detail = (await client.get(path, headers=student)).json()
    assert detail["message_count"] == 2
    assert [(m["role"], m["content"]) for m in detail["messages"]] == [
        ("user", question),
        ("assistant", answer["answer"]),
    ]

    # Sending the same question again after a failure adds nothing.
    again = await client.post(CHAT, json={**body, "retry": True}, headers=student)
    assert again.json()["message_id"] == answer["message_id"]
    assert (await client.get(path, headers=student)).json()["message_count"] == 2

    # Another user cannot see, use or change it.
    assert (await client.get(path, headers=staff)).status_code == 404
    assert (await client.delete(path, headers=staff)).status_code == 404
    foreign = await client.post(CHAT, json=body, headers=staff)
    assert foreign.status_code == 404
    assert foreign.json()["detail"]["code"] == "conversation_not_found"
    assert (await client.get(CONVERSATIONS, headers=staff)).json()["items"] == []
    assert (await client.post(CHAT, json=body)).status_code == 401  # guest

    # Feedback on answers only, and it can be removed.
    feedback = f"{path}/messages/{answer['message_id']}/feedback"
    liked = await client.put(feedback, json={"feedback": "like"}, headers=student)
    assert liked.json()["feedback"] == "like"
    cleared = await client.put(feedback, json={"feedback": None}, headers=student)
    assert cleared.json()["feedback"] is None
    own = f"{path}/messages/{answer['user_message_id']}/feedback"
    refused = await client.put(own, json={"feedback": "like"}, headers=student)
    assert refused.status_code == 422
    missing = f"{path}/messages/{uuid.uuid4()}/feedback"
    assert (
        await client.put(missing, json={"feedback": "like"}, headers=student)
    ).status_code == 404

    renamed = await client.patch(path, json={"title": "  Học   phí "}, headers=student)
    assert renamed.json()["title"] == "Học phí"

    emptied = await client.delete(f"{path}/messages", headers=student)
    assert emptied.json()["message_count"] == 0
    assert (await client.get(path, headers=student)).json()["messages"] == []

    assert (await client.delete(path, headers=student)).status_code == 204
    assert (await client.get(path, headers=student)).status_code == 404


async def test_conversations_are_listed_newest_first_page_by_page(api, models) -> None:
    client, _db = api
    student = await _token(client, RoleCode.STUDENT)
    ids = []
    for index in range(3):
        created = await client.post(
            CONVERSATIONS, json={"title": f"Hội thoại {index}"}, headers=student
        )
        ids.append(created.json()["id"])
    # A new message moves the oldest conversation to the top.
    await client.post(
        CHAT, json={"message": "Xin chào", "conversation_id": ids[0]}, headers=student
    )

    first = (await client.get(f"{CONVERSATIONS}?limit=2", headers=student)).json()
    assert [item["id"] for item in first["items"]] == [ids[0], ids[2]]
    # A title given when creating is kept.
    assert first["items"][0]["title"] == "Hội thoại 0"
    second = await client.get(
        CONVERSATIONS, params={"limit": 2, "cursor": first["next_cursor"]}, headers=student
    )
    assert [item["id"] for item in second.json()["items"]] == [ids[1]]
    assert second.json()["next_cursor"] is None


async def test_the_faq_answers_before_rag_and_only_when_published(api, models) -> None:
    client, db = api
    admin = await _token(client)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    student = await _token(client, RoleCode.STUDENT)

    question = "Điều kiện nhận học bổng khuyến khích học tập là gì?"
    answer = "Điểm trung bình học kỳ từ 2,5 trở lên và điểm rèn luyện từ 65."
    body = {"question": f"  {question} ", "answer": answer}
    assert (await client.post(FAQS, json=body, headers=student)).status_code == 403
    created = await client.post(FAQS, json=body, headers=staff)
    assert created.status_code == 201, created.text
    faq = created.json()
    assert faq["question"] == question and faq["has_embedding"] is True
    # Read through the ORM, a vector is a list of numbers (not its text form).
    sessions = async_sessionmaker(db.engine, expire_on_commit=False)
    async with sessions() as session:
        stored = await session.get(Faq, uuid.UUID(faq["id"]))
    assert len(stored.embedding) == EMBEDDING_DIMENSIONS and isinstance(stored.embedding[0], float)
    path = f"{FAQS}/{faq['id']}"

    # Same question, other accents and punctuation: a duplicate.
    duplicate = await client.post(
        FAQS,
        json={"question": "dieu kien nhan hoc bong khuyen khich hoc tap la gi", "answer": "x"},
        headers=staff,
    )
    assert duplicate.status_code == 409 and duplicate.json()["detail"]["code"] == "faq_duplicate"

    # Public suggestions, for guests too.
    suggestions = (await client.get(f"{FAQS}/suggestions")).json()
    assert [item["question"] for item in suggestions] == [question]

    # Exact wording (accents ignored): the approved answer, no model at all.
    exact = await client.post(
        CHAT, json={"message": "DIEU KIEN NHAN HOC BONG KHUYEN KHICH HOC TAP LA GI?"}
    )
    data = exact.json()
    assert (data["answer"], data["source"], data["handover"]) == (answer, "faq", False)
    assert data["conversation_id"] is None
    [citation] = data["citations"]
    assert citation["title"] == "Câu hỏi thường gặp" and citation["source"] == question
    assert FakeOpenAI.calls == [] and models.calls == [(1, "document")]  # only saving the FAQ

    # Similar wording, confirmed by the model: the approved answer, not a written one.
    similar_question = "Điều kiện nhận học bổng khuyến khích là gì?"
    similar = await client.post(CHAT, json={"message": similar_question})
    assert similar.json()["source"] == "faq" and similar.json()["answer"] == answer
    assert [name for name, _user in FakeOpenAI.calls] == ["faq_choice"]
    # The model sees the answers: it judges whether they answer, not how alike the questions are.
    assert similar_question in FakeOpenAI.calls[0][1] and answer in FakeOpenAI.calls[0][1]
    assert models.calls == [(1, "document"), (1, "query")]

    # Close, but the model says it asks something else ("loại giỏi" / "loại xuất sắc"): RAG, never
    # the answer of the other question.
    FakeOpenAI.choice = 0
    other = await client.post(CHAT, json={"message": similar_question})
    assert other.json()["source"] == "handover" and other.json()["answer"] != answer
    # An invalid choice counts as none.
    FakeOpenAI.choice = 7
    invalid = await client.post(CHAT, json={"message": similar_question})
    assert invalid.json()["answer"] != answer
    FakeOpenAI.choice = 1

    # The model cannot be reached: no check, so no FAQ answer either.
    FakeOpenAI.down = True
    unchecked = await client.post(CHAT, json={"message": similar_question})
    assert unchecked.json()["answer"] != answer
    FakeOpenAI.down = False

    listed = (await client.get(FAQS, params={"q": "hoc bong"}, headers=staff)).json()
    assert [item["id"] for item in listed] == [faq["id"]] and listed[0]["use_count"] == 2

    # Unpublished: no suggestion, no match; the question goes to RAG.
    hidden = await client.patch(path, json={"is_published": False}, headers=staff)
    assert hidden.json()["is_published"] is False and hidden.json()["has_embedding"] is True
    assert (await client.get(f"{FAQS}/suggestions")).json() == []
    after = await client.post(CHAT, json={"message": question})
    assert after.json()["source"] == "handover"

    # Editing the question makes a new vector; deleting is ADMIN only.
    calls = len(models.calls)
    await client.patch(
        path, json={"question": "Mức học bổng khuyến khích là bao nhiêu?"}, headers=staff
    )
    assert models.calls[calls] == (1, "document")
    assert (await client.delete(path, headers=staff)).status_code == 403
    assert (await client.delete(path, headers=admin)).status_code == 204
    assert (await client.get(FAQS, headers=staff)).json() == []


async def test_a_follow_up_is_rewritten_from_the_earlier_messages(api, models) -> None:
    client, _db = api
    student = await _token(client, RoleCode.STUDENT)
    await client.post(
        FAQS,
        json={"question": "Điều kiện học bổng loại giỏi là gì?", "answer": "GPA từ 3,2."},
        headers=await _token(client),
    )
    conversation = (await client.post(CONVERSATIONS, headers=student)).json()["id"]
    body = {"conversation_id": conversation}
    await client.post(
        CHAT, json={**body, "message": "Điều kiện học bổng loại xuất sắc?"}, headers=student
    )
    assert [name for name, _user in FakeOpenAI.calls if name == "standalone_question"] == []

    follow_up = await client.post(CHAT, json={**body, "message": "Thế loại giỏi?"}, headers=student)
    # The rewritten question matches the FAQ word for word: no check needed.
    assert follow_up.json()["source"] == "faq" and follow_up.json()["answer"] == "GPA từ 3,2."
    rewrites = [user for name, user in FakeOpenAI.calls if name == "standalone_question"]
    assert len(rewrites) == 1
    assert "Điều kiện học bổng loại xuất sắc?" in rewrites[0] and "Thế loại giỏi?" in rewrites[0]

    # The model is down: the turn is still answered and saved, with the question as written.
    FakeOpenAI.down = True
    down = await client.post(CHAT, json={**body, "message": "Còn loại khá?"}, headers=student)
    assert down.status_code == 200 and down.json()["handover"] is True
    detail = (await client.get(f"{CONVERSATIONS}/{conversation}", headers=student)).json()
    assert detail["message_count"] == 6
