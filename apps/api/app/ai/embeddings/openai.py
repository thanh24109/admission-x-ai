"""OpenAI embeddings (`POST /v1/embeddings`, text-embedding-3-small at 1536 dimensions)."""

from __future__ import annotations

import httpx

from app.ai.embeddings.base import EmbeddingAuthError, EmbeddingError, Task
from app.ai.embeddings.http import post

BATCH = 96


class OpenAIEmbeddings:
    name = "openai"

    def __init__(
        self,
        api_key: str | None,
        *,
        model: str = "text-embedding-3-small",
        dimensions: int = 1536,
        base_url: str = "https://api.openai.com/v1",
        timeout: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        if not api_key:
            raise EmbeddingAuthError("Chưa cấu hình OPENAI_API_KEY.")
        self.model = model
        self.dimensions = dimensions
        self._http = httpx.AsyncClient(
            base_url=base_url.rstrip("/"),
            headers={"authorization": f"Bearer {api_key}"},
            timeout=httpx.Timeout(timeout, connect=15.0),
            transport=transport,
        )

    async def embed(self, texts: list[str], task: Task = "document") -> list[list[float]]:
        vectors: list[list[float]] = []
        for start in range(0, len(texts), BATCH):
            batch = texts[start : start + BATCH]
            body = {"model": self.model, "input": batch, "dimensions": self.dimensions}
            data = await post(self._http, "openai", "/embeddings", body)
            rows = sorted(data.get("data", []), key=lambda row: row.get("index", 0))
            if len(rows) != len(batch):
                raise EmbeddingError("openai: số vector trả về không khớp")
            vectors.extend(row["embedding"] for row in rows)
        return vectors

    async def aclose(self) -> None:
        await self._http.aclose()
