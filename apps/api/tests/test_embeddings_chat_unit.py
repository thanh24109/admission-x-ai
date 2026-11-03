"""Embedding providers and the OpenAI chat client over a mock transport (no network)."""

from __future__ import annotations

import json

import httpx
import pytest

from app.ai.embeddings import EmbeddingAuthError, EmbeddingQuotaExceeded
from app.ai.embeddings.openai import OpenAIEmbeddings
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import VlmAuthError, VlmModelUnavailable, VlmQuotaExceeded

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def test_openai_embeddings_send_the_dimensions_and_keep_the_order() -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers["authorization"]
        seen["body"] = json.loads(request.content)
        data = [{"index": 1, "embedding": [0.0, 1.0]}, {"index": 0, "embedding": [1.0, 0.0]}]
        return httpx.Response(200, json={"data": data})

    provider = OpenAIEmbeddings("sk-test", dimensions=2, transport=httpx.MockTransport(handler))
    assert await provider.embed(["a", "b"]) == [[1.0, 0.0], [0.0, 1.0]]
    await provider.aclose()
    assert seen["auth"] == "Bearer sk-test"
    assert seen["body"] == {"model": "text-embedding-3-small", "input": ["a", "b"], "dimensions": 2}


async def test_embedding_errors_and_missing_keys() -> None:
    with pytest.raises(EmbeddingAuthError):
        OpenAIEmbeddings(None)
    provider = OpenAIEmbeddings(
        "sk-test",
        transport=httpx.MockTransport(
            lambda r: httpx.Response(429, headers={"retry-after": "20"}, json={})
        ),
    )
    with pytest.raises(EmbeddingQuotaExceeded) as quota:
        await provider.embed(["a"])
    assert quota.value.retry_after == 20
    await provider.aclose()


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
