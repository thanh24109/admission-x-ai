"""/api/v1/knowledge-documents — the academic documents behind the RAG knowledge base.

ADMIN and ACADEMIC_STAFF can list, read, upload and edit; deleting needs ADMIN. Students have
no access here. Design: docs/knowledge-sources/01-audit.md §3.2.

Document pipeline (docs/ingestion/01-audit.md §6–7): only ADMIN starts an extraction
(`POST /{id}/extract`) and sends waiting pages to Gemini again (`POST /{id}/vlm`); ADMIN and
ACADEMIC_STAFF can follow jobs, versions and the draft.
"""

from __future__ import annotations

import uuid

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import (
    auth_error,
    get_auth_db,
    get_markdown_storage,
    get_storage,
    require_roles,
)
from app.core.config import settings
from app.core.roles import STAFF_ROLES, RoleCode
from app.db.models import (
    DocumentFileType,
    DocumentOrigin,
    DocumentValidity,
    IngestionJob,
    ProcessingStatus,
    User,
)
from app.schemas.knowledge_documents import (
    DESCRIPTION_MAX_LENGTH,
    KEYWORD_MAX_LENGTH,
    MAX_KEYWORDS,
    PAGE_SIZE_MAX,
    BulkCategoryChange,
    BulkIds,
    BulkResult,
    CategoryRef,
    DocumentSort,
    DownloadLink,
    ExtractionAccepted,
    ExtractionOut,
    ExtractionPreviewOut,
    ExtractionRequestIn,
    JobLogEntry,
    JobOut,
    KnowledgeDocumentOut,
    KnowledgeDocumentPage,
    KnowledgeDocumentStats,
    KnowledgeDocumentUpdate,
    PageOut,
    PreviewPage,
    ProcessingQueue,
    QueueJobOut,
    UserRef,
    VersionOut,
    VersionWarning,
    VlmAccepted,
    clean_keywords,
)
from app.services import extraction_service, vlm_service
from app.services import knowledge_document_service as service
from app.services.knowledge_document_service import DocumentError, DocumentRow
from app.services.storage import MAX_FILE_BYTES, SupabaseStorage

router = APIRouter(prefix="/knowledge-documents", tags=["knowledge-documents"])

require_document_managers = require_roles(RoleCode.ADMIN, *STAFF_ROLES)
require_admin = require_roles(RoleCode.ADMIN)


def _out(row: DocumentRow, chunk_count: int = 0) -> KnowledgeDocumentOut:
    document = row.document
    return KnowledgeDocumentOut(
        origin=document.origin,
        doc_code=document.doc_code,
        doc_type=document.doc_type,
        issuing_number=document.issuing_number,
        issued_on=document.issued_on,
        posted_on=document.posted_on,
        structure_kind=document.structure_kind,
        validity=document.validity,
        validity_note=document.validity_note,
        source_url=document.source_url,
        cohort_from=document.cohort_from,
        cohort_to=document.cohort_to,
        chunk_count=chunk_count,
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
        extraction_status=document.extraction_status,
        review_status=document.review_status,
        index_status=document.index_status,
        page_count=document.page_count,
        current_version_id=document.current_version_id,
        uploaded_by=(
            UserRef(id=row.uploader.id, full_name=row.uploader.full_name or row.uploader.email)
            if row.uploader is not None
            else None
        ),
        created_at=document.created_at,
        updated_at=document.updated_at,
    )


def _user_ref(user: User | None) -> UserRef | None:
    return UserRef(id=user.id, full_name=user.full_name or user.email) if user else None


def _job_out(job: IngestionJob) -> JobOut:
    progress = job.progress or {}
    return JobOut(
        id=job.id,
        document_id=job.document_id,
        version_id=job.version_id,
        stage=job.stage,
        status=job.status,
        attempts=job.attempts,
        max_attempts=job.max_attempts,
        done=progress.get("done"),
        total=progress.get("total"),
        step=progress.get("step"),
        log=[JobLogEntry(**entry) for entry in progress.get("log", [])],
        error_code=job.error_code,
        error=job.error,
        run_after=job.run_after,
        created_at=job.created_at,
        started_at=job.started_at,
        finished_at=job.finished_at,
    )


def _version_out(row: extraction_service.VersionRow) -> VersionOut:
    version = row.version
    return VersionOut(
        id=version.id,
        version_no=version.version_no,
        extraction_status=version.extraction_status,
        review_status=version.review_status,
        index_status=version.index_status,
        page_count=version.page_count,
        warnings=[VersionWarning(**warning) for warning in version.warnings or []],
        mode=row.plan.mode if row.plan else None,
        vlm_pages=sorted(row.plan.vlm_pages) if row.plan else [],
        provenance=dict(version.provenance or {}),
        created_by=_user_ref(row.creator),
        created_at=version.created_at,
        updated_at=version.updated_at,
    )


def _queue_out(row: extraction_service.QueueRow) -> QueueJobOut:
    return QueueJobOut(
        **_job_out(row.job).model_dump(),
        document_title=row.document_title,
        file_type=row.file_type,
        version_no=row.version_no,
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
    origin: DocumentOrigin | None = Query(
        default=None, description="upload (added on the web) or epu_corpus (imported)."
    ),
    validity: DocumentValidity | None = None,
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
        origin=origin.value if origin else None,
        validity=validity.value if validity else None,
    )
    return KnowledgeDocumentPage(
        items=[_out(row, result.chunk_counts.get(row.document.id, 0)) for row in result.items],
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


@router.get("/jobs", response_model=ProcessingQueue)
async def processing_queue(
    recent: int = Query(default=20, ge=0, le=100, description="Finished jobs to include."),
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> ProcessingQueue:
    """Jobs waiting or running (oldest first) and the latest finished ones."""
    active, finished = await extraction_service.processing_queue(db, recent_limit=recent)
    return ProcessingQueue(
        active=[_queue_out(row) for row in active], recent=[_queue_out(row) for row in finished]
    )


@router.get("/{document_id}", response_model=KnowledgeDocumentOut)
async def get_document(
    document_id: uuid.UUID,
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> KnowledgeDocumentOut:
    try:
        row = await service.get_document(db, document_id)
        counts = await service.chunk_counts(db, [row.document])
        return _out(row, counts.get(row.document.id, 0))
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


@router.patch("/{document_id}", response_model=KnowledgeDocumentOut)
async def update_document(
    document_id: uuid.UUID,
    payload: KnowledgeDocumentUpdate,
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> KnowledgeDocumentOut:
    """Edit title, description, keywords or category. The file itself cannot be replaced."""
    try:
        return _out(await service.update_document(db, document_id, payload))
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.post("/bulk/category", response_model=BulkResult)
async def bulk_change_category(
    payload: BulkCategoryChange,
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> BulkResult:
    """Move several documents to one category; unknown ids are ignored."""
    try:
        affected = await service.bulk_change_category(db, payload.ids, payload.category_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return BulkResult(affected=affected)


@router.get("/{document_id}/extraction-preview", response_model=ExtractionPreviewOut)
async def extraction_preview(
    document_id: uuid.UUID,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
) -> ExtractionPreviewOut:
    """Pre-check of the pages before extraction (ADMIN only): text, scan, broken text layer,
    pictures, empty; the suggested mode and the pages suggested for Gemini. Extracts nothing."""
    try:
        result = await extraction_service.preview_extraction(
            db,
            storage,
            document_id,
            max_pages=settings.ingestion_max_pages_without_confirmation,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    checks = result.preview.checks
    counts: dict = {}
    for check in checks:
        counts[check.category] = counts.get(check.category, 0) + 1
    return ExtractionPreviewOut(
        page_count=result.preview.page_count,
        max_pages=result.max_pages,
        needs_confirmation=result.needs_confirmation,
        counts=counts,
        pages=[PreviewPage(page_no=check.page_no, category=check.category) for check in checks],
        allowed_modes=list(result.preview.allowed_modes),
        suggested_mode=result.preview.suggested_mode,
        suggested_vlm_pages=result.preview.suggested_vlm_pages,
    )


@router.post(
    "/{document_id}/extract",
    response_model=ExtractionAccepted,
    status_code=status.HTTP_202_ACCEPTED,
)
async def extract_document(
    document_id: uuid.UUID,
    payload: ExtractionRequestIn | None = None,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
) -> ExtractionAccepted:
    """Queue the extraction of the document as a new version (ADMIN only), in the chosen mode.

    PDF, DOCX, JPG and PNG only (409 unsupported_for_extraction). A mode that does not fit the
    file, or a bad page list, gives 422 invalid_extraction_plan (`reason`). A document longer than
    INGESTION_MAX_PAGES_WITHOUT_CONFIRMATION pages needs `confirm_large: true`
    (409 confirmation_required with `page_count` and `max_pages`). One extraction at a time
    per document (409 extraction_in_progress). The worker does the work.
    """
    try:
        request = await extraction_service.request_extraction(
            db,
            storage,
            document_id,
            actor_id=admin.id,
            mode=payload.mode if payload else None,
            vlm_pages=payload.vlm_pages if payload else [],
            confirm_large=bool(payload and payload.confirm_large),
            max_pages=settings.ingestion_max_pages_without_confirmation,
        )
        row = await service.get_document(db, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return ExtractionAccepted(
        document=_out(row),
        version=_version_out(
            extraction_service.VersionRow(
                request.version, admin, extraction_service.plan_from_options(request.job.options)
            )
        ),
        job=_job_out(request.job),
    )


@router.post(
    "/{document_id}/reprocess",
    response_model=ExtractionAccepted,
    status_code=status.HTTP_202_ACCEPTED,
)
async def reprocess_document(
    document_id: uuid.UUID,
    payload: ExtractionRequestIn | None = None,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
) -> ExtractionAccepted:
    """Extract again from the original file, as a new version (same rules as /extract)."""
    return await extract_document(document_id, payload, admin, db, storage)


@router.post(
    "/{document_id}/vlm",
    response_model=VlmAccepted,
    status_code=status.HTTP_202_ACCEPTED,
)
async def send_pages_to_gemini(
    document_id: uuid.UUID,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> VlmAccepted:
    """Let Gemini read the pages of the current version that wait for it or failed (ADMIN).

    For instance after GEMINI_API_KEY was set or a model came back. 409 nothing_for_gemini when
    no page waits (or the version is already reviewed), 409 extraction_in_progress while an
    extraction or a Gemini run is queued or running.
    """
    try:
        job = await vlm_service.request_vlm(db, document_id, actor_id=admin.id)
        row = await service.get_document(db, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return VlmAccepted(document=_out(row), job=_job_out(job))


@router.get("/{document_id}/jobs", response_model=list[JobOut])
async def document_jobs(
    document_id: uuid.UUID,
    limit: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> list[JobOut]:
    """Pipeline jobs of the document, newest first, with progress and log."""
    try:
        jobs = await extraction_service.list_jobs(db, document_id, limit=limit)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return [_job_out(job) for job in jobs]


@router.get("/{document_id}/versions", response_model=list[VersionOut])
async def document_versions(
    document_id: uuid.UUID,
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> list[VersionOut]:
    try:
        rows = await extraction_service.list_versions(db, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return [_version_out(row) for row in rows]


@router.get("/{document_id}/extraction", response_model=ExtractionOut)
async def document_extraction(
    document_id: uuid.UUID,
    version_no: int | None = Query(default=None, ge=1, description="Default: current version."),
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
    markdown_storage: SupabaseStorage = Depends(get_markdown_storage),
) -> ExtractionOut:
    """Pages (provenance) and draft Markdown of an extraction version (404 no_extraction)."""
    try:
        view = await extraction_service.get_extraction(
            db, markdown_storage, document_id, version_no=version_no
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return ExtractionOut(
        version=_version_out(view.version),
        pages=[
            PageOut(
                page_no=page.page_no,
                kind=page.kind,
                method=page.method,
                model=page.model,
                char_count=page.char_count,
                status=page.status,
                warnings=list(page.warnings or []),
                confidence=page.confidence,
                original_text=page.original_text,
            )
            for page in view.pages
        ],
        markdown=view.markdown,
    )


@router.get("/{document_id}/download", response_model=DownloadLink)
async def download_document(
    document_id: uuid.UUID,
    inline: bool = Query(default=False, description="URL for viewing in the browser."),
    _user: User = Depends(require_document_managers),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
) -> DownloadLink:
    """Signed URL to the private file, valid for STORAGE_SIGNED_URL_TTL_SECONDS."""
    try:
        link = await service.download_link(
            db,
            storage,
            document_id,
            expires_in=settings.storage_signed_url_ttl_seconds,
            inline=inline,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return DownloadLink(url=link.url, expires_in=link.expires_in, file_name=link.file_name)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: uuid.UUID,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
    markdown_storage: SupabaseStorage = Depends(get_markdown_storage),
) -> Response:
    """Delete the document, its file and its extracted Markdown (ADMIN only)."""
    try:
        await service.delete_document(db, storage, document_id, markdown_storage)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/bulk/delete", response_model=BulkResult)
async def bulk_delete(
    payload: BulkIds,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_storage),
    markdown_storage: SupabaseStorage = Depends(get_markdown_storage),
) -> BulkResult:
    """Delete several documents, their files and Markdown (ADMIN only); unknown ids ignored."""
    return BulkResult(
        affected=await service.delete_documents(db, storage, payload.ids, markdown_storage)
    )
