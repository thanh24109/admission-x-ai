"""Request/response models for /api/v1/knowledge-documents (docs/knowledge-sources)."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ai.ingestion.models import ExtractionMode, PageCategory
from app.db.models import (
    DocumentFileType,
    DocumentType,
    DocumentValidity,
    ExtractionStatus,
    IndexStatus,
    JobStage,
    JobStatus,
    PageKind,
    PageMethod,
    PageStatus,
    ProcessingStatus,
    ReviewStatus,
)

TITLE_MAX_LENGTH = 255
DESCRIPTION_MAX_LENGTH = 2000
KEYWORD_MAX_LENGTH = 60
MAX_KEYWORDS = 20
PAGE_SIZE_MAX = 100
BULK_MAX_IDS = 200


class DocumentSort(StrEnum):
    NEWEST = "newest"
    OLDEST = "oldest"
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"
    SIZE_ASC = "size_asc"
    SIZE_DESC = "size_desc"


class CategoryRef(BaseModel):
    id: uuid.UUID
    name: str


class UserRef(BaseModel):
    id: uuid.UUID
    full_name: str


class KnowledgeDocumentOut(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    keywords: list[str]
    category: CategoryRef
    file_name: str | None
    file_type: DocumentFileType | None
    mime_type: str | None
    size_bytes: int | None
    processing_status: ProcessingStatus
    processing_error: str | None
    # The three status groups of the current extraction version (docs/ingestion/01-audit.md).
    extraction_status: ExtractionStatus
    review_status: ReviewStatus
    index_status: IndexStatus
    page_count: int | None
    current_version_id: uuid.UUID | None
    uploaded_by: UserRef | None
    created_at: datetime
    updated_at: datetime
    # Legal metadata (Alembic 0017): imported EPU documents carry it and are read only.
    origin: str = "upload"
    doc_code: str | None = None
    doc_type: str | None = None
    issuing_number: str | None = None
    issued_on: date | None = None
    posted_on: date | None = None
    structure_kind: str | None = None
    validity: str = "in_force"
    validity_note: str | None = None
    source_url: str | None = None
    cohort_from: int | None = None
    cohort_to: int | None = None
    # Chunks of the current version (what the chat searches).
    chunk_count: int = 0


class KnowledgeDocumentPage(BaseModel):
    items: list[KnowledgeDocumentOut]
    total: int
    page: int
    page_size: int


class KnowledgeDocumentStats(BaseModel):
    total: int
    indexed: int
    processing: int
    pending: int
    failed: int
    added_last_7_days: int
    # Answerable from in the chat: current version approved and indexed, not archived or
    # superseded; counts by validity, file type and origin (docs/rag-epu/PLAN.md R3).
    serving: int = 0
    by_validity: dict[str, int] = Field(default_factory=dict)
    by_file_type: dict[str, int] = Field(default_factory=dict)
    by_origin: dict[str, int] = Field(default_factory=dict)


def clean_title(value: str) -> str:
    return " ".join(value.split())


def clean_keywords(values: list[str]) -> list[str]:
    """Trimmed, de-duplicated (case-insensitively), order kept."""
    seen: set[str] = set()
    result: list[str] = []
    for value in values:
        keyword = " ".join(value.split())
        if keyword and keyword.lower() not in seen:
            seen.add(keyword.lower())
            result.append(keyword)
    return result


class KnowledgeDocumentUpdate(BaseModel):
    """Partial update: only fields present in the request are changed."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=TITLE_MAX_LENGTH)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX_LENGTH)
    keywords: list[str] | None = Field(default=None, max_length=MAX_KEYWORDS)
    category_id: uuid.UUID | None = None

    @field_validator("title", "description", "keywords", "category_id")
    @classmethod
    def _not_null(cls, value):
        if value is None:
            raise ValueError("Trường này không được để trống.")
        return value

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        return clean_title(value)

    @field_validator("keywords")
    @classmethod
    def _keywords(cls, value: list[str]) -> list[str]:
        cleaned = clean_keywords(value)
        if any(len(k) > KEYWORD_MAX_LENGTH for k in cleaned):
            raise ValueError(f"Mỗi từ khóa tối đa {KEYWORD_MAX_LENGTH} ký tự.")
        return cleaned


class BulkIds(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: list[uuid.UUID] = Field(min_length=1, max_length=BULK_MAX_IDS)


class BulkCategoryChange(BulkIds):
    category_id: uuid.UUID


class BulkResult(BaseModel):
    affected: int


class DownloadLink(BaseModel):
    url: str
    expires_in: int
    file_name: str


# --- document pipeline (docs/ingestion/01-audit.md §7) -----------------------------------------


MAX_VLM_PAGES = 1000


class ExtractionRequestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: ExtractionMode | None = Field(
        default=None,
        description=(
            "auto: readable pages with PyMuPDF/Docling, scans with Gemini; parser_only: no "
            "Gemini; by_page: Gemini for `vlm_pages`, PyMuPDF for the others; vlm: Gemini reads "
            "the whole image (JPG/PNG only). Default: vlm for images, auto otherwise."
        ),
    )
    vlm_pages: list[int] = Field(
        default_factory=list,
        max_length=MAX_VLM_PAGES,
        description="Pages (from 1) Gemini reads, for mode by_page.",
    )
    confirm_large: bool = Field(
        default=False,
        description="Required for documents longer than INGESTION_MAX_PAGES_WITHOUT_CONFIRMATION.",
    )


class PreviewPage(BaseModel):
    page_no: int
    category: PageCategory


class ExtractionPreviewOut(BaseModel):
    """Pre-check before extraction: what each page is and the suggested mode."""

    page_count: int
    max_pages: int
    needs_confirmation: bool
    counts: dict[PageCategory, int]
    pages: list[PreviewPage]
    allowed_modes: list[ExtractionMode]
    suggested_mode: ExtractionMode
    suggested_vlm_pages: list[int]


class JobLogEntry(BaseModel):
    at: datetime
    level: str
    message: str


class JobOut(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    version_id: uuid.UUID | None
    stage: JobStage
    status: JobStatus
    attempts: int
    max_attempts: int
    done: int | None
    total: int | None
    step: str | None
    log: list[JobLogEntry]
    error_code: str | None
    error: str | None
    run_after: datetime
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class VersionWarning(BaseModel):
    code: str
    pages: list[int]
    count: int


class VersionOut(BaseModel):
    id: uuid.UUID
    version_no: int
    extraction_status: ExtractionStatus
    review_status: ReviewStatus
    index_status: IndexStatus
    page_count: int | None
    warnings: list[VersionWarning]
    # How the ADMIN chose to extract it (null if its job is gone).
    mode: ExtractionMode | None
    vlm_pages: list[int]
    # Where an imported version came from (EPU corpus, Alembic 0021); {} for the web pipeline.
    provenance: dict[str, Any] = {}
    created_by: UserRef | None
    created_at: datetime
    updated_at: datetime


class PageOut(BaseModel):
    page_no: int
    kind: PageKind
    method: PageMethod
    model: str | None
    char_count: int
    status: PageStatus
    warnings: list[str]
    # OCR confidence 0-100 and the text before correction (imported pages only).
    confidence: int | None = None
    original_text: str | None = None


class ExtractionOut(BaseModel):
    """A version with its pages and draft Markdown (null while the job has not finished)."""

    version: VersionOut
    pages: list[PageOut]
    markdown: str | None


class ExtractionAccepted(BaseModel):
    document: KnowledgeDocumentOut
    version: VersionOut
    job: JobOut


class VlmAccepted(BaseModel):
    document: KnowledgeDocumentOut
    job: JobOut


class QueueJobOut(JobOut):
    document_title: str
    file_type: DocumentFileType | None
    version_no: int | None


class ProcessingQueue(BaseModel):
    active: list[QueueJobOut]
    recent: list[QueueJobOut]


# --- reviews (HITL 1 and HITL 2) ------------------------------------------------------------


class ReviewEventOut(BaseModel):
    stage: str
    action: str
    note: str | None
    chars_before: int | None
    chars_after: int | None
    actor: UserRef | None
    created_at: datetime


class SectionOut(BaseModel):
    id: uuid.UUID
    section_no: int
    heading: str
    level: int
    parents: list[str]
    content: str
    source_pages: list[int]
    char_count: int
    decision: str
    decided_at: datetime | None


class DocumentRef(BaseModel):
    id: uuid.UUID
    title: str
    doc_code: str | None
    validity: DocumentValidity


class DocumentInfoOut(BaseModel):
    """What the document is: number, date, kind, validity, cohorts."""

    doc_type: DocumentType | None = None
    issuing_number: str | None = None
    doc_code: str | None = None
    issued_on: date | None = None
    validity: DocumentValidity = DocumentValidity.IN_FORCE
    validity_note: str | None = None
    cohort_from: int | None = None
    cohort_to: int | None = None


class ReviewOut(BaseModel):
    """Current version with its draft, the ADMIN's reviewed text, chunks (sections) and audit."""

    document_id: uuid.UUID
    version_id: uuid.UUID
    version_no: int
    extraction_status: ExtractionStatus
    review_status: ReviewStatus
    index_status: IndexStatus
    extracted_markdown: str | None
    reviewed_markdown: str | None
    sections: list[SectionOut]
    events: list[ReviewEventOut]
    chunk_count: int
    info: DocumentInfoOut
    # Documents this one replaces (superseded by its number).
    supersedes: list[DocumentRef]


class ReviewSaveIn(BaseModel):
    version_id: uuid.UUID
    markdown: str = Field(min_length=1, max_length=500_000)


class ReviewRejectIn(BaseModel):
    version_id: uuid.UUID
    note: str = Field(min_length=3, max_length=2000)


class VersionRefIn(BaseModel):
    version_id: uuid.UUID


class DocumentInfoIn(BaseModel):
    doc_type: DocumentType | None = None
    issuing_number: str | None = Field(default=None, max_length=60)
    issued_on: date | None = None
    validity: DocumentValidity = DocumentValidity.IN_FORCE
    validity_note: str | None = Field(default=None, max_length=1000)
    cohort_from: int | None = Field(default=None, ge=0, le=99)
    cohort_to: int | None = Field(default=None, ge=0, le=99)
    supersedes: list[uuid.UUID] = Field(default_factory=list, max_length=20)


class ReviewPreviewIn(BaseModel):
    version_id: uuid.UUID
    markdown: str = Field(min_length=1, max_length=500_000)
    # The form as it is (the chunks' header shows the number and validity); stored info if None.
    info: DocumentInfoIn | None = None


class PreviewChunkOut(BaseModel):
    position: int  # 0-based, what `excluded` of the publication refers to
    label: str
    heading_path: str
    body: str
    text: str  # what is embedded and searched
    page_from: int | None
    page_to: int | None
    char_count: int
    excluded: bool  # unticked at the last publication


class ReviewPreviewOut(BaseModel):
    structure: str  # theo_dieu | theo_de_muc | theo_buoc | bieu_mau | tu_do
    chunks: list[PreviewChunkOut]
    # Read from the first pages: the form starts from it when a field is empty.
    suggested: DocumentInfoOut


class ReviewPublishIn(BaseModel):
    version_id: uuid.UUID
    markdown: str = Field(min_length=1, max_length=500_000)
    excluded: list[int] = Field(default_factory=list, max_length=5000)
    info: DocumentInfoIn


class ChunkOut(BaseModel):
    id: uuid.UUID
    chunk_no: int
    heading_path: str
    content: str
    source_pages: list[int]
    char_count: int
    provider: str
    model: str
    dimensions: int
    created_at: datetime
    # Only in search results: cosine similarity with the question (0..1).
    similarity: float | None = None


class ChunkSearchIn(BaseModel):
    query: str = Field(min_length=2, max_length=1000)


class ChunkSearchOut(BaseModel):
    query: str
    # Lowest similarity the chat keeps (RAG_MIN_SIMILARITY): results below it are not used.
    min_similarity: float
    results: list[ChunkOut]
