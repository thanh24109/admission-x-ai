"""/api/v1/library — the student document library (services/library_service.py).

Any signed-in user reads the documents the chatbot answers from: the list (filtered and
paged in the browser: a few dozen rows) and one document with its outline, text and related
documents. The original file opens through `GET /chat/documents/{id}/file`.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncGenerator

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_auth_db, get_current_user
from app.core.config import settings
from app.db.models import User
from app.schemas.library import (
    LibraryCategory,
    LibraryDocumentDetail,
    LibraryDocumentOut,
    LibraryOutlineItem,
)
from app.services import library_service as service
from app.services.library_service import LibraryDocument
from app.services.storage import StorageNotConfigured, SupabaseStorage

router = APIRouter(prefix="/library", tags=["library"])


async def get_optional_markdown_storage() -> AsyncGenerator[SupabaseStorage | None, None]:
    """Markdown bucket client, or None when storage is not configured (the text is optional)."""
    try:
        storage = SupabaseStorage.from_settings(settings, bucket=settings.storage_markdown_bucket)
    except StorageNotConfigured:
        yield None
        return
    async with storage:
        yield storage


def _out(item: LibraryDocument) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "description": item.description,
        "category": LibraryCategory(
            id=item.category_id, name=item.category_name, slug=item.category_slug
        ),
        "file_type": item.file_type,
        "size_bytes": item.size_bytes,
        "page_count": item.page_count,
        "origin": item.origin,
        "doc_type": item.doc_type,
        "issuing_number": item.issuing_number,
        "issued_on": item.issued_on,
        "posted_on": item.posted_on,
        "validity": item.validity,
        "validity_note": item.validity_note,
        "cohort_from": item.cohort_from,
        "cohort_to": item.cohort_to,
        "source_url": item.source_url,
        "updated_at": item.updated_at,
    }


@router.get("/documents", response_model=list[LibraryDocumentOut])
async def list_documents(
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> list[LibraryDocumentOut]:
    return [LibraryDocumentOut(**_out(item)) for item in await service.list_documents(db)]


@router.get("/documents/{document_id}", response_model=LibraryDocumentDetail)
async def get_document(
    document_id: uuid.UUID,
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
    markdown_storage: SupabaseStorage | None = Depends(get_optional_markdown_storage),
) -> LibraryDocumentDetail:
    detail = await service.get_document(db, document_id, markdown_storage)
    if detail is None:
        raise auth_error(404, "document_not_found", "Không tìm thấy tài liệu.")
    return LibraryDocumentDetail(
        **_out(detail.document),
        outline=[
            LibraryOutlineItem(title=item.title, level=item.level, page=item.page)
            for item in detail.outline
        ],
        content=detail.content,
        related=[LibraryDocumentOut(**_out(item)) for item in detail.related],
    )
