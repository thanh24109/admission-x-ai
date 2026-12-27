"""ORM models of the document pipeline (Alembic 0005_document_ingestion).

A `DocumentVersion` is one extraction run of a `KnowledgeDocument`; `DocumentPage` records how
each page was read (provenance); `IngestionJob` is the queue the worker reads
(docs/ingestion/01-audit.md §4). Status groups follow the architecture doc §8.2.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Index, Integer, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ExtractionStatus(StrEnum):
    UPLOADED = "uploaded"
    EXTRACTING = "extracting"
    # Some pages can only be read by Gemini (scans, images); Task 3 picks them up.
    NEEDS_VLM = "needs_vlm"
    EXTRACTED = "extracted"
    EXTRACTION_FAILED = "extraction_failed"


class ReviewStatus(StrEnum):
    NOT_REVIEWED = "not_reviewed"
    NEEDS_EXTRACTION_REVIEW = "needs_extraction_review"
    EXTRACTION_APPROVED = "extraction_approved"
    NEEDS_CURATION_REVIEW = "needs_curation_review"
    CURATION_APPROVED = "curation_approved"
    REJECTED = "rejected"


class IndexStatus(StrEnum):
    NOT_INDEXED = "not_indexed"
    INDEXING = "indexing"
    INDEXED = "indexed"
    INDEX_FAILED = "index_failed"


class PageKind(StrEnum):
    TEXT = "text"
    SCAN = "scan"
    EMPTY = "empty"
    IMAGE = "image"
    # A DOCX has no pages: the whole file is recorded as page 1.
    DOCUMENT = "document"


class PageMethod(StrEnum):
    PYMUPDF = "pymupdf"
    # No longer written (replaced by Docling); pages extracted before keep it as provenance.
    MARKITDOWN = "markitdown"
    DOCLING = "docling"
    GEMINI = "gemini"
    # Pages of the imported EPU corpus (Alembic 0021): read by crawldataepu, not by this pipeline.
    TESSERACT = "tesseract"
    TRANSCRIBED = "transcribed"
    NATIVE = "native"
    NONE = "none"


class PageStatus(StrEnum):
    EXTRACTED = "extracted"
    NEEDS_VLM = "needs_vlm"
    SKIPPED = "skipped"
    FAILED = "failed"


class JobStage(StrEnum):
    EXTRACT = "extract"
    # Gemini reads the pages the extract stage left as needs_vlm (Task 3).
    VLM = "vlm"
    CURATE_SUGGEST = "curate_suggest"
    INDEX = "index"
    REINDEX = "reindex"


class JobStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"


ACTIVE_JOB_STATUSES = (JobStatus.QUEUED.value, JobStatus.RUNNING.value)


def _uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )


def _timestamp() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


def _jsonb(default: str) -> Mapped[Any]:
    return mapped_column(JSONB, nullable=False, server_default=text(f"'{default}'::jsonb"))


class DocumentVersion(Base):
    __tablename__ = "document_versions"
    __table_args__ = (
        Index("document_versions_document_version_key", "document_id", "version_no", unique=True),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("knowledge_documents.id", ondelete="CASCADE"),
        nullable=False,
    )
    version_no: Mapped[int] = mapped_column(Integer, nullable=False)
    source_sha256: Mapped[str] = mapped_column(Text, nullable=False)
    extraction_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{ExtractionStatus.UPLOADED.value}'")
    )
    review_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{ReviewStatus.NOT_REVIEWED.value}'")
    )
    index_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{IndexStatus.NOT_INDEXED.value}'")
    )
    extracted_md_key: Mapped[str | None] = mapped_column(Text)
    reviewed_md_key: Mapped[str | None] = mapped_column(Text)
    curated_md_key: Mapped[str | None] = mapped_column(Text)
    page_count: Mapped[int | None] = mapped_column(Integer)
    warnings: Mapped[list[Any]] = _jsonb("[]")
    # Where an imported version came from (Alembic 0021); {} for the web pipeline.
    provenance: Mapped[dict[str, Any]] = _jsonb("{}")
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp()


class DocumentPage(Base):
    __tablename__ = "document_pages"

    version_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("document_versions.id", ondelete="CASCADE"),
        primary_key=True,
    )
    page_no: Mapped[int] = mapped_column(Integer, primary_key=True)
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    method: Mapped[str] = mapped_column(Text, nullable=False)
    # Gemini model that actually read the page (the fallback list may switch models).
    model: Mapped[str | None] = mapped_column(Text)
    char_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    status: Mapped[str] = mapped_column(Text, nullable=False)
    warnings: Mapped[list[Any]] = _jsonb("[]")
    # OCR confidence 0-100 and the text before correction (imported pages, Alembic 0021).
    confidence: Mapped[int | None] = mapped_column(Integer)
    original_text: Mapped[str | None] = mapped_column(Text)


class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"
    __table_args__ = (
        Index("ingestion_jobs_status_run_after_idx", "status", "run_after"),
        Index("ingestion_jobs_document_idx", "document_id", text("created_at desc")),
        Index(
            "ingestion_jobs_active_key",
            "document_id",
            "stage",
            unique=True,
            postgresql_where=text("status in ('queued', 'running')"),
        ),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("knowledge_documents.id", ondelete="CASCADE"),
        nullable=False,
    )
    version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("document_versions.id", ondelete="CASCADE")
    )
    stage: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{JobStatus.QUEUED.value}'")
    )
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    max_attempts: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("3"))
    # Earliest time the worker may take the job (retry backoff, waiting for model quota).
    run_after: Mapped[datetime] = _timestamp()
    locked_by: Mapped[str | None] = mapped_column(Text)
    # Lease: a running job whose lease expired (worker died) is taken again.
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    progress: Mapped[dict[str, Any]] = _jsonb("{}")
    # Error code and a short message of our own; never document content or secrets.
    error_code: Mapped[str | None] = mapped_column(Text)
    error: Mapped[str | None] = mapped_column(Text)
    options: Mapped[dict[str, Any]] = _jsonb("{}")
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = _timestamp()
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
