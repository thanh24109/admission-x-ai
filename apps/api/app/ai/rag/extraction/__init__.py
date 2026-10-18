"""Phase 2 Task 2.2: Deterministic PDF & Table Extraction Pipeline."""

from __future__ import annotations

from app.ai.rag.extraction.models import (
    BlockType,
    ExtractedPage,
    ExtractedTable,
    ExtractedTableCell,
    ExtractedTextBlock,
    ExtractionDocumentResult,
    ExtractionIssue,
    ExtractionStatus,
    ExtractionSummary,
)
from app.ai.rag.extraction.parser import BasePdfParser, PdfPlumberParser, PyMuPDFParser
from app.ai.rag.extraction.pipeline import ExtractionPipeline
from app.ai.rag.extraction.provenance import (
    SecurityPathViolation,
    load_candidate_documents,
    resolve_contained_pdf_path,
    verify_source_pdf_bytes,
)

__all__ = [
    "BasePdfParser",
    "BlockType",
    "ExtractedPage",
    "ExtractedTable",
    "ExtractedTableCell",
    "ExtractedTextBlock",
    "ExtractionDocumentResult",
    "ExtractionIssue",
    "ExtractionPipeline",
    "ExtractionStatus",
    "ExtractionSummary",
    "PdfPlumberParser",
    "PyMuPDFParser",
    "SecurityPathViolation",
    "load_candidate_documents",
    "resolve_contained_pdf_path",
    "verify_source_pdf_bytes",
]
