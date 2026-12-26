"""ORM models of the reviews and the vector index (Alembic 0007_review_and_index).

`DocumentReviewEvent` audits every ADMIN action of HITL 1 (extraction) and HITL 2 (curation);
`DocumentSection` is the reviewed Markdown cut by headings, kept or excluded by the ADMIN;
`DocumentChunk` is the text sent to retrieval with its embedding (architecture doc §5, §6).
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    cast,
    func,
    text,
    type_coerce,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import UserDefinedType

from app.db.base import Base

EMBEDDING_DIMENSIONS = 1024  # BGE-M3 (Alembic 0019_bge_m3)


class Vector(UserDefinedType):
    """pgvector column (`extensions.vector(n)`), bound as text so no driver codec is needed."""

    cache_ok = True

    def __init__(self, dimensions: int = EMBEDDING_DIMENSIONS) -> None:
        self.dimensions = dimensions

    def get_col_spec(self, **kw: Any) -> str:
        return f"extensions.vector({self.dimensions})"

    def bind_expression(self, bindvalue):  # type: ignore[no-untyped-def]
        # CAST(CAST($1 AS text) AS vector): asyncpg sends text, Postgres parses the vector.
        return cast(cast(bindvalue, Text), self)

    def bind_processor(self, dialect):  # type: ignore[no-untyped-def]
        def process(value: list[float] | None) -> str | None:
            if value is None:
                return None
            return "[" + ",".join(repr(float(v)) for v in value) + "]"

        return process

    def column_expression(self, column):  # type: ignore[no-untyped-def]
        # Keep this type on the expression, so result_processor still turns the text into floats.
        return type_coerce(cast(column, Text), self)

    def result_processor(self, dialect, coltype):  # type: ignore[no-untyped-def]
        def process(value: str | None) -> list[float] | None:
            if value is None:
                return None
            return [float(v) for v in value.strip("[]").split(",") if v]

        return process


class ReviewStage(StrEnum):
    EXTRACTION = "extraction"  # HITL 1
    CURATION = "curation"  # HITL 2


class ReviewAction(StrEnum):
    SAVE = "save"
    APPROVE = "approve"
    REJECT = "reject"


class SectionDecision(StrEnum):
    KEEP = "keep"
    EXCLUDE = "exclude"


def _uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )


def _version_fk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True),
        ForeignKey("document_versions.id", ondelete="CASCADE"),
        nullable=False,
    )


class DocumentReviewEvent(Base):
    __tablename__ = "document_review_events"
    __table_args__ = (Index("document_review_events_version_idx", "version_id", "created_at"),)

    id: Mapped[uuid.UUID] = _uuid_pk()
    version_id: Mapped[uuid.UUID] = _version_fk()
    stage: Mapped[str] = mapped_column(Text, nullable=False)
    action: Mapped[str] = mapped_column(Text, nullable=False)
    # Reason given by the ADMIN (a rejection); never a copy of the document.
    note: Mapped[str | None] = mapped_column(Text)
    chars_before: Mapped[int | None] = mapped_column(Integer)
    chars_after: Mapped[int | None] = mapped_column(Integer)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class DocumentSection(Base):
    __tablename__ = "document_sections"
    __table_args__ = (
        Index("document_sections_version_section_key", "version_id", "section_no", unique=True),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    version_id: Mapped[uuid.UUID] = _version_fk()
    section_no: Mapped[int] = mapped_column(Integer, nullable=False)
    heading: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    level: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    # Headings of the enclosing sections, outermost first (the chunk heading path).
    parents: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_pages: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    char_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    decision: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{SectionDecision.KEEP.value}'")
    )
    decided_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DocumentChunk(Base):
    __tablename__ = "document_chunks"
    __table_args__ = (
        Index("document_chunks_document_idx", "document_id"),
        Index(
            "document_chunks_embedding_idx",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "extensions.vector_cosine_ops"},
        ),
        Index(
            "document_chunks_chunk_key_idx",
            "chunk_key",
            postgresql_where=text("chunk_key is not null"),
        ),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("knowledge_documents.id", ondelete="CASCADE"),
        nullable=False,
    )
    version_id: Mapped[uuid.UUID] = _version_fk()
    section_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("document_sections.id", ondelete="SET NULL")
    )
    chunk_no: Mapped[int] = mapped_column(Integer, nullable=False)
    # Imported chunks (Alembic 0017): corpus id ("qd-3685#005"), Điều / mục label, page range.
    chunk_key: Mapped[str | None] = mapped_column(Text)
    section_label: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    page_from: Mapped[int | None] = mapped_column(Integer)
    page_to: Mapped[int | None] = mapped_column(Integer)
    heading_path: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_pages: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    char_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    # Number of terms (words and word pairs) of the chunk: the BM25 length (Alembic 0018).
    term_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    # Null for chunks of superseded documents: they are never searched (Alembic 0019).
    embedding: Mapped[list[float] | None] = mapped_column(Vector())
    # Vectors of different models are not comparable: every chunk says where it comes from.
    provider: Mapped[str] = mapped_column(Text, nullable=False)
    model: Mapped[str] = mapped_column(Text, nullable=False)
    dimensions: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class ChunkTerm(Base):
    """Inverted index of the keyword search (Alembic 0018, app/services/rag/keyword_index.py)."""

    __tablename__ = "chunk_terms"
    __table_args__ = (Index("chunk_terms_term_idx", "plain", "term"),)

    chunk_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("document_chunks.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # false: terms with accents; true: the accent-free copy (questions typed without accents).
    plain: Mapped[bool] = mapped_column(Boolean, primary_key=True)
    term: Mapped[str] = mapped_column(Text, primary_key=True)
    tf: Mapped[int] = mapped_column(Integer, nullable=False)
