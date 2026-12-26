"""Builds the embedding provider: BGE-M3 on this machine (1024 dimensions, no key)."""

from __future__ import annotations

from app.ai.embeddings.base import EmbeddingProvider
from app.ai.embeddings.bge_m3 import BgeM3Embeddings
from app.core.config import Settings


def embedding_provider_from_settings(settings: Settings) -> EmbeddingProvider:
    """Cheap to build: the model itself is loaded once per process, on first use."""
    return BgeM3Embeddings(
        settings.embedding_model,
        max_length=settings.embedding_max_length,
        batch_size=settings.embedding_batch_size,
        allow_download=settings.embedding_allow_download,
    )
