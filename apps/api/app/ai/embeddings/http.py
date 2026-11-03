"""HTTP helpers shared by the OpenAI and Gemini embedding clients (errors without secrets)."""

from __future__ import annotations

import re

import httpx

from app.ai.embeddings.base import (
    EmbeddingAuthError,
    EmbeddingError,
    EmbeddingQuotaExceeded,
    EmbeddingUnavailable,
)

_SECONDS = re.compile(r"^(\d+(?:\.\d+)?)s?$")


def retry_after(response: httpx.Response) -> float | None:
    header = response.headers.get("retry-after", "").strip()
    match = _SECONDS.match(header)
    return float(match.group(1)) if match else None


def raise_for(provider: str, response: httpx.Response) -> None:
    if response.status_code == 200:
        return
    label = f"{provider}: HTTP {response.status_code}"
    if response.status_code == 429:
        raise EmbeddingQuotaExceeded(label, retry_after=retry_after(response))
    if response.status_code in (401, 403):
        raise EmbeddingAuthError(label)
    if response.status_code >= 500 or response.status_code == 408:
        raise EmbeddingUnavailable(label)
    raise EmbeddingError(label)


async def post(http: httpx.AsyncClient, provider: str, path: str, body: dict) -> dict:
    try:
        response = await http.post(path, json=body)
    except httpx.HTTPError as exc:
        raise EmbeddingUnavailable(f"{provider}: {type(exc).__name__}") from exc
    raise_for(provider, response)
    return response.json()
