"""One OpenAI chat completion with a strict JSON schema (`POST /v1/chat/completions`).

Errors are mapped to those of `app.ai.vlm.pool` so the same ModelPool walks OPENAI_CHAT_MODELS:
429 rests a model, 404 (unknown model) and 5xx skip it, 401/403 stop. No temperature is sent:
some models only accept the default. The key goes in the Authorization header only.
"""

from __future__ import annotations

import time
from typing import Any, Self

import httpx

from app.ai.vlm.pool import VlmAuthError, VlmModelUnavailable, VlmQuotaExceeded, VlmRejected


class OpenAIChat:
    def __init__(
        self,
        api_key: str | None,
        *,
        base_url: str = "https://api.openai.com/v1",
        timeout: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        if not api_key:
            raise VlmAuthError("Chưa cấu hình OPENAI_API_KEY.")
        self._http = httpx.AsyncClient(
            base_url=base_url.rstrip("/"),
            headers={"authorization": f"Bearer {api_key}"},
            timeout=httpx.Timeout(timeout, connect=15.0),
            transport=transport,
        )
        self.last_prompt_tokens: int = 0
        self.last_completion_tokens: int = 0
        self.last_total_tokens: int = 0
        self.last_latency_ms: int = 0

        self.total_prompt_tokens: int = 0
        self.total_completion_tokens: int = 0
        self.total_tokens: int = 0
        self.total_latency_ms: int = 0

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        await self._http.aclose()

    async def aclose(self) -> None:
        await self._http.aclose()

    async def generate_json(
        self, model: str, *, system: str, user: str, schema: dict[str, Any], name: str
    ) -> str:
        body = {
            "model": model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": name, "schema": schema, "strict": True},
            },
        }
        start = time.perf_counter()
        try:
            response = await self._http.post("/chat/completions", json=body)
        except httpx.TimeoutException as exc:
            raise VlmModelUnavailable(f"{model}: hết thời gian chờ") from exc
        except httpx.HTTPError as exc:
            raise VlmModelUnavailable(f"{model}: lỗi kết nối ({type(exc).__name__})") from exc
        finally:
            call_ms = int((time.perf_counter() - start) * 1000)
            self.last_latency_ms = call_ms
            self.total_latency_ms += call_ms

        if response.status_code != 200:
            raise _error_for(model, response)
        try:
            res_data = response.json()
            choice = res_data["choices"][0]
        except (ValueError, KeyError, IndexError) as exc:
            raise VlmModelUnavailable(f"{model}: phản hồi không hợp lệ") from exc

        usage = res_data.get("usage") or {}
        p = int(usage.get("prompt_tokens") or 0)
        c = int(usage.get("completion_tokens") or 0)
        t = int(usage.get("total_tokens") or (p + c))
        self.last_prompt_tokens = p
        self.last_completion_tokens = c
        self.last_total_tokens = t
        self.total_prompt_tokens += p
        self.total_completion_tokens += c
        self.total_tokens += t

        message = choice.get("message") or {}
        if message.get("refusal"):
            raise VlmRejected(f"{model}: từ chối trả lời")
        content = message.get("content") or ""
        if not content.strip():
            raise VlmRejected(f"{model}: kết quả rỗng")
        return content

    async def generate_with_tools(
        self,
        model: str,
        *,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None = None,
        tool_choice: str | dict[str, Any] = "auto",
    ) -> tuple[str | None, list[dict[str, Any]]]:
        body: dict[str, Any] = {
            "model": model,
            "messages": messages,
        }
        if tools:
            body["tools"] = tools
            body["tool_choice"] = tool_choice
        start = time.perf_counter()
        try:
            response = await self._http.post("/chat/completions", json=body)
        except httpx.TimeoutException as exc:
            raise VlmModelUnavailable(f"{model}: hết thời gian chờ") from exc
        except httpx.HTTPError as exc:
            raise VlmModelUnavailable(f"{model}: lỗi kết nối ({type(exc).__name__})") from exc
        finally:
            call_ms = int((time.perf_counter() - start) * 1000)
            self.last_latency_ms = call_ms
            self.total_latency_ms += call_ms

        if response.status_code != 200:
            raise _error_for(model, response)
        try:
            res_data = response.json()
            choice = res_data["choices"][0]
        except (ValueError, KeyError, IndexError) as exc:
            raise VlmModelUnavailable(f"{model}: phản hồi không hợp lệ") from exc

        usage = res_data.get("usage") or {}
        p = int(usage.get("prompt_tokens") or 0)
        c = int(usage.get("completion_tokens") or 0)
        t = int(usage.get("total_tokens") or (p + c))
        self.last_prompt_tokens = p
        self.last_completion_tokens = c
        self.last_total_tokens = t
        self.total_prompt_tokens += p
        self.total_completion_tokens += c
        self.total_tokens += t

        message = choice.get("message") or {}
        if message.get("refusal"):
            raise VlmRejected(f"{model}: từ chối trả lời")
        content = message.get("content")
        tool_calls = message.get("tool_calls") or []
        return content, tool_calls


def _error_for(model: str, response: httpx.Response) -> Exception:
    try:
        error = response.json().get("error") or {}
    except (ValueError, AttributeError):
        error = {}
    code = str(error.get("code") or "")
    label = f"{model}: HTTP {response.status_code}{f' {code}' if code else ''}"
    status = response.status_code
    if status == 429 and code == "insufficient_quota":
        return VlmAuthError(f"{label} (tài khoản OpenAI hết hạn mức/chưa nạp tiền)")
    if status == 429:
        header = response.headers.get("retry-after", "")
        return VlmQuotaExceeded(label, retry_after=float(header) if header.isdigit() else None)
    if status in (401, 403):
        return VlmAuthError(label)
    if status == 404 or code == "model_not_found":
        return VlmModelUnavailable(label, missing=True)
    if status >= 500 or status == 408:
        return VlmModelUnavailable(label)
    return VlmRejected(label)
