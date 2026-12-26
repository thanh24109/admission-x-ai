"""ORM models for document_categories and knowledge_documents (Alembic 0003 and 0004).

Documents reference their category by uuid (`category_id`, ON DELETE RESTRICT); the slug is a
unique, server-generated label for URLs and is never used as a foreign key. The uploaded file
is stored in Supabase Storage under `storage_key` (docs/knowledge-sources/01-audit.md §3.1).
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, Index, Integer, Text, func, text
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DocumentStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    ARCHIVED = "archived"


class ProcessingStatus(StrEnum):
    """Indexing state shown in /admin/documents (separate from the publication `status`)."""

    PENDING = "pending"
    PROCESSING = "processing"
    INDEXED = "indexed"
    FAILED = "failed"


class DocumentOrigin(StrEnum):
    """Where a document comes from (Alembic 0017). Imported ones are read only on the web."""

    UPLOAD = "upload"
    EPU_CORPUS = "epu_corpus"


class DocumentType(StrEnum):
    REGULATION = "regulation"  # quy định, quy chế, quyết định
    GUIDE = "guide"  # hướng dẫn
    FORM = "form"  # biểu mẫu


class DocumentValidity(StrEnum):
    IN_FORCE = "in_force"  # đang áp dụng
    TRANSITIONAL = "transitional"  # đã có văn bản mới nhưng còn áp dụng cho một số khóa
    TO_VERIFY = "to_verify"  # nội dung có thể đã bị thay thế một phần: cần kiểm tra
    SUPERSEDED = "superseded"  # hết hiệu lực: không được tìm kiếm


class StructureKind(StrEnum):
    BY_ARTICLE = "by_article"  # theo Điều
    BY_HEADING = "by_heading"  # theo đề mục
    BY_STEP = "by_step"  # theo bước
    FORM = "form"  # biểu mẫu


class DocumentFileType(StrEnum):
    PDF = "pdf"
    DOC = "doc"
    DOCX = "docx"
    PPTX = "pptx"
    XLSX = "xlsx"
    JPG = "jpg"
    PNG = "png"


def _uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )


def _timestamp() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class DocumentCategory(Base):
    __tablename__ = "document_categories"
    __table_args__ = (
        Index("document_categories_slug_key", "slug", unique=True),
        Index("document_categories_name_lower_key", func.lower(text("name")), unique=True),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    name: Mapped[str] = mapped_column(Text, nullable=False)
    slug: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp()


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"
    __table_args__ = (
        Index("knowledge_documents_category_id_idx", "category_id"),
        Index("knowledge_documents_storage_key_key", "storage_key", unique=True),
        Index("knowledge_documents_created_at_idx", text("created_at desc")),
        Index("knowledge_documents_processing_status_idx", "processing_status"),
        Index("knowledge_documents_sha256_idx", "sha256"),
        Index(
            "knowledge_documents_doc_code_key",
            "doc_code",
            unique=True,
            postgresql_where=text("doc_code is not null"),
        ),
        Index("knowledge_documents_validity_idx", "validity"),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    title: Mapped[str] = mapped_column(Text, nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("document_categories.id", ondelete="RESTRICT"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{DocumentStatus.DRAFT.value}'")
    )
    description: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    keywords: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, server_default=text("'{}'")
    )
    original_filename: Mapped[str | None] = mapped_column(Text)
    file_type: Mapped[str | None] = mapped_column(Text)
    mime_type: Mapped[str | None] = mapped_column(Text)
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    sha256: Mapped[str | None] = mapped_column(Text)
    storage_key: Mapped[str | None] = mapped_column(Text)
    processing_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{ProcessingStatus.PENDING.value}'")
    )
    processing_error: Mapped[str | None] = mapped_column(Text)
    # State of the current extraction version (Alembic 0005, copied for list filters).
    # processing_status above is derived from these three (app/services/ingestion_status.py).
    current_version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("document_versions.id", ondelete="SET NULL", use_alter=True),
    )
    extraction_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'uploaded'")
    )
    review_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'not_reviewed'")
    )
    index_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'not_indexed'")
    )
    page_count: Mapped[int | None] = mapped_column(Integer)
    # Accent-free lowercase copies kept by the service, for search and name sorting.
    search_text: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    title_key: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    # Legal metadata of the EPU corpus (Alembic 0017, docs/rag-epu/PLAN.md R1).
    origin: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{DocumentOrigin.UPLOAD.value}'")
    )
    doc_code: Mapped[str | None] = mapped_column(Text)
    doc_type: Mapped[str | None] = mapped_column(Text)
    issuing_number: Mapped[str | None] = mapped_column(Text)
    issued_on: Mapped[date | None] = mapped_column(Date)
    posted_on: Mapped[date | None] = mapped_column(Date)
    validity: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{DocumentValidity.IN_FORCE.value}'")
    )
    # doc_code of the document that replaced this one.
    superseded_by: Mapped[str | None] = mapped_column(Text)
    validity_note: Mapped[str | None] = mapped_column(Text)
    source_url: Mapped[str | None] = mapped_column(Text)
    original_file_url: Mapped[str | None] = mapped_column(Text)
    structure_kind: Mapped[str | None] = mapped_column(Text)
    # Cohorts (Dxx, enrolled in 2005 + xx) a regulation applies to; null = every cohort.
    cohort_from: Mapped[int | None] = mapped_column(Integer)
    cohort_to: Mapped[int | None] = mapped_column(Integer)
    # Hash of what the importer wrote (file, Markdown, chunks): unchanged = nothing to redo.
    content_sha256: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp()
