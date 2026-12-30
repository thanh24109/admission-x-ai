"""Extraction stage of the document pipeline (Task 2, docs/ingestion/01-audit.md §6–7).

- `preview_extraction` (API, ADMIN only): pre-check of the pages (readable text, scan, broken
  text layer, pictures) and the suggested mode. Nothing is extracted.
- `request_extraction` (API, ADMIN only): the ADMIN's choice of mode (auto, parser only, Gemini
  for listed pages) is checked against the file and the page limit, then a new
  `document_versions` row and an `extract` job carrying the plan are created in one transaction.
- `ExtractStage` (worker): downloads the original, extracts page by page under the plan,
  writes the provenance of every page, stores the draft Markdown in the Markdown bucket and moves
  the version to `extracted` (waiting for the ADMIN review) or `needs_vlm`, queueing the Gemini
  stage (`vlm` job, app/services/vlm_service.py) for the pages it has to read.

Job logs and errors carry codes, page numbers and short messages only, never document text.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.ingestion.image import UnreadableImage
from app.ai.ingestion.models import (
    WARN_UNREADABLE_TEXT_LAYER,
    WARN_VLM_NOT_SELECTED,
    ExtractionMode,
    ExtractionPlan,
    PageResult,
)
from app.ai.ingestion.router import (
    EXTRACTABLE_FILE_TYPES,
    EmptyDocument,
    InvalidPlan,
    NothingReadableWithoutVlm,
    Preview,
    build_markdown,
    default_mode,
    make_plan,
    open_source,
    overall_status,
    preview,
    warning_counts,
)
from app.db.models import (
    ACTIVE_JOB_STATUSES,
    DocumentPage,
    DocumentVersion,
    ExtractionStatus,
    IngestionJob,
    JobStage,
    KnowledgeDocument,
    PageStatus,
    ReviewStatus,
    User,
)
from app.services import ingestion_jobs as jobs
from app.services.ingestion_jobs import JobAlreadyActive, JobError
from app.services.ingestion_status import sync_document_state
from app.services.ingestion_worker import JobContext
from app.services.knowledge_document_service import (
    DocumentError,
    DocumentNotFound,
    FileMissing,
    StorageFailure,
    ensure_editable,
)
from app.services.storage import (
    MARKDOWN_CONTENT_TYPE,
    StorageError,
    SupabaseStorage,
    markdown_object_key,
)

# Vietnamese text stored in knowledge_documents.processing_error when extraction fails.
FAILURE_MESSAGES = {
    "unsupported_for_extraction": "Định dạng tệp này chưa được hỗ trợ trích xuất.",
    "file_missing": "Không tìm thấy tệp gốc trong kho lưu trữ.",
    "source_changed": "Tệp gốc đã thay đổi so với lúc yêu cầu trích xuất.",
    "unreadable_file": "Không đọc được tệp (tệp hỏng hoặc sai định dạng).",
    "empty_document": "Tài liệu không có nội dung để trích xuất.",
    "nothing_readable_without_vlm": (
        "Các trang đều là ảnh scan hoặc có lớp chữ hỏng, nên kiểu không dùng Gemini không đọc "
        "được. Hãy trích xuất lại và chọn kiểu Tự động."
    ),
    "storage_unavailable": "Không truy cập được kho lưu trữ. Đã thử lại nhiều lần.",
    "lease_expired": "Tiến trình xử lý dừng giữa chừng nhiều lần.",
    "internal_error": "Lỗi nội bộ khi trích xuất.",
}
DEFAULT_FAILURE_MESSAGE = "Trích xuất thất bại."


class UnsupportedForExtraction(DocumentError):
    status_code = 409
    code = "unsupported_for_extraction"
    message = "Chỉ trích xuất được tệp PDF, DOCX, JPG hoặc PNG."


class UnreadableFile(DocumentError):
    status_code = 422
    code = "unreadable_file"
    message = "Không đọc được tệp gốc (tệp hỏng hoặc sai định dạng)."


class ExtractionInProgress(DocumentError):
    status_code = 409
    code = "extraction_in_progress"
    message = "Tài liệu đang chờ hoặc đang được trích xuất."


class ConfirmationRequired(DocumentError):
    status_code = 409
    code = "confirmation_required"
    message = "Tài liệu dài hơn giới hạn, cần xác nhận trước khi trích xuất."


PLAN_MESSAGES = {
    "mode_not_allowed": "Kiểu trích xuất này không dùng được cho định dạng tệp.",
    "no_pages_selected": "Chọn ít nhất một trang để Gemini đọc.",
    "page_out_of_range": "Có trang nằm ngoài số trang của tài liệu.",
}


class InvalidExtractionPlan(DocumentError):
    status_code = 422
    code = "invalid_extraction_plan"
    message = "Kiểu trích xuất không hợp lệ."


MODE_LABELS = {
    ExtractionMode.AUTO: "Tự động trên máy (lớp chữ, Tesseract OCR)",
    ExtractionMode.PARSER_ONLY: "Tự động trên máy (lớp chữ, Tesseract OCR)",
    ExtractionMode.BY_PAGE: "Chọn trang cho Gemini",
    ExtractionMode.VLM: "Gemini đọc ảnh",
}


def plan_from_options(options: dict[str, Any] | None) -> ExtractionPlan:
    """Plan stored on an extract job (jobs queued before modes existed ran as auto)."""
    options = options or {}
    try:
        mode = ExtractionMode(options.get("mode", ExtractionMode.AUTO.value))
    except ValueError:
        mode = ExtractionMode.AUTO
    return ExtractionPlan(mode, frozenset(int(n) for n in options.get("vlm_pages", [])))


def _plan_options(plan: ExtractionPlan, confirm_large: bool) -> dict[str, Any]:
    return {
        "confirm_large": confirm_large,
        "mode": plan.mode.value,
        "vlm_pages": sorted(plan.vlm_pages),
    }


def _compact_pages(pages: list[int]) -> str:
    """[3, 4, 5, 7] -> "3-5, 7" (for job logs)."""
    parts: list[str] = []
    start = prev = None
    for page in sorted(pages):
        if prev is not None and page == prev + 1:
            prev = page
            continue
        if start is not None:
            parts.append(f"{start}-{prev}" if prev != start else str(start))
        start = prev = page
    if start is not None:
        parts.append(f"{start}-{prev}" if prev != start else str(start))
    return ", ".join(parts)


@dataclass(frozen=True)
class ExtractionRequest:
    job: IngestionJob
    version: DocumentVersion


async def _download(storage: SupabaseStorage, key: str) -> bytes:
    try:
        return await storage.download(key)
    except StorageError as exc:
        if exc.status_code in (400, 404):
            raise FileMissing() from exc
        raise StorageFailure(
            "Không đọc được tệp gốc từ kho lưu trữ. Vui lòng thử lại sau."
        ) from exc


def _check_extractable(document: KnowledgeDocument | None) -> KnowledgeDocument:
    if document is None:
        raise DocumentNotFound()
    ensure_editable(document)
    if document.file_type not in EXTRACTABLE_FILE_TYPES:
        raise UnsupportedForExtraction()
    if not document.storage_key:
        raise FileMissing()
    return document


async def _preview_file(document: KnowledgeDocument, storage: SupabaseStorage) -> Preview:
    data = await _download(storage, document.storage_key)
    try:
        return await asyncio.to_thread(preview, document.file_type, data)
    except Exception as exc:
        raise UnreadableFile() from exc


@dataclass(frozen=True)
class ExtractionPreview:
    document: KnowledgeDocument
    preview: Preview
    max_pages: int

    @property
    def needs_confirmation(self) -> bool:
        return self.preview.page_count > self.max_pages


async def preview_extraction(
    db: AsyncSession, storage: SupabaseStorage, document_id: uuid.UUID, *, max_pages: int
) -> ExtractionPreview:
    """Pre-check of the pages and suggested mode, before the ADMIN picks how to extract."""
    document = _check_extractable(await db.get(KnowledgeDocument, document_id))
    result = await _preview_file(document, storage)
    if document.page_count != result.page_count:
        document.page_count = result.page_count
        await db.commit()
    return ExtractionPreview(document, result, max_pages)


async def request_extraction(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    mode: ExtractionMode | None = None,
    vlm_pages: list[int] | None = None,
    confirm_large: bool,
    max_pages: int,
) -> ExtractionRequest:
    """Queue the extraction of a document under the ADMIN's plan, as a new version."""
    document = _check_extractable(
        await db.scalar(
            select(KnowledgeDocument).where(KnowledgeDocument.id == document_id).with_for_update()
        )
    )
    # Gemini still reading the previous version counts as an extraction in progress.
    for stage in (JobStage.EXTRACT, JobStage.VLM):
        if await jobs.active_job(db, document.id, stage) is not None:
            raise ExtractionInProgress()

    if document.page_count is None:
        document.page_count = (await _preview_file(document, storage)).page_count
    try:
        plan = make_plan(
            document.file_type,
            mode or default_mode(document.file_type),
            vlm_pages or [],
            document.page_count,
        )
    except InvalidPlan as exc:
        reason = str(exc)
        raise InvalidExtractionPlan(PLAN_MESSAGES.get(reason), reason=reason) from exc
    if document.page_count > max_pages and not confirm_large:
        await db.commit()  # keep the page count for the next request and the UI
        raise ConfirmationRequired(page_count=document.page_count, max_pages=max_pages)

    last = await db.scalar(
        select(func.max(DocumentVersion.version_no)).where(
            DocumentVersion.document_id == document.id
        )
    )
    version = DocumentVersion(
        document_id=document.id,
        version_no=(last or 0) + 1,
        source_sha256=document.sha256 or "",
        extraction_status=ExtractionStatus.EXTRACTING.value,
        review_status=ReviewStatus.NOT_REVIEWED.value,
        page_count=document.page_count,
        warnings=[],
        created_by=actor_id,
    )
    db.add(version)
    await db.flush()
    try:
        job = await jobs.enqueue_job(
            db,
            document.id,
            JobStage.EXTRACT,
            version_id=version.id,
            created_by=actor_id,
            options=_plan_options(plan, confirm_large),
        )
    except JobAlreadyActive as exc:
        raise ExtractionInProgress() from exc
    sync_document_state(document, version)
    await db.commit()
    return ExtractionRequest(job=job, version=version)


METHOD_NAMES = {
    "pymupdf": "PyMuPDF",
    "markitdown": "MarkItDown",
    "docling": "Docling",
    "gemini": "Gemini",
    "tesseract": "Tesseract OCR",
    "native": "chữ trong file",
}


def _page_log(page: PageResult) -> str:
    n = page.page_no
    what = (
        "lớp chữ bị lỗi mã hóa"
        if WARN_UNREADABLE_TEXT_LAYER in page.warnings
        else {"image": "ảnh", "text": "trang có chữ"}.get(page.kind.value, "bản scan")
    )
    if page.status == PageStatus.EXTRACTED:
        method = METHOD_NAMES.get(page.method.value, page.method.value)
        if page.confidence is not None:
            method += f", tin cậy {page.confidence}%"
        if page.dropped_lines:
            method += f", bỏ {page.dropped_lines} dòng mộc/chữ ký"
        return f"Trang {n}: đã trích xuất ({method}, {page.char_count} ký tự)"
    if page.status == PageStatus.SKIPPED:
        if WARN_VLM_NOT_SELECTED in page.warnings:
            return f"Trang {n}: {what}, không chọn Gemini nên bỏ qua"
        return f"Trang {n}: trang trống, bỏ qua"
    return f"Trang {n}: {what}, chờ Gemini đọc"


StorageFactory = Callable[[str], SupabaseStorage]


class ExtractStage:
    """Stage handler of `extract` jobs (registered in workers/ingestion/worker.py)."""

    def __init__(
        self, storage_for: StorageFactory, *, documents_bucket: str, markdown_bucket: str
    ) -> None:
        self._storage_for = storage_for
        self._documents_bucket = documents_bucket
        self._markdown_bucket = markdown_bucket

    async def run(self, ctx: JobContext) -> None:
        async with ctx.sessions() as db:
            version = await db.get(DocumentVersion, ctx.job.version_id)
            document = await db.get(KnowledgeDocument, ctx.job.document_id)
        if version is None or document is None or not document.storage_key:
            raise JobError("file_missing", "Tài liệu hoặc phiên bản không còn tồn tại.")

        data = await self._download(document.storage_key)
        if version.source_sha256 and hashlib.sha256(data).hexdigest() != version.source_sha256:
            raise JobError("source_changed", "SHA-256 của tệp gốc không khớp phiên bản.")
        try:
            source = await asyncio.to_thread(open_source, document.file_type, data)
        except Exception as exc:
            raise JobError("unreadable_file", f"Không mở được tệp ({type(exc).__name__}).") from exc

        plan = plan_from_options(ctx.job.options)
        total = source.page_count
        chosen = (
            f" (Gemini: trang {_compact_pages(sorted(plan.vlm_pages))})"
            if plan.mode == ExtractionMode.BY_PAGE
            else ""
        )
        await ctx.progress(
            done=0,
            total=total,
            step="Phân loại trang",
            message=(
                f"Bắt đầu trích xuất {document.file_type.upper()}, {total} trang · "
                f"kiểu {MODE_LABELS[plan.mode]}{chosen}"
            ),
        )
        pages: list[PageResult] = []
        try:
            for page_no in range(1, total + 1):
                try:
                    page = await asyncio.to_thread(source.extract_page, page_no, plan)
                except UnreadableImage as exc:
                    raise JobError("unreadable_file", "Không đọc được ảnh.") from exc
                except JobError:
                    raise
                except Exception as exc:
                    raise JobError(
                        "unreadable_file", f"Không đọc được trang {page_no} ({type(exc).__name__})."
                    ) from exc
                pages.append(page)
                await ctx.progress(done=page_no, step=f"Trang {page_no}", message=_page_log(page))
        finally:
            source.close()

        try:
            status = overall_status(pages)
        except NothingReadableWithoutVlm as exc:
            raise JobError(
                "nothing_readable_without_vlm", "Không trang nào đọc được nếu không dùng Gemini."
            ) from exc
        except EmptyDocument as exc:
            raise JobError("empty_document", "Không trang nào có nội dung.") from exc
        key = markdown_object_key(document.id, version.version_no)
        await self._upload(key, build_markdown(document.title, pages))
        await self._save(ctx, version.id, document.id, pages, status, key)
        waiting = sum(page.status == PageStatus.NEEDS_VLM for page in pages)
        await ctx.progress(
            step="Hoàn tất",
            message=(
                f"Đã lưu Markdown nháp; {waiting} trang chuyển sang bước Gemini đọc"
                if waiting
                else "Đã lưu Markdown nháp, chờ ADMIN kiểm tra"
            ),
            level="SUCCESS",
        )

    async def _download(self, key: str) -> bytes:
        async with self._storage_for(self._documents_bucket) as storage:
            try:
                return await storage.download(key)
            except StorageError as exc:
                if exc.status_code in (400, 404):
                    raise JobError("file_missing", "Không tìm thấy tệp gốc.") from exc
                raise JobError(
                    "storage_unavailable", "Không tải được tệp gốc.", retryable=True
                ) from exc

    async def _upload(self, key: str, markdown: str) -> None:
        async with self._storage_for(self._markdown_bucket) as storage:
            try:
                await storage.upload(key, markdown.encode(), MARKDOWN_CONTENT_TYPE, upsert=True)
            except StorageError as exc:
                raise JobError(
                    "storage_unavailable", "Không lưu được Markdown.", retryable=True
                ) from exc

    async def _save(
        self,
        ctx: JobContext,
        version_id: uuid.UUID,
        document_id: uuid.UUID,
        pages: list[PageResult],
        status: ExtractionStatus,
        key: str,
    ) -> None:
        async with ctx.sessions() as db:
            document = await db.scalar(
                select(KnowledgeDocument)
                .where(KnowledgeDocument.id == document_id)
                .with_for_update()
            )
            version = await db.get(DocumentVersion, version_id, with_for_update=True)
            if document is None or version is None:
                raise JobError("file_missing", "Tài liệu đã bị xóa trong lúc trích xuất.")
            # A retried job writes the pages again.
            await db.execute(delete(DocumentPage).where(DocumentPage.version_id == version_id))
            db.add_all(
                DocumentPage(
                    version_id=version_id,
                    page_no=page.page_no,
                    kind=page.kind.value,
                    method=page.method.value,
                    model=page.model,
                    char_count=page.char_count,
                    status=page.status.value,
                    warnings=list(dict.fromkeys(page.warnings)),
                    confidence=page.confidence,
                    original_text=page.original_text,
                )
                for page in pages
            )
            version.extraction_status = status.value
            version.extracted_md_key = key
            version.page_count = len(pages)
            version.warnings = _version_warnings(pages)
            version.review_status = (
                ReviewStatus.NEEDS_EXTRACTION_REVIEW.value
                if status == ExtractionStatus.EXTRACTED
                else ReviewStatus.NOT_REVIEWED.value
            )
            if status == ExtractionStatus.NEEDS_VLM:
                # The Gemini stage (app/services/vlm_service.py) reads the waiting pages.
                with contextlib.suppress(JobAlreadyActive):
                    await jobs.enqueue_job(
                        db,
                        document_id,
                        JobStage.VLM,
                        version_id=version_id,
                        created_by=ctx.job.created_by,
                    )
            if document.current_version_id == version.id:
                sync_document_state(document, version)
            await db.commit()

    async def on_failed(self, db: AsyncSession, job: IngestionJob, code: str) -> None:
        version = await db.get(DocumentVersion, job.version_id, with_for_update=True)
        if version is None:
            return
        version.extraction_status = ExtractionStatus.EXTRACTION_FAILED.value
        document = await db.get(KnowledgeDocument, job.document_id, with_for_update=True)
        if document is not None and document.current_version_id == version.id:
            sync_document_state(
                document, version, error=FAILURE_MESSAGES.get(code, DEFAULT_FAILURE_MESSAGE)
            )


def _version_warnings(pages: list[PageResult]) -> list[dict[str, Any]]:
    return [
        {
            "code": code,
            "pages": [page.page_no for page in pages if code in page.warnings],
            "count": count,
        }
        for code, count in warning_counts(pages).items()
    ]


# --- reads for the API --------------------------------------------------------------------------


class NoExtraction(DocumentError):
    status_code = 404
    code = "no_extraction"
    message = "Tài liệu chưa có phiên bản trích xuất nào."


@dataclass(frozen=True)
class VersionRow:
    version: DocumentVersion
    creator: User | None
    # Plan of the extract job that produced the version (None if the job is gone).
    plan: ExtractionPlan | None = None


@dataclass(frozen=True)
class ExtractionView:
    version: VersionRow
    pages: list[DocumentPage]
    markdown: str | None


@dataclass(frozen=True)
class QueueRow:
    job: IngestionJob
    document_title: str
    file_type: str | None
    version_no: int | None


async def _ensure_document(db: AsyncSession, document_id: uuid.UUID) -> KnowledgeDocument:
    document = await db.get(KnowledgeDocument, document_id)
    if document is None:
        raise DocumentNotFound()
    return document


def _versions_query():
    """Versions with their creator and the options of the extract job that made them."""
    return (
        select(DocumentVersion, User, IngestionJob.options)
        .outerjoin(User, User.id == DocumentVersion.created_by)
        .outerjoin(
            IngestionJob,
            (IngestionJob.version_id == DocumentVersion.id)
            & (IngestionJob.stage == JobStage.EXTRACT.value),
        )
    )


def _version_row(version: DocumentVersion, user: User | None, options) -> VersionRow:
    return VersionRow(version, user, plan_from_options(options) if options is not None else None)


async def list_versions(db: AsyncSession, document_id: uuid.UUID) -> list[VersionRow]:
    await _ensure_document(db, document_id)
    rows = await db.execute(
        _versions_query()
        .where(DocumentVersion.document_id == document_id)
        .order_by(DocumentVersion.version_no.desc())
    )
    return [_version_row(*row) for row in rows.all()]


async def list_jobs(
    db: AsyncSession, document_id: uuid.UUID, *, limit: int = 20
) -> list[IngestionJob]:
    await _ensure_document(db, document_id)
    return list(
        await db.scalars(
            select(IngestionJob)
            .where(IngestionJob.document_id == document_id)
            .order_by(IngestionJob.created_at.desc())
            .limit(limit)
        )
    )


async def get_extraction(
    db: AsyncSession,
    markdown_storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    version_no: int | None = None,
) -> ExtractionView:
    """The current version (or `version_no`) with its pages and draft Markdown."""
    document = await _ensure_document(db, document_id)
    query = _versions_query()
    if version_no is not None:
        query = query.where(
            DocumentVersion.document_id == document_id, DocumentVersion.version_no == version_no
        )
    elif document.current_version_id is not None:
        query = query.where(DocumentVersion.id == document.current_version_id)
    else:
        raise NoExtraction()
    found = (await db.execute(query)).first()
    if found is None:
        raise NoExtraction()
    row = _version_row(*found)
    version = row.version
    pages = list(
        await db.scalars(
            select(DocumentPage)
            .where(DocumentPage.version_id == version.id)
            .order_by(DocumentPage.page_no)
        )
    )
    markdown = None
    if version.extracted_md_key:
        try:
            markdown = (await markdown_storage.download(version.extracted_md_key)).decode()
        except StorageError as exc:
            raise StorageFailure("Không đọc được Markdown nháp từ kho lưu trữ.") from exc
    return ExtractionView(row, pages, markdown)


async def processing_queue(
    db: AsyncSession, *, recent_limit: int = 20
) -> tuple[list[QueueRow], list[QueueRow]]:
    """Waiting/running jobs (oldest first) and the latest finished ones."""
    base = (
        select(
            IngestionJob,
            KnowledgeDocument.title,
            KnowledgeDocument.file_type,
            DocumentVersion.version_no,
        )
        .join(KnowledgeDocument, KnowledgeDocument.id == IngestionJob.document_id)
        .outerjoin(DocumentVersion, DocumentVersion.id == IngestionJob.version_id)
    )
    active = await db.execute(
        base.where(IngestionJob.status.in_(ACTIVE_JOB_STATUSES)).order_by(IngestionJob.created_at)
    )
    recent = await db.execute(
        base.where(IngestionJob.status.not_in(ACTIVE_JOB_STATUSES))
        .order_by(IngestionJob.finished_at.desc().nulls_last())
        .limit(recent_limit)
    )
    return (
        [QueueRow(*row) for row in active.all()],
        [QueueRow(*row) for row in recent.all()],
    )
