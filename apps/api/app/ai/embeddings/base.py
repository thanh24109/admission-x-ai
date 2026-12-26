"""Interface and errors shared by the embedding providers."""

from __future__ import annotations

from typing import Literal, Protocol

Task = Literal["document", "query"]


class EmbeddingError(Exception):
    code = "embedding_error"

    def __init__(self, message: str = "") -> None:
        super().__init__(message or self.code)
        self.message = message or self.code


class EmbeddingAuthError(EmbeddingError):
    """The provider cannot be used at all (model missing, key missing or refused)."""

    code = "embedding_auth"


class EmbeddingQuotaExceeded(EmbeddingError):
    code = "embedding_quota"

    def __init__(self, message: str = "", retry_after: float | None = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


class EmbeddingUnavailable(EmbeddingError):
    """5xx, timeout, network: try again later."""

    code = "embedding_unavailable"


class EmbeddingProvider(Protocol):
    name: str  # "local" (BGE-M3)
    model: str
    dimensions: int

    async def embed(self, texts: list[str], task: Task = "document") -> list[list[float]]:
        """One vector per text, in order."""
        ...

    async def aclose(self) -> None: ...
