"""AI summary of the article editor: service over a mocked Gemini, and the route's access rules."""

from __future__ import annotations

import json
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

from app.ai.vlm.gemini import GeminiClient
from app.ai.vlm.pool import AllModelsBusy, VlmRejected
from app.api import deps
from app.main import app
from app.schemas.article import ArticleSummaryOut
from app.services import article_summary_service as service

URL = "/api/v1/articles/summary"
CONTENT = "Sáng 5/12, hơn 600 sinh viên EPU tham gia ngày hội hiến máu tại Cơ sở 1. " * 3
SETTINGS = SimpleNamespace(gemini_api_key="k", vlm_models=["m1", "m2"])


pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture(autouse=True)
def _fresh_pool(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(service, "_pool", None)


def _reply(text: str) -> httpx.Response:
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": text}]}}]})


def _client(handler) -> GeminiClient:
    return GeminiClient("k", transport=httpx.MockTransport(handler))


async def _summarize(handler) -> ArticleSummaryOut:
    return await service.summarize(SETTINGS, title="T", content=CONTENT, client=_client(handler))


async def test_falls_back_to_the_next_model_and_sends_text_only() -> None:
    bodies: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "/m1:" in str(request.url):
            return httpx.Response(429, json={})
        bodies.append(json.loads(request.content))
        return _reply('{"summary": "  Hơn 600 sinh viên\\n hiến máu. "}')

    result = await _summarize(handler)
    assert (result.summary, result.model) == ("Hơn 600 sinh viên hiến máu.", "m2")
    parts = bodies[0]["contents"][0]["parts"]
    assert [list(part) for part in parts] == [["text"]]
    assert "600 sinh viên" in parts[0]["text"]


def test_fast_models_go_first() -> None:
    settings = SimpleNamespace(vlm_models=["flash", "pro", "flash-lite"])
    assert service._model_pool(settings).models == ["flash-lite", "flash", "pro"]


async def test_all_models_over_quota() -> None:
    with pytest.raises(AllModelsBusy):
        await _summarize(lambda _: httpx.Response(429, json={}))


@pytest.mark.parametrize("text", ["not json", "[]", '{"other": 1}', '{"summary": " "}'])
async def test_unusable_reply_is_rejected(text: str) -> None:
    with pytest.raises(VlmRejected):
        await _summarize(lambda _: _reply(text))


async def test_long_summary_is_cut_at_a_word() -> None:
    result = await _summarize(lambda _: _reply(json.dumps({"summary": "sinh viên " * 200})))
    assert len(result.summary) <= service.MAX_SUMMARY_CHARS + 1
    assert result.summary.endswith("…")


async def test_without_a_key() -> None:
    settings = SimpleNamespace(gemini_api_key=None, vlm_models=["m1"])
    with pytest.raises(service.SummaryNotConfigured):
        await service.summarize(settings, title="", content=CONTENT)


@pytest.fixture
def as_role():
    def login(role: str) -> TestClient:
        user = SimpleNamespace(role=SimpleNamespace(code=role))
        app.dependency_overrides[deps.get_current_user] = lambda: user
        return TestClient(app)

    yield login
    app.dependency_overrides.pop(deps.get_current_user, None)


@pytest.mark.parametrize(
    ("role", "expected"),
    [
        ("ADMIN", 200),
        ("STUDENT_AFFAIRS", 200),
        ("ACADEMIC_STAFF", 403),
        ("IT_SUPPORT", 403),
        ("STUDENT", 403),
    ],
)
def test_route_roles(as_role, monkeypatch, role: str, expected: int) -> None:
    async def fake(*_args, **_kwargs) -> ArticleSummaryOut:
        return ArticleSummaryOut(summary="Tóm tắt", model="m1")

    monkeypatch.setattr(service, "summarize", fake)
    assert as_role(role).post(URL, json={"content": CONTENT}).status_code == expected


def test_route_needs_a_login_and_enough_text(as_role) -> None:
    assert TestClient(app).post(URL, json={"content": CONTENT}).status_code == 401
    assert as_role("ADMIN").post(URL, json={"content": "ngắn"}).status_code == 422


@pytest.mark.parametrize(
    ("error", "status", "code"),
    [
        (service.SummaryNotConfigured(), 503, "gemini_not_configured"),
        (AllModelsBusy(5), 503, "gemini_busy"),
        (VlmRejected("x"), 502, "gemini_rejected"),
    ],
    ids=["no-key", "busy", "rejected"],
)
def test_route_errors(as_role, monkeypatch, error, status: int, code: str) -> None:
    async def fail(*_args, **_kwargs):
        raise error

    monkeypatch.setattr(service, "summarize", fail)
    response = as_role("ADMIN").post(URL, json={"content": CONTENT})
    assert (response.status_code, response.json()["detail"]["code"]) == (status, code)
