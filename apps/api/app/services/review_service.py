"""The ADMIN's review of an uploaded document, on one screen (docs/ingestion/05-upload-pipeline.md).

The ADMIN reads the original next to the extracted text, corrects the text, and sees at once how
it is cut (`preview`: the corpus rules of `app.ai.ingestion.epu_chunks`, nothing saved). They
untick the chunks that should not reach the chat (stamps, empty form fields), fill in what the
document is (number, date, kind, validity, cohorts, the documents it replaces) and publish it
(`publish`): the text is saved as `reviewed.md`, every chunk becomes a section (kept or
excluded), the kept ones `curated.md`, the documents it replaces become superseded, and an
`index` job is queued. Nothing reaches the index without that approval.

`save_extraction` saves the text without publishing (every save is an audit event);
`reject_extraction` (with a reason) sends the document back to be extracted again.

Every action checks the version the ADMIN looked at (`version_id`) is still the current one, so
an approval never applies to a newer extraction by mistake.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.ingestion import document_info
from app.ai.ingestion.epu_chunks import (
    ChunkPlan,
    DraftChunk,
    build_chunks,
    chunk_text,
    draft_lines,
    draft_pages,
)
from app.db.models import (
    DocumentChunk,
    DocumentPage,
    DocumentReviewEvent,
    DocumentSection,
    DocumentType,
    DocumentValidity,
    DocumentVersion,
    ExtractionStatus,
    IndexStatus,
    JobStage,
    KnowledgeDocument,
    PageMethod,
    ReviewAction,
    ReviewStage,
    ReviewStatus,
    SectionDecision,
    User,
)
from app.services import ingestion_jobs as jobs
from app.services.extraction_service import ExtractionInProgress
from app.services.ingestion_jobs import JobAlreadyActive
from app.services.ingestion_status import sync_document_state
from app.services.knowledge_document_service import (
    DocumentError,
    DocumentNotFound,
    StorageFailure,
    ensure_editable,
)
from app.services.storage import (
    MARKDOWN_CONTENT_TYPE,
    StorageError,
    SupabaseStorage,
    markdown_object_key,
)

MAX_MARKDOWN_CHARS = 500_000


class NoVersion(DocumentError):
    status_code = 404
    code = "no_extraction"
    message = "Tài liệu chưa có phiên bản trích xuất nào."


class VersionChanged(DocumentError):
    status_code = 409
    code = "version_changed"
    message = "Tài liệu đã có phiên bản mới hơn. Tải lại trang để duyệt phiên bản hiện tại."


class NotReviewable(DocumentError):
    status_code = 409
    code = "not_reviewable"
    message = "Phiên bản không ở bước duyệt này."


class EmptyReview(DocumentError):
    status_code = 422
    code = "empty_review"
    message = "Markdown sau khi duyệt không có nội dung."


class NothingKept(DocumentError):
    status_code = 422
    code = "nothing_kept"
    message = "Cần giữ lại ít nhất một phần nội dung để index."


class InvalidDocumentInfo(DocumentError):
    status_code = 422
    code = "invalid_document_info"
    message = "Thông tin văn bản không hợp lệ."


class DocCodeTaken(DocumentError):
    status_code = 409
    code = "doc_code_taken"
    message = "Số hiệu này đã thuộc về một văn bản khác trong kho."


@dataclass(frozen=True)
class ReviewEventRow:
    event: DocumentReviewEvent
    actor: User | None


@dataclass(frozen=True)
class ReviewView:
    document: KnowledgeDocument
    version: DocumentVersion
    extracted_markdown: str | None
    # Markdown saved by the ADMIN (None until the first save).
    reviewed_markdown: str | None
    sections: list[DocumentSection]
    events: list[ReviewEventRow]


async def _read(storage: SupabaseStorage, key: str | None) -> str | None:
    if not key:
        return None
    try:
        return (await storage.download(key)).decode()
    except StorageError as exc:
        if exc.status_code in (400, 404):
            return None
        raise StorageFailure("Không đọc được Markdown từ kho lưu trữ.") from exc


async def _write(storage: SupabaseStorage, key: str, markdown: str) -> None:
    try:
        await storage.upload(key, markdown.encode(), MARKDOWN_CONTENT_TYPE, upsert=True)
    except StorageError as exc:
        raise StorageFailure("Không lưu được Markdown vào kho lưu trữ.") from exc


async def _current(
    db: AsyncSession, document_id: uuid.UUID, *, lock: bool = False
) -> tuple[KnowledgeDocument, DocumentVersion]:
    query = select(KnowledgeDocument).where(KnowledgeDocument.id == document_id)
    document = await db.scalar(query.with_for_update() if lock else query)
    if document is None:
        raise DocumentNotFound()
    if document.current_version_id is None:
        raise NoVersion()
    version = await db.get(DocumentVersion, document.current_version_id, with_for_update=lock)
    if version is None:
        raise NoVersion()
    return document, version


# A version waiting for the review. `needs_curation_review` is the second step of the former
# two-step review: such a version is reviewed like the others.
_REVIEWABLE = (ReviewStatus.NEEDS_EXTRACTION_REVIEW, ReviewStatus.NEEDS_CURATION_REVIEW)


async def _for_action(
    db: AsyncSession, document_id: uuid.UUID, version_id: uuid.UUID, *expected: ReviewStatus
) -> tuple[KnowledgeDocument, DocumentVersion]:
    document, version = await _current(db, document_id, lock=True)
    ensure_editable(document)
    if version.id != version_id:
        raise VersionChanged()
    if version.review_status not in {status.value for status in expected}:
        raise NotReviewable()
    for stage in (JobStage.EXTRACT, JobStage.VLM):
        if await jobs.active_job(db, document.id, stage) is not None:
            raise ExtractionInProgress()
    return document, version


def _event(
    version: DocumentVersion,
    stage: ReviewStage,
    action: ReviewAction,
    actor_id: uuid.UUID,
    *,
    note: str | None = None,
    chars_before: int | None = None,
    chars_after: int | None = None,
) -> DocumentReviewEvent:
    return DocumentReviewEvent(
        version_id=version.id,
        stage=stage.value,
        action=action.value,
        note=note,
        chars_before=chars_before,
        chars_after=chars_after,
        actor_id=actor_id,
    )


async def get_review(
    db: AsyncSession, storage: SupabaseStorage, document_id: uuid.UUID
) -> ReviewView:
    document, version = await _current(db, document_id)
    sections = list(
        await db.scalars(
            select(DocumentSection)
            .where(DocumentSection.version_id == version.id)
            .order_by(DocumentSection.section_no)
        )
    )
    events = [
        ReviewEventRow(event, actor)
        for event, actor in (
            await db.execute(
                select(DocumentReviewEvent, User)
                .outerjoin(User, User.id == DocumentReviewEvent.actor_id)
                .where(DocumentReviewEvent.version_id == version.id)
                .order_by(DocumentReviewEvent.created_at.desc())
            )
        ).all()
    ]
    return ReviewView(
        document,
        version,
        await _read(storage, version.extracted_md_key),
        await _read(storage, version.reviewed_md_key),
        sections,
        events,
    )


def _clean(markdown: str) -> str:
    markdown = markdown.replace("\r\n", "\n").strip()
    if not markdown:
        raise EmptyReview()
    if len(markdown) > MAX_MARKDOWN_CHARS:
        raise EmptyReview("Markdown quá dài (tối đa 500.000 ký tự).")
    return markdown + "\n"


# --- the text -------------------------------------------------------------------------------


async def save_extraction(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    markdown: str,
) -> DocumentVersion:
    """Save the ADMIN's corrections without publishing (stored as reviewed.md)."""
    document, version = await _for_action(db, document_id, version_id, *_REVIEWABLE)
    markdown = _clean(markdown)
    before = await _read(storage, version.reviewed_md_key or version.extracted_md_key)
    key = markdown_object_key(document.id, version.version_no, "reviewed.md")
    await _write(storage, key, markdown)
    version.reviewed_md_key = key
    db.add(
        _event(
            version,
            ReviewStage.EXTRACTION,
            ReviewAction.SAVE,
            actor_id,
            chars_before=len(before) if before is not None else None,
            chars_after=len(markdown),
        )
    )
    await db.commit()
    return version


async def reject_extraction(
    db: AsyncSession,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    note: str,
) -> DocumentVersion:
    document, version = await _for_action(db, document_id, version_id, *_REVIEWABLE)
    version.review_status = ReviewStatus.REJECTED.value
    db.add(
        _event(version, ReviewStage.EXTRACTION, ReviewAction.REJECT, actor_id, note=note.strip())
    )
    sync_document_state(document, version)
    await db.commit()
    return version


# --- chunks ----------------------------------------------------------------------------------


@dataclass(frozen=True)
class DocumentInfoInput:
    """What the ADMIN says the document is (the review form)."""

    doc_type: DocumentType | None = None
    issuing_number: str | None = None  # "1835/QĐ-ĐHĐL"
    issued_on: date | None = None
    validity: DocumentValidity = DocumentValidity.IN_FORCE
    validity_note: str | None = None
    cohort_from: int | None = None
    cohort_to: int | None = None
    supersedes: tuple[uuid.UUID, ...] = ()


@dataclass(frozen=True)
class PreviewChunk:
    chunk: DraftChunk
    text: str  # what is embedded and searched
    excluded: bool  # excluded by the ADMIN at the last publication


@dataclass(frozen=True)
class ChunkPreview:
    plan: ChunkPlan
    chunks: list[PreviewChunk]
    suggested: document_info.DocumentInfo


async def _page_methods(db: AsyncSession, version_id: uuid.UUID) -> dict[int, str]:
    rows = await db.execute(
        select(DocumentPage.page_no, DocumentPage.method).where(
            DocumentPage.version_id == version_id
        )
    )
    return {int(page): method for page, method in rows.all()}


def plan_chunks(
    markdown: str,
    *,
    file_type: str | None,
    doc_type: DocumentType | str | None,
    methods: dict[int, str],
) -> ChunkPlan:
    """Cut the reviewed text the way the corpus was cut (pure, for tests and the preview)."""
    ocr = [page for page, method in methods.items() if method == PageMethod.TESSERACT.value]
    raw = [page for page, method in methods.items() if method == PageMethod.GEMINI.value]
    paged = file_type != "docx"  # a DOCX has no pages; a picture is page 1
    pages = draft_pages(markdown, paged=paged, raw_pages=raw, ocr_pages=ocr, vlm_pages=raw)
    scanned = len(ocr) > len(methods) / 2 if methods else False
    lines = draft_lines(pages, scanned=scanned)
    by_page = paged and DocumentType(doc_type) != DocumentType.REGULATION if doc_type else paged
    return build_chunks(lines, doc_type=doc_type, by_page=by_page)


def _texts(
    document: KnowledgeDocument, info: DocumentInfoInput, chunks: list[DraftChunk]
) -> list[str]:
    return [
        chunk_text(
            title=document.title,
            issuing_number=info.issuing_number,
            validity=info.validity,
            validity_note=info.validity_note,
            label=chunk.label,
            body=chunk.body,
        )
        for chunk in chunks
    ]


def current_info(document: KnowledgeDocument) -> DocumentInfoInput:
    return DocumentInfoInput(
        doc_type=DocumentType(document.doc_type) if document.doc_type else None,
        issuing_number=document.issuing_number,
        issued_on=document.issued_on,
        validity=DocumentValidity(document.validity),
        validity_note=document.validity_note,
        cohort_from=document.cohort_from,
        cohort_to=document.cohort_to,
    )


async def preview(
    db: AsyncSession,
    document_id: uuid.UUID,
    *,
    version_id: uuid.UUID,
    markdown: str,
    info: DocumentInfoInput | None = None,
) -> ChunkPreview:
    """The chunks the text would give, without saving anything."""
    document, version = await _current(db, document_id)
    if version.id != version_id:
        raise VersionChanged()
    markdown = _clean(markdown)
    info = info or current_info(document)
    suggested = document_info.guess(markdown, document.title)
    doc_type = info.doc_type or suggested.doc_type
    plan = plan_chunks(
        markdown,
        file_type=document.file_type,
        doc_type=doc_type,
        methods=await _page_methods(db, version.id),
    )
    excluded = {
        row.content
        for row in await db.scalars(
            select(DocumentSection).where(
                DocumentSection.version_id == version.id,
                DocumentSection.decision == SectionDecision.EXCLUDE.value,
            )
        )
    }
    texts = _texts(document, info, plan.chunks)
    return ChunkPreview(
        plan,
        [
            PreviewChunk(chunk, text, chunk.body in excluded)
            for chunk, text in zip(plan.chunks, texts, strict=True)
        ],
        suggested,
    )


# --- publishing ------------------------------------------------------------------------------


def _checked_info(info: DocumentInfoInput) -> DocumentInfoInput:
    number = (info.issuing_number or "").strip() or None
    if number and not document_info.code_of(number):
        raise InvalidDocumentInfo("Số hiệu cần có dạng 1835/QĐ-ĐHĐL.")
    for cohort in (info.cohort_from, info.cohort_to):
        if cohort is not None and not 0 <= cohort <= 99:
            raise InvalidDocumentInfo("Khóa áp dụng là số từ 0 đến 99 (D18 → 18).")
    if (
        info.cohort_from is not None
        and info.cohort_to is not None
        and info.cohort_from > info.cohort_to
    ):
        raise InvalidDocumentInfo("Khóa bắt đầu phải nhỏ hơn hoặc bằng khóa kết thúc.")
    note = (info.validity_note or "").strip() or None
    return DocumentInfoInput(
        info.doc_type,
        number,
        info.issued_on,
        info.validity,
        note,
        info.cohort_from,
        info.cohort_to,
        tuple(dict.fromkeys(info.supersedes)),
    )


async def _apply_info(
    db: AsyncSession, document: KnowledgeDocument, info: DocumentInfoInput, plan: ChunkPlan
) -> None:
    code = document_info.code_of(info.issuing_number)
    if code:
        taken = await db.scalar(
            select(KnowledgeDocument.id).where(
                KnowledgeDocument.doc_code == code, KnowledgeDocument.id != document.id
            )
        )
        if taken is not None:
            raise DocCodeTaken(f"Số hiệu {info.issuing_number} đã thuộc về một văn bản khác.")
    if info.supersedes and not code:
        raise InvalidDocumentInfo("Cần số hiệu văn bản để ghi văn bản nào bị thay thế.")
    if document.id in info.supersedes:
        raise InvalidDocumentInfo("Văn bản không thể thay thế chính nó.")

    old_code = document.doc_code
    document.doc_type = info.doc_type.value if info.doc_type else None
    document.issuing_number = info.issuing_number
    document.doc_code = code
    document.issued_on = info.issued_on
    document.validity = info.validity.value
    document.validity_note = info.validity_note
    document.cohort_from = info.cohort_from
    document.cohort_to = info.cohort_to
    document.structure_kind = plan.structure_kind.value if plan.structure_kind else None

    # Documents this one replaces: superseded (no longer searched). Imported documents too: the
    # importer keeps a replacement made here (scripts/import_epu_corpus.py).
    replaced = (
        list(
            await db.scalars(
                select(KnowledgeDocument)
                .where(KnowledgeDocument.id.in_(info.supersedes))
                .with_for_update()
            )
        )
        if info.supersedes
        else []
    )
    if len(replaced) != len(info.supersedes):
        raise InvalidDocumentInfo("Có văn bản bị thay thế không còn trong kho.")
    for other in replaced:
        other.validity = DocumentValidity.SUPERSEDED.value
        other.superseded_by = code
    # Documents it no longer replaces (a republication with a shorter list): in force again.
    for previous in {old_code, code} - {None}:
        released = await db.scalars(
            select(KnowledgeDocument).where(
                KnowledgeDocument.superseded_by == previous,
                KnowledgeDocument.id.not_in([other.id for other in replaced] or [uuid.uuid4()]),
            )
        )
        for other in released:
            other.superseded_by = None
            other.validity = DocumentValidity.IN_FORCE.value


async def publish(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    markdown: str,
    excluded: set[int],
    info: DocumentInfoInput,
):
    """Save the text, the chunks and what the document is, then queue the index job.

    `excluded`: positions (0-based) in the chunk list of the preview the ADMIN unticked.
    """
    document, version = await _for_action(db, document_id, version_id, *_REVIEWABLE)
    if version.extraction_status != ExtractionStatus.EXTRACTED.value:
        raise NotReviewable("Bản trích xuất chưa hoàn tất (còn trang chờ Gemini).")
    if await jobs.active_job(db, document.id, JobStage.INDEX) is not None:
        raise ExtractionInProgress("Tài liệu đang được index.")
    reviewed = _clean(markdown)
    info = _checked_info(info)
    plan = plan_chunks(
        reviewed,
        file_type=document.file_type,
        doc_type=info.doc_type,
        methods=await _page_methods(db, version.id),
    )
    if not plan.chunks:
        raise EmptyReview("Không chia được đoạn nào từ nội dung này.")
    if any(not 0 <= n < len(plan.chunks) for n in excluded):
        raise EmptyReview("Danh sách đoạn bỏ không khớp nội dung. Xem trước lại rồi duyệt.")
    if len(excluded) == len(plan.chunks):
        raise NothingKept()
    await _apply_info(db, document, info, plan)

    key = markdown_object_key(document.id, version.version_no, "reviewed.md")
    await _write(storage, key, reviewed)
    version.reviewed_md_key = key
    now = datetime.now(UTC)
    await db.execute(delete(DocumentSection).where(DocumentSection.version_id == version.id))
    db.add_all(
        DocumentSection(
            version_id=version.id,
            section_no=n + 1,
            heading=chunk.heading,
            level=max(len(chunk.parts), 1) if chunk.parts else 0,
            parents=chunk.parents,
            content=chunk.body,
            source_pages=chunk.pages,
            char_count=len(chunk.body),
            decision=(SectionDecision.EXCLUDE if n in excluded else SectionDecision.KEEP).value,
            decided_by=actor_id,
            decided_at=now,
        )
        for n, chunk in enumerate(plan.chunks)
    )
    kept = [chunk for n, chunk in enumerate(plan.chunks) if n not in excluded]
    curated_key = markdown_object_key(document.id, version.version_no, "curated.md")
    await _write(storage, curated_key, "\n\n".join(_texts(document, info, kept)) + "\n")
    version.curated_md_key = curated_key
    version.review_status = ReviewStatus.CURATION_APPROVED.value
    version.index_status = IndexStatus.INDEXING.value
    try:
        job = await jobs.enqueue_job(
            db, document.id, JobStage.INDEX, version_id=version.id, created_by=actor_id
        )
    except JobAlreadyActive as exc:
        raise ExtractionInProgress("Tài liệu đang được index.") from exc
    db.add(
        _event(
            version,
            ReviewStage.CURATION,
            ReviewAction.APPROVE,
            actor_id,
            note=f"{len(kept)}/{len(plan.chunks)} đoạn, dạng {plan.structure}",
            chars_before=len(reviewed),
            chars_after=sum(len(chunk.body) for chunk in kept),
        )
    )
    sync_document_state(document, version)
    await db.commit()
    return version, job


async def reopen_approved(
    db: AsyncSession,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
) -> DocumentVersion:
    """A published document → back to the review, to fix it and index it again.

    Also the way out of a failed index. The version stays the same, so the ADMIN's edits are kept
    and Gemini is not called again; the sections stay too, so the chunks the ADMIN excluded are
    still unticked in the next preview. The chunks go in the same transaction: the document leaves
    the chat until it is published again. `curated_md_key` stays, because deleting the document
    removes the file through it; the next publication overwrites that file.
    """
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.CURATION_APPROVED
    )
    if await jobs.active_job(db, document.id, JobStage.INDEX) is not None:
        raise ExtractionInProgress("Tài liệu đang được index.")
    await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == document.id))
    version.review_status = ReviewStatus.NEEDS_EXTRACTION_REVIEW.value
    note = "Mở lại để sửa nội dung và index lại"
    version.index_status = IndexStatus.NOT_INDEXED.value
    db.add(_event(version, ReviewStage.CURATION, ReviewAction.REJECT, actor_id, note=note))
    sync_document_state(document, version)
    await db.commit()
    return version
