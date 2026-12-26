"""Embeddings of the RAG index: BGE-M3 on this machine (decision of 2026-12-26, replacing OpenAI).

Every chunk stores provider, model and dimensions, and retrieval only compares a question with
chunks of the same model, so changing EMBEDDING_MODEL means indexing the documents again.
"""

from app.ai.embeddings.base import (
    EmbeddingAuthError,
    EmbeddingError,
    EmbeddingProvider,
    EmbeddingQuotaExceeded,
    EmbeddingUnavailable,
)
from app.ai.embeddings.bge_m3 import EmbeddingModelMissing, warm_up
from app.ai.embeddings.factory import embedding_provider_from_settings

__all__ = [
    "EmbeddingAuthError",
    "EmbeddingError",
    "EmbeddingModelMissing",
    "EmbeddingProvider",
    "EmbeddingQuotaExceeded",
    "EmbeddingUnavailable",
    "embedding_provider_from_settings",
    "warm_up",
]
