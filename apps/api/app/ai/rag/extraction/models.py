"""Canonical data models for Phase 2 Task 2.2 PDF Extraction Pipeline.

Follows specifications defined in:
- docs/ai/phase-2/data-contracts.md (ExtractedPage, ExtractedTable, ExtractedTextBlock)
- docs/ai/phase-2/implementation-plan.md (Task 2.2 extraction contracts)

Invariants:
- page_number >= 1 (1-based index).
- Deterministic IDs across runs.
- Extraction status is never confused with source approval status.
- No document is automatically marked APPROVED.
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ExtractionStatus(str, Enum):
    """Execution status for document- or page-level extraction."""

    EXTRACTED = "EXTRACTED"  # Succeeded with digital text or structured tables
    PARTIAL = "PARTIAL"  # Partial extraction with non-blocking warnings
    REQUIRES_OCR_REVIEW = "REQUIRES_OCR_REVIEW"  # Image-only / scanned page (0 text, >=1 image)
    EMPTY = "EMPTY"  # Empty page with neither text nor images
    FAILED = "FAILED"  # Processing error, corrupt structure, or parser crash
    SKIPPED = "SKIPPED"  # Excluded due to integrity, security, or quarantine


class BlockType(str, Enum):
    """Type of extracted structural block."""

    TEXT = "text"
    TABLE = "table"
    HEADING = "heading"
    IMAGE_PLACEHOLDER = "image_placeholder"
    UNKNOWN = "unknown"


class ExtractedTableCell(BaseModel):
    """Individual cell in an extracted table."""

    model_config = ConfigDict(extra="forbid")

    row_index: int = Field(ge=0, description="0-based row index in table")
    col_index: int = Field(ge=0, description="0-based column index in table")
    text: str = Field(default="", description="Extracted text content of cell")
    bbox: list[float] | None = Field(
        default=None, description="Bounding box [x0, top, x1, bottom] if available"
    )
    rowspan: int = Field(default=1, ge=1, description="Row span if merged")
    colspan: int = Field(default=1, ge=1, description="Column span if merged")
    is_header: bool = Field(default=False, description="True if detected as header cell")


class ExtractedTable(BaseModel):
    """Structured table extracted from a single PDF page."""

    model_config = ConfigDict(extra="forbid")

    table_id: str = Field(description="Deterministic ID, e.g. doc_<hash>_p1_t0")
    document_id: str
    document_byte_sha256: str
    page_number: int = Field(ge=1, description="1-based PDF page number")
    table_index: int = Field(ge=0, description="0-based index of table on page")
    bbox: list[float] | None = Field(
        default=None, description="Table bounding box [x0, top, x1, bottom]"
    )
    row_count: int = Field(ge=0)
    col_count: int = Field(ge=0)
    headers: list[str] = Field(default_factory=list, description="Top header row values")
    rows: list[list[str]] = Field(
        default_factory=list, description="2D matrix of raw cell strings"
    )
    cells: list[ExtractedTableCell] = Field(
        default_factory=list, description="Structured cell objects with coordinates"
    )
    extraction_method: str = "pdfplumber"
    confidence_score: float = Field(default=1.0, ge=0.0, le=1.0)
    warnings: list[str] = Field(default_factory=list)


class ExtractedTextBlock(BaseModel):
    """Structured text block extracted from a single PDF page."""

    model_config = ConfigDict(extra="forbid")

    block_id: str = Field(description="Deterministic ID, e.g. doc_<hash>_p1_b0")
    document_id: str
    document_byte_sha256: str
    page_number: int = Field(ge=1, description="1-based PDF page number")
    block_index: int = Field(ge=0, description="0-based sequence on page")
    block_type: BlockType = BlockType.TEXT
    reading_order: int = Field(ge=0, description="0-based reading order sequence")
    raw_text: str = Field(description="Original extracted text preserving Unicode")
    cleaned_text: str | None = Field(
        default=None, description="Minimally normalized text with standardized whitespace"
    )
    bbox: list[float] | None = Field(
        default=None, description="Bounding box [x0, top, x1, bottom]"
    )
    font_name: str | None = None
    font_size: float | None = None
    extraction_method: str = "pdfplumber"
    warnings: list[str] = Field(default_factory=list)


class ExtractedPage(BaseModel):
    """Canonical extracted page object aligned with docs/ai/phase-2/data-contracts.md."""

    model_config = ConfigDict(extra="forbid")

    document_id: str
    document_byte_sha256: str
    program_codes: list[str] = Field(
        default_factory=list, description="Associated academic program codes"
    )
    page_number: int = Field(ge=1, description="1-based PDF page number")
    total_pages: int = Field(ge=1, description="Total pages in source PDF")
    extraction_status: ExtractionStatus
    extractor_name: str
    extractor_version: str
    char_count: int = Field(default=0, ge=0)
    word_count: int = Field(default=0, ge=0)
    image_count: int = Field(default=0, ge=0)
    table_count: int = Field(default=0, ge=0)
    text_blocks: list[ExtractedTextBlock] = Field(default_factory=list)
    tables: list[ExtractedTable] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    metadata_extra: dict[str, Any] = Field(default_factory=dict)


class ExtractionDocumentResult(BaseModel):
    """Document-level extraction outcome and metadata."""

    model_config = ConfigDict(extra="forbid")

    schema_version: str = "1.0.0"
    document_id: str
    document_byte_sha256: str
    source_file: str
    program_codes: list[str] = Field(default_factory=list)
    extraction_status: ExtractionStatus
    total_pages: int = Field(default=0, ge=0)
    extracted_pages_count: int = Field(default=0, ge=0)
    ocr_review_pages_count: int = Field(default=0, ge=0)
    empty_pages_count: int = Field(default=0, ge=0)
    failed_pages_count: int = Field(default=0, ge=0)
    total_text_blocks: int = Field(default=0, ge=0)
    total_tables: int = Field(default=0, ge=0)
    extractor_name: str
    extractor_version: str
    integrity_verified: bool = True
    review_status: str = "UNREVIEWED"  # Never automatically APPROVED
    issues: list[str] = Field(default_factory=list)
    processing_time_ms: float = 0.0


class ExtractionIssue(BaseModel):
    """Structured QA issue recorded during extraction."""

    model_config = ConfigDict(extra="forbid")

    issue_id: str = Field(description="Deterministic ID, e.g. EXT-001")
    severity: str = Field(description="P0 | P1 | P2 | P3")
    issue_type: str
    affected_file: str
    document_id: str | None = None
    page_number: int | None = None
    description: str
    recommended_action: str


class ExtractionSummary(BaseModel):
    """Aggregate quality and coverage report for Task 2.2."""

    model_config = ConfigDict(extra="forbid")

    schema_version: str = "1.0.0"
    timestamp_utc: str
    documents_total: int
    documents_extracted: int
    documents_partial: int
    documents_requires_ocr_review: int
    documents_failed: int
    documents_skipped: int
    pages_total: int
    pages_extracted: int
    pages_requires_ocr_review: int
    pages_empty: int
    pages_failed: int
    text_blocks_total: int
    tables_total: int
    tables_with_warnings: int
    integrity_failures: int
    total_issues: int
    p0_issues_count: int
    p1_issues_count: int
    p2_issues_count: int
    p3_issues_count: int
    page_coverage_ratio: float
    extraction_success_ratio: float
    total_runtime_seconds: float
    is_clean_extraction: bool
