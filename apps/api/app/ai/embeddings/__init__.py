"""Embeddings of the RAG index: OpenAI only (decision of 2026-11-03), behind a small interface.

Every chunk stores provider, model and dimensions, and retrieval only compares a question with
chunks of the same model, so changing OPENAI_EMBEDDING_MODEL means indexing the documents again.
"""

from app.ai.embeddings.base import (
    EmbeddingAuthError,
    EmbeddingError,
    EmbeddingProvider,
    EmbeddingQuotaExceeded,
    EmbeddingUnavailable,
)
from app.ai.embeddings.factory import embedding_provider_from_settings

__all__ = [
    "EmbeddingAuthError",
    "EmbeddingError",
    "EmbeddingProvider",
    "EmbeddingQuotaExceeded",
    "EmbeddingUnavailable",
    "embedding_provider_from_settings",
]
