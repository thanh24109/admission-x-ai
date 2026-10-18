"""Step H: Persistent, deterministic page-level caching and checkpoint resume.

Provides:
- Deterministic cache key generation based on source hash, page, DPI, engine, and model.
- Atomic file writes to prevent partial or corrupted cache files.
- Resuming interrupted runs without recomputing already processed pages.
- Forced invalidation flag.
"""

from __future__ import annotations

import hashlib
import json
import logging
from pathlib import Path

from app.ai.rag.ocr.models import OCRPageResult, TableBlock

logger = logging.getLogger(__name__)


def compute_page_cache_key(
    source_sha256: str,
    page_number: int,
    render_dpi: int,
    preprocessing_signature: str,
    ocr_engine_version: str,
    ocr_model_hash: str,
) -> str:
    """Compute deterministic SHA-256 cache key for a specific page processing profile."""
    content = (
        f"{source_sha256}:p{page_number}:dpi{render_dpi}:"
        f"prep_{preprocessing_signature}:eng_{ocr_engine_version}:mdl_{ocr_model_hash}"
    )
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


class OCRPageCache:
    """Filesystem-backed persistent cache for page-level OCR and table results."""

    def __init__(self, cache_dir: Path) -> None:
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _get_cache_path(self, cache_key: str) -> Path:
        return self.cache_dir / f"{cache_key}.json"

    def get(self, cache_key: str) -> tuple[OCRPageResult, list[TableBlock]] | None:
        """Retrieve cached OCR page result and tables if present and valid."""
        path = self._get_cache_path(cache_key)
        if not path.is_file():
            return None

        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)

            ocr_res = OCRPageResult.model_validate(data["ocr_result"])
            ocr_res.is_cached = True
            tables = [TableBlock.model_validate(t) for t in data.get("tables", [])]
            logger.debug("Cache hit for key %s", cache_key)
            return ocr_res, tables
        except (json.JSONDecodeError, OSError, ValueError, KeyError) as exc:
            logger.warning("Failed to deserialize cache for key %s (corrupt?): %s", cache_key, exc)
            return None

    def put(
        self,
        cache_key: str,
        ocr_result: OCRPageResult,
        tables: list[TableBlock],
    ) -> None:
        """Atomically persist OCR page result and tables to filesystem cache."""
        target_path = self._get_cache_path(cache_key)
        temp_path = self.cache_dir / f"{cache_key}.tmp.{hashlib.md5(str(target_path).encode()).hexdigest()[:8]}"

        payload = {
            "cache_key": cache_key,
            "ocr_result": ocr_result.model_dump(),
            "tables": [t.model_dump() for t in tables],
        }

        try:
            with open(temp_path, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)

            # Atomic replace
            temp_path.replace(target_path)
            logger.debug("Successfully saved cache key %s", cache_key)
        except (OSError, TypeError, ValueError) as exc:
            logger.warning("Failed to write cache for key %s: %s", cache_key, exc)
            if temp_path.exists():
                try:
                    temp_path.unlink()
                except OSError:
                    pass
