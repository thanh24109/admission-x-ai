"""ORM models for document_categories and knowledge_documents (Alembic 0003 and 0004).

Documents reference their category by uuid (`category_id`, ON DELETE RESTRICT); the slug is a
unique, server-generated label for URLs and is never used as a foreign key. The uploaded file
is stored in Supabase Storage under `storage_key` (docs/knowledge-sources/01-audit.md §3.1).
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, Integer, Text, func, text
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
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp()
