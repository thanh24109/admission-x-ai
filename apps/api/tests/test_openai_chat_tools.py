"""Unit tests for OpenAIChat tool calling (PLAN.md §Giai đoạn 2)."""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import VlmQuotaExceeded

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def test_generate_with_tools_emits_tool_calls() -> None:
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = json.loads(request.content)
        data = {
            "choices": [
                {
                    "finish_reason": "tool_calls",
                    "message": {
                        "role": "assistant",
                        "content": None,
                        "tool_calls": [
                            {
                                "id": "call_123",
                                "type": "function",
                                "function": {
                                    "name": "search_documents",
                                    "arguments": '{"query": "điều kiện tốt nghiệp"}',
                                },
                            }
                        ],
                    },
                }
            ],
            "usage": {"prompt_tokens": 150, "completion_tokens": 40, "total_tokens": 190},
        }
        return httpx.Response(200, json=data)

    chat = OpenAIChat("sk-test", transport=httpx.MockTransport(handler))
    tools = [
        {
            "type": "function",
            "function": {"name": "search_documents", "parameters": {}},
        }
    ]
    content, tool_calls = await chat.generate_with_tools(
        "gpt-4o-mini",
        messages=[{"role": "user", "content": "Điều kiện tốt nghiệp"}],
        tools=tools,
    )
    assert content is None
    assert len(tool_calls) == 1
    assert tool_calls[0]["id"] == "call_123"
    assert tool_calls[0]["function"]["name"] == "search_documents"
    assert chat.last_total_tokens == 190
    assert chat.total_tokens == 190

    await chat.aclose()


async def test_generate_with_tools_returns_final_text() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        data = {
            "choices": [
                {
                    "finish_reason": "stop",
                    "message": {
                        "role": "assistant",
                        "content": "Theo quy chế EPU, sinh viên cần tích lũy đủ 130 tín chỉ [1].",
                    },
                }
            ],
            "usage": {"prompt_tokens": 300, "completion_tokens": 60, "total_tokens": 360},
        }
        return httpx.Response(200, json=data)

    chat = OpenAIChat("sk-test", transport=httpx.MockTransport(handler))
    content, tool_calls = await chat.generate_with_tools(
        "gpt-4o-mini",
        messages=[{"role": "user", "content": "Tóm tắt"}],
    )
    assert "tích lũy đủ 130 tín chỉ" in (content or "")
    assert tool_calls == []
    assert chat.last_total_tokens == 360

    await chat.aclose()


async def test_generate_with_tools_handles_429_quota() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, headers={"retry-after": "10"}, json={"error": {"code": "rate_limit_exceeded"}})

    chat = OpenAIChat("sk-test", transport=httpx.MockTransport(handler))
    with pytest.raises(VlmQuotaExceeded) as exc:
        await chat.generate_with_tools(
            "gpt-4o-mini",
            messages=[{"role": "user", "content": "Test"}],
        )
    assert exc.value.retry_after == 10.0
    await chat.aclose()
