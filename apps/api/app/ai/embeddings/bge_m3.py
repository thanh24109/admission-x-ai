"""BGE-M3 embeddings computed on this machine (docs/rag-epu/PLAN.md, decision of 2026-12-26).

Same model and pooling as crawldataepu chatbot/nhung.py, whose precomputed chunk vectors
(data/index/chunks.npy) are imported as they are: the [CLS] vector of the last hidden state,
L2-normalized, 1024 dimensions, the same for passages and questions. Nothing leaves the
machine and no key is needed.

The model (about 2.3 GB) is loaded once per process, on first use (`warm_up` loads it early),
from the local Hugging Face cache only (`EMBEDDING_ALLOW_DOWNLOAD` lets the first run download
it). Inference is CPU-bound, so it runs in a worker thread behind a lock: the event loop keeps
serving other requests and two questions never run the model at the same time.
"""

from __future__ import annotations

import asyncio
import logging
import os
import threading
from typing import Any

from app.ai.embeddings.base import (
    EmbeddingAuthError,
    EmbeddingError,
    EmbeddingUnavailable,
    Task,
)

logger = logging.getLogger(__name__)

PROVIDER = "local"
DEFAULT_MODEL = "BAAI/bge-m3"
DIMENSIONS = 1024

_lock = threading.Lock()
_loaded: dict[str, Any] = {}


class EmbeddingModelMissing(EmbeddingAuthError):
    """The model is not in the local cache (or cannot be loaded): retrying will not help."""

    code = "embedding_model_missing"


def _load(model: str, allow_download: bool) -> tuple[Any, Any, Any]:
    with _lock:
        if model in _loaded:
            return _loaded[model]
        os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
        if not allow_download:
            # local_files_only alone still lets the tokenizer ask the Hub about the model;
            # offline mode (read when huggingface_hub is imported) keeps it on this machine.
            os.environ.setdefault("HF_HUB_OFFLINE", "1")
        try:
            import torch
            from transformers import AutoModel, AutoTokenizer
        except ImportError as exc:  # pragma: no cover - depends on the environment
            raise EmbeddingModelMissing("torch/transformers chưa được cài.") from exc
        if not allow_download:
            # huggingface_hub may already be imported (Docling in the worker), so the variable
            # above came too late; its flag is what the download helpers check.
            import huggingface_hub.constants as hub

            hub.HF_HUB_OFFLINE = True
        try:
            tokenizer = AutoTokenizer.from_pretrained(model, local_files_only=not allow_download)
            network = AutoModel.from_pretrained(model, local_files_only=not allow_download)
        except OSError as exc:
            raise EmbeddingModelMissing(
                f"Không nạp được mô hình {model} từ bộ nhớ đệm Hugging Face."
            ) from exc
        network.eval()
        _loaded[model] = (torch, tokenizer, network)
        logger.info("Embedding model %s loaded", model)
        return _loaded[model]


class BgeM3Embeddings:
    name = PROVIDER
    dimensions = DIMENSIONS

    def __init__(
        self,
        model: str = DEFAULT_MODEL,
        *,
        max_length: int = 2048,
        batch_size: int = 8,
        allow_download: bool = False,
    ) -> None:
        self.model = model
        self.max_length = max_length
        self.batch_size = batch_size
        self.allow_download = allow_download

    def _embed_sync(self, texts: list[str]) -> list[list[float]]:
        torch, tokenizer, network = _load(self.model, self.allow_download)
        # Shortest first: less padding per batch (as crawldataepu does).
        order = sorted(range(len(texts)), key=lambda i: len(texts[i]))
        out: list[list[float]] = [[] for _ in texts]
        with _lock, torch.inference_mode():
            for start in range(0, len(order), self.batch_size):
                batch = order[start : start + self.batch_size]
                encoded = tokenizer(
                    [texts[i] for i in batch],
                    padding=True,
                    truncation=True,
                    max_length=self.max_length,
                    return_tensors="pt",
                )
                cls = network(**encoded).last_hidden_state[:, 0].float()
                vectors = torch.nn.functional.normalize(cls, dim=-1).tolist()
                for i, vector in zip(batch, vectors, strict=True):
                    out[i] = vector
        return out

    async def embed(self, texts: list[str], task: Task = "document") -> list[list[float]]:
        """One vector per text, in order. BGE-M3 needs no query/passage prefix."""
        if not texts:
            return []
        try:
            return await asyncio.to_thread(self._embed_sync, texts)
        except EmbeddingError:
            raise
        except (RuntimeError, ValueError) as exc:
            raise EmbeddingUnavailable(f"{self.model}: {type(exc).__name__}") from exc

    async def aclose(self) -> None:
        """Nothing to close: the model stays loaded for the next caller."""


async def warm_up(provider: BgeM3Embeddings) -> None:
    """Load the model now (API startup), so the first question does not wait for it."""
    try:
        await asyncio.to_thread(_load, provider.model, provider.allow_download)
    except EmbeddingError as exc:
        logger.warning("Embedding model not loaded at startup: %s", exc.message)
