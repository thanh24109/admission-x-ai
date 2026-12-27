"""One Gemini `generateContent` call over HTTP (REST API v1beta), with JSON output.

The REST API is used through httpx (already a dependency) instead of the `google-genai` SDK:
the SDK pins `websockets<17`, older than what uvicorn uses here, and the one endpoint we need is
small. HTTP errors are mapped to the errors of `app.ai.vlm.pool`, so the pool can switch models.

The key goes in the `x-goog-api-key` header, never in the URL. Error messages are ours (status
and Gemini's error status), never the prompt, the image or the reply.
"""

from __future__ import annotations

import base64
import json
import re
import time
from typing import Any, Self

import httpx

from app.ai.vlm.pool import (
    ImagePart,
    VlmAuthError,
    VlmModelUnavailable,
    VlmQuotaExceeded,
    VlmRejected,
)

DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
_RETRY_DELAY = re.compile(r"^(\d+(?:\.\d+)?)s$")
# Finish reasons that mean Gemini refused or cut the answer.
_REFUSED = {"SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "OTHER"}


class GeminiClient:
    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = 180.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        if not api_key:
            raise VlmAuthError("Chưa cấu hình GEMINI_API_KEY.")
        self._http = httpx.AsyncClient(
            base_url=base_url.rstrip("/"),
            headers={"x-goog-api-key": api_key, "content-type": "application/json"},
            timeout=httpx.Timeout(timeout, connect=15.0),
            transport=transport,
        )
        # Token use summed over the calls of this client (usageMetadata), for the chat trace.
        self.total_prompt_tokens: int = 0
        self.total_completion_tokens: int = 0
        self.total_tokens: int = 0
        self.total_latency_ms: int = 0

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        await self._http.aclose()

    async def generate_json(
        self,
        model: str,
        *,
        system: str,
        prompt: str,
        schema: dict[str, Any],
        image: ImagePart | None = None,
    ) -> str:
        """The JSON text Gemini returns for a prompt and optional image (not parsed here)."""
        parts: list[dict[str, Any]] = [{"text": prompt}]
        if image is not None:
            data = base64.b64encode(image.data).decode("ascii")
            parts.insert(0, {"inline_data": {"mime_type": image.mime_type, "data": data}})
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {
                "temperature": 0,
                "responseMimeType": "application/json",
                "responseSchema": schema,
            },
        }
        start = time.perf_counter()
        try:
            response = await self._http.post(f"/models/{model}:generateContent", json=body)
        except httpx.TimeoutException as exc:
            raise VlmModelUnavailable(f"{model}: hết thời gian chờ") from exc
        except httpx.HTTPError as exc:
            raise VlmModelUnavailable(f"{model}: lỗi kết nối ({type(exc).__name__})") from exc
        finally:
            self.total_latency_ms += int((time.perf_counter() - start) * 1000)
        if response.status_code != 200:
            raise _error_for(model, response)
        self._count(response)
        return _reply_text(model, response)

    def _count(self, response: httpx.Response) -> None:
        try:
            usage = response.json().get("usageMetadata") or {}
        except (ValueError, AttributeError):
            return
        prompt = int(usage.get("promptTokenCount") or 0)
        completion = int(usage.get("candidatesTokenCount") or 0) + int(
            usage.get("thoughtsTokenCount") or 0
        )
        self.total_prompt_tokens += prompt
        self.total_completion_tokens += completion
        self.total_tokens += int(usage.get("totalTokenCount") or prompt + completion)


def _error_body(response: httpx.Response) -> dict[str, Any]:
    try:
        error = response.json().get("error", {})
    except (ValueError, AttributeError):
        return {}
    return error if isinstance(error, dict) else {}


def retry_delay(response: httpx.Response, error: dict[str, Any]) -> float | None:
    """Seconds to wait from google.rpc.RetryInfo ("37s") or a Retry-After header."""
    for detail in error.get("details") or []:
        if isinstance(detail, dict) and "retryDelay" in detail:
            match = _RETRY_DELAY.match(str(detail["retryDelay"]))
            if match:
                return float(match.group(1))
    header = response.headers.get("retry-after")
    if header and header.strip().isdigit():
        return float(header.strip())
    return None


def _error_for(model: str, response: httpx.Response) -> Exception:
    error = _error_body(response)
    status = str(error.get("status") or "")
    code = response.status_code
    reasons = {
        str(detail.get("reason"))
        for detail in error.get("details") or []
        if isinstance(detail, dict) and detail.get("reason")
    }
    label = f"{model}: HTTP {code}{f' {status}' if status else ''}"
    if code == 429 or status == "RESOURCE_EXHAUSTED":
        return VlmQuotaExceeded(label, retry_after=retry_delay(response, error))
    if code in (401, 403) or "API_KEY_INVALID" in reasons or status == "FAILED_PRECONDITION":
        return VlmAuthError(label)
    if code == 404:
        return VlmModelUnavailable(label, missing=True)
    if code >= 500 or code == 408:
        return VlmModelUnavailable(label)
    return VlmRejected(label)


def _reply_text(model: str, response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError as exc:
        raise VlmModelUnavailable(f"{model}: phản hồi không phải JSON") from exc
    feedback = payload.get("promptFeedback") or {}
    if feedback.get("blockReason"):
        raise VlmRejected(f"{model}: bị chặn ({feedback['blockReason']})")
    candidates = payload.get("candidates") or []
    if not candidates:
        raise VlmRejected(f"{model}: không có kết quả")
    candidate = candidates[0]
    finish = str(candidate.get("finishReason") or "")
    if finish in _REFUSED:
        raise VlmRejected(f"{model}: dừng ({finish})")
    parts = (candidate.get("content") or {}).get("parts") or []
    text = "".join(
        part.get("text", "") for part in parts if isinstance(part, dict) and not part.get("thought")
    )
    if not text.strip():
        raise VlmRejected(f"{model}: kết quả rỗng")
    # A reply cut at MAX_TOKENS is invalid JSON: the reader treats it as bad output.
    return text


def parse_json(text: str) -> Any:
    """JSON from a reply, tolerating a ```json fence around it."""
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = re.sub(r"^```(?:json)?\s*|\s*```$", "", stripped)
    return json.loads(stripped)
