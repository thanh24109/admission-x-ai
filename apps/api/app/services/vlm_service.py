"""Gemini stage of the document pipeline (Task 3, docs/ingestion/03-gemini-vlm.md).

The extract stage leaves pages Gemini has to read as `needs_vlm` and queues a `vlm` job for the
version. `VlmStage` (worker) then, page by page:

1. renders the PDF page (PyMuPDF, `VLM_RENDER_DPI`) or takes the JPG/PNG,
2. asks Gemini through the model list (`GEMINI_VLM_MODELS`; a model over its quota is skipped),
3. writes the page into the draft Markdown (same `<!-- page: N -->` markers) and records its
   provenance (`method=gemini`, the model that answered, warnings) right away, so a job that is
   put back in the queue (every model over quota) or restarted carries on where it stopped.

A page Gemini cannot read is marked `failed` (warning `vlm_failed`) and the others go on. When
no page is left, the version waits for the ADMIN review (`extracted` + `needs_extraction_review`).
`request_vlm` (API, ADMIN) sends the pages still waiting or failed to Gemini again, e.g. after
GEMINI_API_KEY was set.

Job logs and errors carry codes, page numbers and model names only, never document text.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import uuid
from collections.abc import AsyncIterator, Callable
from contextlib import AbstractAsyncContextManager
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.ingestion.models import (
    WARN_NEEDS_VLM,
    WARN_VLM_FAILED,
    WARN_VLM_NO_TEXT,
    PageResult,
)
from app.ai.ingestion.pdf import render_page
from app.ai.ingestion.router import EmptyDocument, build_markdown, overall_status, split_draft
from app.ai.ingestion.vlm import GeminiPageReader, PageReading, VlmPageFailed, prepare_image
from app.ai.vlm.gemini import GeminiClient
from app.ai.vlm.pool import (
    AllModelsBusy,
    ImagePart,
    ModelPool,
    NoUsableModel,
    Switch,
    VlmAuthError,
)
from app.core.config import Settings
from app.db.models import (
    DocumentPage,
    DocumentVersion,
    ExtractionStatus,
    IngestionJob,
    JobStage,
    KnowledgeDocument,
    PageKind,
    PageMethod,
    PageStatus,
    ReviewStatus,
)
from app.services import ingestion_jobs as jobs
from app.services.extraction_service import (
    ExtractionInProgress,
    StorageFactory,
    _compact_pages,
    _version_warnings,
)
from app.services.ingestion_jobs import JobError, RetryLater
from app.services.ingestion_status import sync_document_state
from app.services.ingestion_worker import JobContext
from app.services.knowledge_document_service import (
    DocumentError,
    DocumentNotFound,
    ensure_editable,
)
from app.services.storage import MARKDOWN_CONTENT_TYPE, StorageError

# Vietnamese text stored in knowledge_documents.processing_error when the Gemini stage stops.
VLM_FAILURE_MESSAGES = {
    "gemini_not_configured": "Chưa cấu hình GEMINI_API_KEY nên Gemini chưa đọc được các trang.",
    "gemini_auth": "Gemini từ chối khóa API (khóa sai, hết hạn hoặc chưa bật Gemini API).",
    "gemini_models_unavailable": (
        "Không model nào trong GEMINI_VLM_MODELS dùng được (sai tên hoặc đã ngừng). "
        "Sửa danh sách model, khởi động lại worker rồi gửi lại cho Gemini."
    ),
    "vlm_failed": "Gemini chưa đọc được trang nào. Đã thử lại nhiều lần.",
    "empty_document": "Gemini không tìm thấy chữ trên các trang của tài liệu.",
    "file_missing": "Không tìm thấy tệp gốc hoặc Markdown nháp.",
    "source_changed": "Tệp gốc đã thay đổi so với lúc trích xuất.",
    "storage_unavailable": "Không truy cập được kho lưu trữ. Đã thử lại nhiều lần.",
    "lease_expired": "Tiến trình đọc bằng Gemini dừng giữa chừng nhiều lần.",
    "internal_error": "Lỗi nội bộ khi Gemini đọc trang.",
}
DEFAULT_VLM_FAILURE = "Gemini đọc trang thất bại."

# Pages the Gemini stage works on: still waiting, or failed in an earlier run.
PENDING_STATUSES = (PageStatus.NEEDS_VLM.value, PageStatus.FAILED.value)

SWITCH_REASONS = {
    "quota": "hết hạn mức (429)",
    "unavailable": "quá tải hoặc không phản hồi",
    "missing": "không tồn tại hoặc đã ngừng (404), kiểm tra GEMINI_VLM_MODELS",
}
WAIT_REASONS = {
    "quota": "hết hạn mức",
    "unavailable": "quá tải",
    "missing": "có model không tồn tại",
}


class PageReader(Protocol):
    async def read(self, image: ImagePart) -> PageReading: ...


# Opens a reader for one job; None when Gemini is not configured (no API key).
ReaderFactory = Callable[[], AbstractAsyncContextManager[PageReader]]


def gemini_reader_factory(settings: Settings) -> ReaderFactory | None:
    """Reader backed by the Gemini REST API. The model pool lives as long as the worker."""
    if not settings.gemini_api_key:
        return None
    pool = ModelPool(settings.vlm_models)
    key = settings.gemini_api_key

    @contextlib.asynccontextmanager
    async def open_reader() -> AsyncIterator[PageReader]:
        async with GeminiClient(
            key, base_url=settings.gemini_api_base, timeout=settings.gemini_timeout_seconds
        ) as client:
            yield GeminiPageReader(
                client.generate_json, pool, max_rereads=settings.vlm_max_rereads_per_page
            )

    return open_reader


def _switch_log(page_no: int, switch: Switch) -> str:
    return f"Trang {page_no}: model {switch.model} {SWITCH_REASONS.get(switch.reason, switch.reason)}, chuyển model khác"


def _row_result(row: DocumentPage, markdown: str) -> PageResult:
    return PageResult(
        row.page_no,
        PageKind(row.kind),
        PageMethod(row.method),
        PageStatus(row.status),
        markdown=markdown,
        model=row.model,
        warnings=list(row.warnings or []),
    )


def _base_warnings(warnings: list[str]) -> list[str]:
    """Warnings of the extract stage that still hold once Gemini has read the page."""
    return [w for w in warnings if w not in (WARN_NEEDS_VLM, WARN_VLM_FAILED, WARN_VLM_NO_TEXT)]


class VlmStage:
    """Stage handler of `vlm` jobs (registered in workers/ingestion/worker.py)."""

    def __init__(
        self,
        storage_for: StorageFactory,
        reader_factory: ReaderFactory | None,
        *,
        documents_bucket: str,
        markdown_bucket: str,
        render_dpi: int = 200,
        models: list[str] | None = None,
    ) -> None:
        self._storage_for = storage_for
        self._reader_factory = reader_factory
        self._documents_bucket = documents_bucket
        self._markdown_bucket = markdown_bucket
        self._dpi = render_dpi
        self._models = models or []

    async def run(self, ctx: JobContext) -> None:
        async with ctx.sessions() as db:
            version = await db.get(DocumentVersion, ctx.job.version_id)
            document = await db.get(KnowledgeDocument, ctx.job.document_id)
            rows = list(
                await db.scalars(
                    select(DocumentPage)
                    .where(DocumentPage.version_id == ctx.job.version_id)
                    .order_by(DocumentPage.page_no)
                )
            )
        if version is None or document is None or not document.storage_key:
            raise JobError("file_missing", "Tài liệu hoặc phiên bản không còn tồn tại.")
        if not version.extracted_md_key:
            raise JobError("file_missing", "Phiên bản chưa có Markdown nháp.")
        pending = [row for row in rows if row.status in PENDING_STATUSES]
        if not pending:
            await ctx.progress(step="Hoàn tất", message="Không còn trang nào chờ Gemini")
            await self._finish(ctx, version.id, document.id)
            return
        if self._reader_factory is None:
            raise JobError("gemini_not_configured", "Chưa cấu hình GEMINI_API_KEY cho worker.")

        data = await self._download(self._documents_bucket, document.storage_key, "tệp gốc")
        if version.source_sha256 and hashlib.sha256(data).hexdigest() != version.source_sha256:
            raise JobError("source_changed", "SHA-256 của tệp gốc không khớp phiên bản.")
        draft = (
            await self._download(self._markdown_bucket, version.extracted_md_key, "Markdown nháp")
        ).decode()
        texts = split_draft(draft)
        results = {row.page_no: _row_result(row, texts.get(row.page_no, "")) for row in rows}

        total = len(pending)
        models = f" · model: {', '.join(self._models)}" if self._models else ""
        await ctx.progress(
            done=0,
            total=total,
            step="Gemini đọc trang",
            message=(
                f"Gemini đọc {total} trang (trang "
                f"{_compact_pages([row.page_no for row in pending])}){models}"
            ),
        )
        async with self._reader_factory() as reader:
            for done, row in enumerate(pending, start=1):
                result = await self._read_page(ctx, reader, document.file_type, data, row)
                results[row.page_no] = result
                await self._upload(
                    version.extracted_md_key,
                    build_markdown(document.title, [results[n] for n in sorted(results)]),
                )
                await self._save_page(ctx, version.id, result)
                await ctx.progress(
                    done=done, step=f"Trang {row.page_no}", message=_page_log(result)
                )
        await self._finish(ctx, version.id, document.id)

    async def _read_page(
        self,
        ctx: JobContext,
        reader: PageReader,
        file_type: str | None,
        data: bytes,
        row: DocumentPage,
    ) -> PageResult:
        kept = _base_warnings(list(row.warnings or []))
        kind = PageKind(row.kind)
        try:
            if file_type == "pdf":
                png = await asyncio.to_thread(render_page, data, row.page_no, self._dpi)
                image = ImagePart(png, "image/png")
            else:
                image = await asyncio.to_thread(prepare_image, data)
        except Exception as exc:
            raise JobError(
                "unreadable_file", f"Không tạo được ảnh trang {row.page_no} ({type(exc).__name__})."
            ) from exc
        try:
            reading = await reader.read(image)
        except NoUsableModel as exc:
            for switch in exc.switches:
                await ctx.log(_switch_log(row.page_no, switch), "WARNING")
            await ctx.log(exc.message, "ERROR")
            raise JobError("gemini_models_unavailable", exc.message) from exc
        except AllModelsBusy as exc:
            for switch in exc.switches:
                await ctx.log(_switch_log(row.page_no, switch), "WARNING")
            wait = round(exc.retry_after) + 5
            why = ", ".join(sorted({WAIT_REASONS.get(r, r) for r in exc.reasons})) or "quá tải"
            await ctx.log(
                f"Không model Gemini nào dùng được lúc này ({why}); thử lại sau {wait} giây",
                "WARNING",
            )
            raise RetryLater("gemini_busy", f"mọi model {why}.", wait) from exc
        except VlmAuthError as exc:
            raise JobError("gemini_auth", exc.message) from exc
        except VlmPageFailed as exc:
            await ctx.log(f"Trang {row.page_no}: Gemini không đọc được ({exc.code})", "WARNING")
            return PageResult(
                row.page_no,
                kind,
                PageMethod.NONE,
                PageStatus.FAILED,
                warnings=[*kept, WARN_VLM_FAILED],
            )
        for switch in reading.switches:
            await ctx.log(_switch_log(row.page_no, switch), "WARNING")
        if reading.rereads:
            await ctx.log(f"Trang {row.page_no}: đọc lại {reading.rereads} vùng chữ nhỏ hoặc mờ")
        warnings = [*kept, *reading.warnings]
        status = (
            PageStatus.SKIPPED if WARN_VLM_NO_TEXT in reading.warnings else PageStatus.EXTRACTED
        )
        return PageResult(
            row.page_no,
            kind,
            PageMethod.GEMINI,
            status,
            markdown=reading.markdown,
            model=reading.model,
            warnings=list(dict.fromkeys(warnings)),
        )

    async def _download(self, bucket: str, key: str, what: str) -> bytes:
        async with self._storage_for(bucket) as storage:
            try:
                return await storage.download(key)
            except StorageError as exc:
                if exc.status_code in (400, 404):
                    raise JobError("file_missing", f"Không tìm thấy {what}.") from exc
                raise JobError(
                    "storage_unavailable", f"Không tải được {what}.", retryable=True
                ) from exc

    async def _upload(self, key: str, markdown: str) -> None:
        async with self._storage_for(self._markdown_bucket) as storage:
            try:
                await storage.upload(key, markdown.encode(), MARKDOWN_CONTENT_TYPE, upsert=True)
            except StorageError as exc:
                raise JobError(
                    "storage_unavailable", "Không lưu được Markdown.", retryable=True
                ) from exc

    async def _save_page(self, ctx: JobContext, version_id: uuid.UUID, result: PageResult) -> None:
        async with ctx.sessions() as db:
            row = await db.get(DocumentPage, (version_id, result.page_no), with_for_update=True)
            if row is None:
                raise JobError("file_missing", "Phiên bản đã bị xóa trong lúc Gemini đọc.")
            row.kind = result.kind.value
            row.method = result.method.value
            row.model = result.model
            row.status = result.status.value
            row.char_count = result.char_count
            row.warnings = list(dict.fromkeys(result.warnings))
            await db.commit()

    async def _finish(self, ctx: JobContext, version_id: uuid.UUID, document_id: uuid.UUID) -> None:
        async with ctx.sessions() as db:
            document = await db.scalar(
                select(KnowledgeDocument)
                .where(KnowledgeDocument.id == document_id)
                .with_for_update()
            )
            version = await db.get(DocumentVersion, version_id, with_for_update=True)
            if document is None or version is None:
                raise JobError("file_missing", "Tài liệu đã bị xóa trong lúc Gemini đọc.")
            rows = list(
                await db.scalars(
                    select(DocumentPage)
                    .where(DocumentPage.version_id == version_id)
                    .order_by(DocumentPage.page_no)
                )
            )
            pages = [_row_result(row, "") for row in rows]
            failed = [p.page_no for p in pages if p.status == PageStatus.FAILED]
            try:
                status = overall_status(pages)
            except EmptyDocument as exc:
                if failed:
                    # Nothing read yet: retry the job (failed pages are read again).
                    raise JobError(
                        "vlm_failed", "Gemini chưa đọc được trang nào.", retryable=True
                    ) from exc
                raise JobError("empty_document", "Không trang nào có chữ.") from exc
            version.warnings = _version_warnings(pages)
            version.extraction_status = status.value
            version.review_status = (
                ReviewStatus.NEEDS_EXTRACTION_REVIEW.value
                if status == ExtractionStatus.EXTRACTED
                else ReviewStatus.NOT_REVIEWED.value
            )
            if document.current_version_id == version.id:
                sync_document_state(document, version)
            await db.commit()
        await ctx.progress(
            step="Hoàn tất",
            message=(
                f"Gemini xong; {len(failed)} trang chưa đọc được "
                f"(trang {_compact_pages(failed)}), chờ ADMIN kiểm tra"
                if failed
                else "Gemini đã đọc xong, Markdown nháp chờ ADMIN kiểm tra"
            ),
            level="WARNING" if failed else "SUCCESS",
        )

    async def on_failed(self, db: AsyncSession, job: IngestionJob, code: str) -> None:
        version = await db.get(DocumentVersion, job.version_id, with_for_update=True)
        if version is None:
            return
        if code == "empty_document":
            version.extraction_status = ExtractionStatus.EXTRACTION_FAILED.value
        # Otherwise the pages keep waiting for Gemini; the ADMIN can send them again.
        document = await db.get(KnowledgeDocument, job.document_id, with_for_update=True)
        if document is not None and document.current_version_id == version.id:
            sync_document_state(
                document, version, error=VLM_FAILURE_MESSAGES.get(code, DEFAULT_VLM_FAILURE)
            )


def _page_log(page: PageResult) -> str:
    n = page.page_no
    if page.status == PageStatus.FAILED:
        return f"Trang {n}: Gemini không đọc được, đánh dấu lỗi"
    if page.status == PageStatus.SKIPPED:
        return f"Trang {n}: Gemini không thấy chữ trên trang ({page.model})"
    return f"Trang {n}: Gemini đọc xong ({page.model}, {page.char_count} ký tự)"


# --- API: send the waiting pages to Gemini again ------------------------------------------------


class NothingForGemini(DocumentError):
    status_code = 409
    code = "nothing_for_gemini"
    message = "Phiên bản hiện tại không có trang nào chờ Gemini hoặc bị lỗi."


async def request_vlm(
    db: AsyncSession, document_id: uuid.UUID, *, actor_id: uuid.UUID
) -> IngestionJob:
    """ADMIN: read the pages of the current version still waiting for (or failed in) Gemini."""
    document = await db.scalar(
        select(KnowledgeDocument).where(KnowledgeDocument.id == document_id).with_for_update()
    )
    if document is None:
        raise DocumentNotFound()
    ensure_editable(document)
    if document.current_version_id is None:
        raise NothingForGemini()
    for stage in (JobStage.EXTRACT, JobStage.VLM):
        if await jobs.active_job(db, document.id, stage) is not None:
            raise ExtractionInProgress()
    version = await db.get(DocumentVersion, document.current_version_id, with_for_update=True)
    if version is None or version.review_status not in (
        ReviewStatus.NOT_REVIEWED.value,
        ReviewStatus.NEEDS_EXTRACTION_REVIEW.value,
    ):
        raise NothingForGemini()
    pending = await db.scalar(
        select(DocumentPage.page_no)
        .where(DocumentPage.version_id == version.id, DocumentPage.status.in_(PENDING_STATUSES))
        .limit(1)
    )
    if pending is None:
        raise NothingForGemini()
    job = await jobs.enqueue_job(
        db, document.id, JobStage.VLM, version_id=version.id, created_by=actor_id
    )
    version.extraction_status = ExtractionStatus.NEEDS_VLM.value
    version.review_status = ReviewStatus.NOT_REVIEWED.value
    sync_document_state(document, version)
    await db.commit()
    return job
