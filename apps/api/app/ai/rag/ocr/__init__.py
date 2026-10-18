"""Phase 2 Task 2.2.1 Lightweight Hybrid OCR and Markdown Export Package.

Exposes canonical models, engine adapters, caching, and pipeline coordination.
"""

from __future__ import annotations

from app.ai.rag.ocr.engine import (
    MockOCRProvider,
    OCRProvider,
    RapidOCRProvider,
)
from app.ai.rag.ocr.models import (
    CanonicalDocument,
    CanonicalPage,
    ContentBlock,
    ContentBlockType,
    OCRConfig,
    OCRPageResult,
    OCRQualityReport,
    OCRRegion,
    PageClassification,
    TableBlock,
    TableCell,
    TableReviewStatus,
)
from app.ai.rag.ocr.pipeline import OCRPipelineCoordinator

__all__ = [
    "CanonicalDocument",
    "CanonicalPage",
    "ContentBlock",
    "ContentBlockType",
    "MockOCRProvider",
    "OCRConfig",
    "OCRPageResult",
    "OCRPipelineCoordinator",
    "OCRProvider",
    "OCRQualityReport",
    "OCRRegion",
    "PageClassification",
    "RapidOCRProvider",
    "TableBlock",
    "TableCell",
    "TableReviewStatus",
]
