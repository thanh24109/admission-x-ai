"""Builds the embedding provider: OpenAI (OPENAI_EMBEDDING_MODEL, 1536 dimensions)."""

from __future__ import annotations

from app.ai.embeddings.base import EmbeddingProvider
from app.ai.embeddings.openai import OpenAIEmbeddings
from app.core.config import Settings
from app.db.models import EMBEDDING_DIMENSIONS


def embedding_provider_from_settings(settings: Settings) -> EmbeddingProvider:
    """Raises EmbeddingAuthError when OPENAI_API_KEY is missing."""
    return OpenAIEmbeddings(
        settings.openai_api_key,
        model=settings.openai_embedding_model,
        dimensions=EMBEDDING_DIMENSIONS,
        base_url=settings.openai_api_base,
        timeout=settings.openai_timeout_seconds,
    )
