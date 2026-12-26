"""The BGE-M3 embedding provider (fake model) and the OpenAI chat client over a mock transport."""

from __future__ import annotations

import json

import httpx
import pytest

from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import VlmAuthError, VlmModelUnavailable, VlmQuotaExceeded

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class _FakeTokenizer:
    def __call__(self, texts, **kwargs):
        import torch

        # One "token" per text whose value is the text length: the fake model reads it back.
        return {"input_ids": torch.tensor([[float(len(t))] for t in texts])}


class _FakeNetwork:
    def __call__(self, input_ids):
        import torch

        hidden = torch.cat([input_ids, torch.ones_like(input_ids)], dim=-1).unsqueeze(1)
        return type("Out", (), {"last_hidden_state": hidden})()


async def test_bge_m3_keeps_the_order_and_normalizes(monkeypatch) -> None:
    import math

    import torch

    from app.ai.embeddings import bge_m3

    monkeypatch.setitem(bge_m3._loaded, "fake/bge", (torch, _FakeTokenizer(), _FakeNetwork()))
    provider = bge_m3.BgeM3Embeddings("fake/bge", batch_size=1)
    vectors = await provider.embed(["abc", "a"])
    assert vectors[0] == pytest.approx([3 / math.sqrt(10), 1 / math.sqrt(10)])
    assert vectors[1] == pytest.approx([1 / math.sqrt(2), 1 / math.sqrt(2)])
    assert provider.name == "local" and provider.dimensions == 1024
    assert await provider.embed([]) == []


async def test_bge_m3_missing_model_is_not_configured(monkeypatch) -> None:
    from app.ai.embeddings import EmbeddingAuthError, EmbeddingModelMissing
    from app.ai.embeddings.bge_m3 import BgeM3Embeddings

    provider = BgeM3Embeddings("no-such-org/no-such-model-xyz")
    with pytest.raises(EmbeddingModelMissing) as error:
        await provider.embed(["a"])
    assert isinstance(error.value, EmbeddingAuthError)


def _chat(handler) -> OpenAIChat:
    return OpenAIChat("sk-test", transport=httpx.MockTransport(handler))


async def test_chat_asks_for_a_strict_json_schema() -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"ok": true}'}}]})

    async with _chat(handler) as chat:
        text = await chat.generate_json(
            "gpt-x", system="s", user="u", schema={"type": "object"}, name="answer"
        )
    assert text == '{"ok": true}'
    body = seen["body"]
    assert body["response_format"]["json_schema"]["strict"] is True
    assert "temperature" not in body
    assert [m["role"] for m in body["messages"]] == ["system", "user"]


@pytest.mark.parametrize(
    ("status", "body", "error"),
    [
        (429, {"error": {"code": "rate_limit_exceeded"}}, VlmQuotaExceeded),
        (429, {"error": {"code": "insufficient_quota"}}, VlmAuthError),
        (404, {"error": {"code": "model_not_found"}}, VlmModelUnavailable),
        (401, {"error": {"code": "invalid_api_key"}}, VlmAuthError),
        (503, {}, VlmModelUnavailable),
    ],
)
async def test_chat_maps_openai_errors_for_the_model_pool(status, body, error) -> None:
    async with _chat(lambda request: httpx.Response(status, json=body)) as chat:
        with pytest.raises(error) as raised:
            await chat.generate_json("gpt-x", system="s", user="u", schema={}, name="a")
    assert "sk-test" not in raised.value.message
