"""/api/v1/knowledge-documents — the academic documents behind the RAG knowledge base.

ADMIN and ACADEMIC_STAFF can list, read, upload and edit; deleting needs ADMIN. Students have
no access here. Design: docs/knowledge-sources/01-audit.md §3.2.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_auth_db, get_storage, require_roles
from app.core.roles import RoleCode
from app.db.models import DocumentFileType, ProcessingStatus, User
from app.schemas.knowledge_documents import (
    DESCRIPTION_MAX_LENGTH,
    KEYWORD_MAX_LENGTH,
    MAX_KEYWORDS,
    PAGE_SIZE_MAX,
    CategoryRef,
    DocumentSort,
    KnowledgeDocumentOut,
    KnowledgeDocumentPage,
    KnowledgeDocumentStats,
    UserRef,
    clean_keywords,
)
from app.services import knowledge_document_service as service
from app.services.knowledge_document_service import DocumentError, DocumentRow
from app.services.storage import MAX_FILE_BYTES, SupabaseStorage

router = APIRouter(prefix="/knowledge-documents", tags=["knowledge-documents"])

require_document_managers = require_roles(RoleCode.ADMIN, RoleCode.ACADEMIC_STAFF)


def _out(row: DocumentRow) -> KnowledgeDocumentOut:
    document = row.document
    return KnowledgeDocumentOut(
        id=document.id,
        title=document.title,
        description=document.description,
        keywords=list(document.keywords or []),
        category=CategoryRef(id=row.category.id, name=row.category.name),
        file_name=document.original_filename,
        file_type=document.file_type,
        mime_type=document.mime_type,
        size_bytes=document.size_bytes,
        processing_status=document.processing_status,
        processing_error=document.processing_error,
        uploaded_by=(
            UserRef(id=row.uploader.id, full_name=row.uploader.full_name or row.uploader.email)
            if row.uploader is not None
            else None
        ),
        created_at=document.created_at,
        updated_at=document.updated_at,
    )


def _http_error(exc: DocumentError) -> HTTPException:
    error = auth_error(exc.status_code, exc.code, exc.message)
    error.detail.update(exc.extra)
    return error


@router.get("", response_model=KnowledgeDocumentPage)
async def list_documents(
    q: str | None = Query(
        default=None,
        max_length=200,
        description="Search title, file name, description and keywords (accents ignored).",
    ),
    category_id: uuid.UUID | None = None,
    file_type: DocumentFileType | None = None,
    status: ProcessingStatus | None = None,
    sort: DocumentSort = DocumentSort.NEWEST,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=PAGE_SIZE_MAX),
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> KnowledgeDocumentPage:
    result = await service.list_documents(
        db,
        q=q,
        category_id=category_id,
        file_type=file_type,
        status=status,
        sort=sort,
        page=page,
        page_size=page_size,
    )
    return KnowledgeDocumentPage(
        items=[_out(row) for row in result.items],
        total=result.total,
        page=page,
        page_size=page_size,
    )


@router.get("/stats", response_model=KnowledgeDocumentStats)
async def document_stats(
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> KnowledgeDocumentStats:
    """Counts by indexing state, plus documents added in the last 7 days."""
    stats = await service.document_stats(db)
    return KnowledgeDocumentStats(**stats.__dict__)


@router.get("/{document_id}", response_model=KnowledgeDocumentOut)
async def get_document(
    document_id: uuid.UUID,
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> KnowledgeDocumentOut:
    try:
        return _out(await service.get_document(db, document_id))
    except DocumentError as exc:
        raise _http_error(exc) from exc


def _parse_keywords(raw: str) -> list[str]:
    keywords = clean_keywords(raw.split(","))
    if len(keywords) > MAX_KEYWORDS or any(len(k) > KEYWORD_MAX_LENGTH for k in keywords):
        raise auth_error(
            422,
            "invalid_keywords",
            f"Tối đa {MAX_KEYWORDS} từ khóa, mỗi từ khóa tối đa {KEYWORD_MAX_LENGTH} ký tự.",
        )
    return keywords


@router.post("", response_model=KnowledgeDocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(description="PDF, DOC, DOCX, PPTX, XLSX, JPG or PNG, at most 50MB."),
    title: str = Form(max_length=1000),
    category_id: uuid.UUID = Form(),
    description: str = Form(default="", max_length=DESCRIPTION_MAX_LENGTH),
    keywords: str = Form(default="", description="Comma-separated."),
    user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
) -> KnowledgeDocumentOut:
    """Upload a file with its title and category; it waits in `pending` for indexing.

    The type is checked on the extension and the content (magic bytes); an identical file
    (same SHA-256) already in the knowledge base is refused with 409 duplicate_file.
    """
    # Read one byte past the limit so an oversized file is detected without keeping it all.
    data = await file.read(MAX_FILE_BYTES + 1)
    try:
        row = await service.upload_document(
            db,
            storage,
            file_name=file.filename,
            data=data,
            title=title,
            category_id=category_id,
            description=description,
            keywords=_parse_keywords(keywords),
            uploader_id=user.id,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return _out(row)
