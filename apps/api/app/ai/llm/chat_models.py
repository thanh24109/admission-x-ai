"""The answer models of the chat: OpenAI and Gemini behind one `generate_json` (PLAN.md R3).

The ModelPool walks `settings.chat_models` (OpenAI then Gemini by default, CHAT_MODEL_ORDER) and
calls `ChatModels.generate_json(model, …)`, which sends the call to the provider of that model:
names starting with "gemini" go to Gemini, the others to OpenAI. A provider without a key is
not in the list, so it is never called. Tool calling (the academic agent) stays on OpenAI.

Token use and latency are summed over both clients for the turn's trace.
"""

from __future__ import annotations

from typing import Any, Self

from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.gemini import GeminiClient
from app.ai.vlm.pool import VlmModelUnavailable

# JSON Schema keywords Gemini's responseSchema (an OpenAPI subset) does not take.
_GEMINI_UNSUPPORTED = {"additionalProperties", "$schema", "strict"}


def is_gemini(model: str) -> bool:
    return model.lower().startswith("gemini")


def gemini_schema(schema: Any) -> Any:
    """The schema without the keywords Gemini rejects (strictness is then checked by us)."""
    if isinstance(schema, dict):
        return {
            key: gemini_schema(value)
            for key, value in schema.items()
            if key not in _GEMINI_UNSUPPORTED
        }
    if isinstance(schema, list):
        return [gemini_schema(item) for item in schema]
    return schema


class ChatModels:
    def __init__(self, openai: OpenAIChat | None, gemini: GeminiClient | None) -> None:
        self.openai = openai
        self.gemini = gemini

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        for client in (self.openai, self.gemini):
            if client is not None:
                await client.aclose()

    async def generate_json(
        self, model: str, *, system: str, user: str, schema: dict[str, Any], name: str
    ) -> str:
        if is_gemini(model):
            if self.gemini is None:
                raise VlmModelUnavailable(f"{model}: chưa cấu hình GEMINI_API_KEY", missing=True)
            return await self.gemini.generate_json(
                model, system=system, prompt=user, schema=gemini_schema(schema)
            )
        if self.openai is None:
            raise VlmModelUnavailable(f"{model}: chưa cấu hình OPENAI_API_KEY", missing=True)
        return await self.openai.generate_json(
            model, system=system, user=user, schema=schema, name=name
        )

    def _total(self, attribute: str) -> int:
        return sum(
            int(getattr(client, attribute, 0) or 0)
            for client in (self.openai, self.gemini)
            if client is not None
        )

    @property
    def total_prompt_tokens(self) -> int:
        return self._total("total_prompt_tokens")

    @property
    def total_completion_tokens(self) -> int:
        return self._total("total_completion_tokens")

    @property
    def total_tokens(self) -> int:
        return self._total("total_tokens")

    @property
    def total_latency_ms(self) -> int:
        return self._total("total_latency_ms")
