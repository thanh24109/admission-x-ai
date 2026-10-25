"""Knowledge document use cases (docs/knowledge-sources/01-audit.md).

Postgres holds the metadata (`knowledge_documents`) and is the source of truth; the file is in
the private Supabase Storage bucket under `storage_key`. Search ignores accents through the
`search_text` column, which this module keeps up to date on every write.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    DocumentCategory,
    DocumentFileType,
    KnowledgeDocument,
    ProcessingStatus,
    User,
)
from app.schemas.knowledge_documents import DocumentSort
from app.services.document_category_service import search_key


class DocumentError(Exception):
    status_code = 400
    code = "bad_request"
    message = "Yêu cầu không hợp lệ."

    def __init__(self, message: str | None = None, **extra) -> None:
        super().__init__(message or self.message)
        self.message = message or self.message
        self.extra = extra


class DocumentNotFound(DocumentError):
    status_code = 404
    code = "document_not_found"
    message = "Không tìm thấy tài liệu."


class InvalidCategory(DocumentError):
    status_code = 422
    code = "invalid_category"
    message = "Danh mục tài liệu không tồn tại."


@dataclass(frozen=True)
class DocumentRow:
    document: KnowledgeDocument
    category: DocumentCategory
    uploader: User | None


@dataclass(frozen=True)
class DocumentPage:
    items: list[DocumentRow]
    total: int


@dataclass(frozen=True)
class DocumentStats:
    total: int
    indexed: int
    processing: int
    pending: int
    failed: int
    added_last_7_days: int


def build_search_text(
    title: str, file_name: str | None, description: str, keywords: list[str]
) -> str:
    return search_key(" ".join([title, file_name or "", description, *keywords]))


def refresh_search_fields(document: KnowledgeDocument) -> None:
    document.title_key = search_key(document.title)
    document.search_text = build_search_text(
        document.title, document.original_filename, document.description, document.keywords
    )


def _like_pattern(needle: str) -> str:
    escaped = needle.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def _base_query() -> Select:
    return (
        select(KnowledgeDocument, DocumentCategory, User)
        .join(DocumentCategory, DocumentCategory.id == KnowledgeDocument.category_id)
        .outerjoin(User, User.id == KnowledgeDocument.uploaded_by)
    )


_ORDER = {
    DocumentSort.NEWEST: (KnowledgeDocument.created_at.desc(),),
    DocumentSort.OLDEST: (KnowledgeDocument.created_at.asc(),),
    DocumentSort.NAME_ASC: (KnowledgeDocument.title_key.asc(), KnowledgeDocument.title.asc()),
    DocumentSort.NAME_DESC: (KnowledgeDocument.title_key.desc(), KnowledgeDocument.title.desc()),
    DocumentSort.SIZE_ASC: (KnowledgeDocument.size_bytes.asc().nulls_first(),),
    DocumentSort.SIZE_DESC: (KnowledgeDocument.size_bytes.desc().nulls_last(),),
}


async def list_documents(
    db: AsyncSession,
    *,
    q: str | None = None,
    category_id: uuid.UUID | None = None,
    file_type: DocumentFileType | None = None,
    status: ProcessingStatus | None = None,
    sort: DocumentSort = DocumentSort.NEWEST,
    page: int = 1,
    page_size: int = 10,
) -> DocumentPage:
    conditions = []
    needle = search_key(q or "")
    if needle:
        conditions.append(KnowledgeDocument.search_text.like(_like_pattern(needle), escape="\\"))
    if category_id is not None:
        conditions.append(KnowledgeDocument.category_id == category_id)
    if file_type is not None:
        conditions.append(KnowledgeDocument.file_type == file_type.value)
    if status is not None:
        conditions.append(KnowledgeDocument.processing_status == status.value)

    total = (
        await db.scalar(select(func.count()).select_from(KnowledgeDocument).where(*conditions)) or 0
    )
    stmt = (
        _base_query()
        .where(*conditions)
        .order_by(*_ORDER[sort], KnowledgeDocument.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = await db.execute(stmt)
    return DocumentPage([DocumentRow(*row) for row in rows], total)


async def document_stats(db: AsyncSession, *, now: datetime | None = None) -> DocumentStats:
    since = (now or datetime.now(UTC)) - timedelta(days=7)
    counts = dict(
        (
            await db.execute(
                select(KnowledgeDocument.processing_status, func.count()).group_by(
                    KnowledgeDocument.processing_status
                )
            )
        ).all()
    )
    added = await db.scalar(
        select(func.count())
        .select_from(KnowledgeDocument)
        .where(KnowledgeDocument.created_at >= since)
    )
    return DocumentStats(
        total=sum(counts.values()),
        indexed=counts.get(ProcessingStatus.INDEXED.value, 0),
        processing=counts.get(ProcessingStatus.PROCESSING.value, 0),
        pending=counts.get(ProcessingStatus.PENDING.value, 0),
        failed=counts.get(ProcessingStatus.FAILED.value, 0),
        added_last_7_days=added or 0,
    )


async def get_document(db: AsyncSession, document_id: uuid.UUID) -> DocumentRow:
    row = (await db.execute(_base_query().where(KnowledgeDocument.id == document_id))).first()
    if row is None:
        raise DocumentNotFound()
    return DocumentRow(*row)
