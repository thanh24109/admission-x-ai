from fastapi.testclient import TestClient

from app.api import deps
from app.core.config import settings
from app.main import app

client = TestClient(app)


def test_chat_returns_safe_stub(monkeypatch) -> None:
    # No database and no model keys: the deterministic scaffold, nothing is called or saved.
    monkeypatch.setattr(settings, "openai_api_key", None)

    async def no_database():
        return None

    app.dependency_overrides[deps.get_session_factory] = no_database
    try:
        response = client.post("/api/v1/chat", json={"message": "Học phí ngành CNTT là bao nhiêu?"})
    finally:
        app.dependency_overrides.pop(deps.get_session_factory, None)
    assert response.status_code == 200
    body = response.json()
    assert "answer" in body
    assert body["handover"] is True
    assert body["conversation_id"] is None and body["message_id"] is None


def test_a_guest_cannot_save_into_a_conversation() -> None:
    response = client.post(
        "/api/v1/chat",
        json={"message": "Câu hỏi", "conversation_id": "00000000-0000-0000-0000-000000000000"},
    )
    assert response.status_code == 401


def test_conversations_and_faq_management_need_a_token() -> None:
    assert client.get("/api/v1/conversations").status_code == 401
    assert client.post("/api/v1/conversations").status_code == 401
    assert client.get("/api/v1/faqs").status_code == 401
    assert (
        client.post("/api/v1/faqs", json={"question": "Câu hỏi?", "answer": "x"}).status_code == 401
    )
