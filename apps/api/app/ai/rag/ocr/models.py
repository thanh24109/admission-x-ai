"""Data contracts and schemas for Phase 2 Task 2.2.1 OCR and Markdown Export pipeline.

Ensures:
- Deterministic Pydantic data contracts.
- Clear separation between extraction status and human review status.
- Support for cell-level table recovery, layout reading order, bounding boxes,
  provenance mapping, and quantitative quality assessment.
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PageClassification(str, Enum):
    """Classification of document pages by extraction modality."""

    NATIVE_TEXT = "NATIVE_TEXT"  # Usable digital text layer
    IMAGE_ONLY = "IMAGE_ONLY"  # Scanned page requiring OCR
    MIXED = "MIXED"  # Page with partial digital text and embedded images
    EMPTY = "EMPTY"  # Blank page with no text or images
    FAILED = "FAILED"  # Parser or decoding failure


class ContentBlockType(str, Enum):
    """Semantic block classification for layout and Markdown export."""

    HEADING_1 = "heading_1"
    HEADING_2 = "heading_2"
    HEADING_3 = "heading_3"
    PARAGRAPH = "paragraph"
    LIST_ITEM = "list_item"
    TABLE_REF = "table_ref"
    PAGE_HEADER = "page_header"
    PAGE_FOOTER = "page_footer"


class TableReviewStatus(str, Enum):
    """Verification state for recovered tables."""

    UNREVIEWED = "UNREVIEWED"  # Default status for automated extractions
    NEEDS_TABLE_REVIEW = "NEEDS_TABLE_REVIEW"  # Ambiguous geometry, irregular rows/cols, or partial cells
    VERIFIED = "VERIFIED"  # Table geometry and cell alignment cleanly verified by human auditor
    HUMAN_APPROVED = "HUMAN_APPROVED"  # Explicit sign-off by human auditor


class ExecutionStatus(str, Enum):
    """Granular pipeline execution and QA stages."""

    OCR_EXECUTED = "OCR_EXECUTED"
    OCR_TEXT_EXTRACTED = "OCR_TEXT_EXTRACTED"
    OCR_PARTIAL = "OCR_PARTIAL"
    OCR_FAILED = "OCR_FAILED"
    MARKDOWN_EXPORTED = "MARKDOWN_EXPORTED"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    CONTENT_QA_PASSED = "CONTENT_QA_PASSED"
    HUMAN_APPROVED = "HUMAN_APPROVED"


class ReviewStatus(str, Enum):
    """Human verification status for extracted contents."""

    UNREVIEWED = "UNREVIEWED"  # Default status for automated extractions
    REVIEWED = "REVIEWED"
    REJECTED = "REJECTED"


class OCRRegion(BaseModel):
    """Normalized text region recognized by the OCR engine."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(description="Recognized text string")
    bbox: list[float] = Field(
        description="Bounding box in pixel coordinates [x0, y0, x1, y1]"
    )
    polygon: list[list[float]] | None = Field(
        default=None, description="4-point polygon coordinates [[x1,y1], [x2,y2], [x3,y3], [x4,y4]]"
    )
    confidence: float = Field(
        ge=0.0, le=1.0, description="Confidence score from OCR recognition engine (0.0 to 1.0)"
    )
    reading_order: int = Field(ge=0, description="Sequential reading order index on page")
    page_number: int = Field(ge=1, description="1-based source PDF page number")
    document_id: str = Field(description="Unique stable document identifier")
    document_sha256: str = Field(description="Cryptographic SHA-256 of source PDF")
    ocr_engine: str = Field(default="rapidocr", description="Name of OCR wrapper engine")
    ocr_model_id: str = Field(default="PP-OCRv6_rec_small", description="Recognition model checkpoint")
    ocr_model_hash: str = Field(
        default="6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884",
        description="SHA-256 hash of recognition model weights",
    )


class OCRPageResult(BaseModel):
    """Result of OCR recognition on a single page."""

    model_config = ConfigDict(extra="forbid")

    document_id: str = Field(description="Unique stable document identifier")
    document_sha256: str = Field(description="Cryptographic SHA-256 of source PDF")
    page_number: int = Field(ge=1, description="1-based page number")
    total_pages: int = Field(ge=1, description="Total pages in document")
    render_dpi: int = Field(default=200, description="DPI used for page rendering")
    processing_time_ms: float = Field(ge=0.0, description="Total page processing time in ms")
    peak_rss_mb: float | None = Field(default=None, description="Peak memory RSS in MB")
    ocr_engine: str = Field(default="rapidocr", description="OCR wrapper engine")
    ocr_model_id: str = Field(default="PP-OCRv6_rec_small", description="Recognition model ID")
    ocr_model_hash: str = Field(default="", description="Model weights hash")
    regions: list[OCRRegion] = Field(default_factory=list, description="Recognized text regions")
    full_text: str = Field(default="", description="Aggregated full text")
    classification: PageClassification = Field(default=PageClassification.IMAGE_ONLY, description="Page modality")
    is_cached: bool = Field(default=False, description="True if loaded from cache")



class TableCell(BaseModel):
    """Individual cell in a reconstructed table."""

    model_config = ConfigDict(extra="forbid")

    row_idx: int = Field(ge=0, description="0-based row index")
    col_idx: int = Field(ge=0, description="0-based column index")
    row_span: int = Field(default=1, ge=1, description="Row span if merged")
    col_span: int = Field(default=1, ge=1, description="Column span if merged")
    text: str = Field(default="", description="Recognized text inside cell")
    bbox: list[float] | None = Field(
        default=None, description="Cell bounding box [x0, y0, x1, y1] in image pixels"
    )
    is_header: bool = Field(default=False, description="Whether this cell is part of table header")
    confidence: float | None = Field(
        default=None, ge=0.0, le=1.0, description="Average OCR confidence for text, null if cell has no text"
    )


class TableBlock(BaseModel):
    """Reconstructed table block with cell coordinates and Markdown representation."""

    model_config = ConfigDict(extra="forbid")

    table_id: str = Field(description="Deterministic table identifier, e.g. tbl_doc_page_idx")
    page_number: int = Field(ge=1, description="1-based page number")
    bbox: list[float] = Field(description="Table bounding box [x0, y0, x1, y1]")
    rows_count: int = Field(ge=0, description="Total number of inferred rows")
    cols_count: int = Field(ge=0, description="Total number of inferred columns")
    cells: list[TableCell] = Field(default_factory=list, description="List of cells")
    markdown: str = Field(default="", description="Rendered Markdown table representation")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0, description="Table extraction confidence")
    review_status: TableReviewStatus = Field(
        default=TableReviewStatus.NEEDS_TABLE_REVIEW,
        description="Review status flag (defaults to NEEDS_TABLE_REVIEW for complex/irregular scans or UNREVIEWED)",
    )
    warnings: list[str] = Field(default_factory=list, description="Diagnostic warnings during recovery")


class ContentBlock(BaseModel):
    """Canonical content block (paragraph, heading, list item, or table reference)."""

    model_config = ConfigDict(extra="forbid")

    block_id: str = Field(description="Stable deterministic block identifier")
    page_number: int = Field(ge=1, description="1-based page number")
    block_type: ContentBlockType = Field(description="Structural block type")
    text: str = Field(description="Extracted or formatted text content")
    bbox: list[float] | None = Field(
        default=None, description="Bounding box in image or page points [x0, y0, x1, y1]"
    )
    reading_order: int = Field(ge=0, description="Reading order sequence on page")
    table_id: str | None = Field(default=None, description="Associated table_id if block_type is TABLE_REF")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0, description="OCR confidence if applicable")
    review_status: str = Field(default="UNREVIEWED", description="Human review status")


class CanonicalPage(BaseModel):
    """Canonical representation of a single processed document page."""

    model_config = ConfigDict(extra="forbid")

    page_number: int = Field(ge=1, description="1-based page number")
    classification: PageClassification = Field(description="Page classification modality")
    blocks: list[ContentBlock] = Field(default_factory=list, description="Ordered content blocks")
    tables: list[TableBlock] = Field(default_factory=list, description="Tables located on this page")
    raw_ocr_regions: list[OCRRegion] = Field(
        default_factory=list, description="All raw OCR regions preserved on this page independently of tables"
    )
    raw_char_count: int = Field(ge=0, description="Character count extracted")
    ocr_regions_count: int = Field(ge=0, description="Number of OCR regions detected")
    quality_warnings: list[str] = Field(default_factory=list, description="Quality warnings")


class CanonicalDocument(BaseModel):
    """Canonical intermediate document representation unifying native and OCR extractions."""

    model_config = ConfigDict(extra="forbid")

    document_id: str = Field(description="Stable document identifier")
    document_sha256: str = Field(description="Cryptographic SHA-256 of source file")
    source_path: str = Field(description="Relative path of source PDF")
    document_type: str = Field(default="curriculum", description="Document type")
    program_codes: list[str] = Field(default_factory=list, description="Associated program codes")
    total_pages: int = Field(ge=1, description="Total pages in source document")
    pages: list[CanonicalPage] = Field(default_factory=list, description="Processed pages")
    tables: list[TableBlock] = Field(default_factory=list, description="All tables extracted")
    review_status: str = Field(default="UNREVIEWED", description="Always UNREVIEWED unless human signed-off")
    parser_version: str = Field(default="pymupdf-1.28.2", description="PDF parser version")
    ocr_version: str = Field(default="rapidocr-3.10.0:PP-OCRv6_medium_vi", description="OCR engine and model")
    created_at: str = Field(description="ISO 8601 creation timestamp")


class ProvenanceRecord(BaseModel):
    """Fine-grained provenance linking extracted Markdown blocks to physical source regions."""

    model_config = ConfigDict(extra="forbid")

    block_id: str = Field(description="Canonical block identifier")
    document_id: str = Field(description="Source document ID")
    page_number: int = Field(ge=1, description="1-based page number")
    bbox: list[float] | None = Field(default=None, description="Bounding box in source coordinates")
    extraction_method: str = Field(description="e.g. native_text, rapidocr_ppocrv6")
    ocr_model: str | None = Field(default=None, description="Model identifier if OCR used")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0, description="Confidence if available")
    reading_order: int = Field(ge=0, description="Reading order sequence")


class OCRQualityReport(BaseModel):
    """Quantitative quality assessment for an OCR-processed page."""

    model_config = ConfigDict(extra="forbid")

    document_id: str = Field(description="Document ID")
    page_number: int = Field(ge=1, description="1-based page number")
    classification: PageClassification = Field(description="Page classification")
    ocr_success: bool = Field(description="True if OCR finished without fatal exceptions")
    execution_status: ExecutionStatus = Field(
        default=ExecutionStatus.OCR_EXECUTED, description="Granular execution/QA stage"
    )
    char_count: int = Field(ge=0, description="Total recognized characters")
    region_count: int = Field(ge=0, description="Total recognized text regions")
    table_count: int = Field(ge=0, description="Total tables detected")
    quality_warnings: list[str] = Field(default_factory=list, description="List of quality warnings")
    suspicious_regions: list[dict[str, Any]] = Field(
        default_factory=list, description="Regions with low confidence (< 0.6) or suspect symbols"
    )
    table_issues: list[str] = Field(default_factory=list, description="Table recovery issues")
    review_requirements: list[str] = Field(
        default_factory=list, description="Mandatory items flagged for human verification"
    )
    ocr_runtime_ms: float = Field(ge=0.0, description="Execution time in milliseconds")
    peak_rss_mb: float | None = Field(default=None, description="Peak memory RSS in megabytes")
    ground_truth_cer: float | None = Field(
        default=None, ge=0.0, description="Measured Character Error Rate against ground truth if benchmarked"
    )
    ground_truth_wer: float | None = Field(
        default=None, ge=0.0, description="Measured Word Error Rate against ground truth if benchmarked"
    )
    unassigned_regions_count: int = Field(
        default=0, ge=0, description="OCR regions not mapped to any table cell or paragraph"
    )


class OCRConfig(BaseModel):
    """Configuration profile for OCR execution."""

    model_config = ConfigDict(extra="forbid")

    engine: str = "rapidocr"
    ocr_version: str = "PP-OCRv6"
    model_type: str = "small"
    language: str = "vi"
    device: str = "cpu"
    det_model_path: str | None = None
    rec_model_path: str | None = None
    rec_keys_path: str | None = None
    table_reconstruction_version: str = "v1.1"
    max_workers: int = 1
    cpu_threads: int = 2
    intra_op_threads: int = 2
    inter_op_threads: int = 1
    default_dpi: int = 200
    retry_dpi: int = 300
    max_render_pixels: int = 12_000_000
    page_timeout_seconds: int = 90
    max_attempts_per_page: int = 2
    cache_enabled: bool = True
    resume_enabled: bool = True
    table_detection: bool = True
    auto_approve: bool = False
