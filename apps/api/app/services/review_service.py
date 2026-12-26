"""ADMIN reviews of the document pipeline (architecture doc §5; docs/ingestion/04-*.md).

HITL 1, extraction review: the ADMIN compares the draft with the original, edits the Markdown
(`save_extraction`, stored as `reviewed.md`; every save is an audit event) and approves it
(`approve_extraction`). Approving cuts the reviewed Markdown into sections and moves the version
to `needs_curation_review`. `reject_extraction` (with a reason) sends it back: extract again.

HITL 2, curation review: the ADMIN keeps or excludes each section (`decide_sections`) and
approves (`approve_curation`): the kept sections become `curated.md` and an `index` job is
queued. Nothing reaches the index without both approvals.

Every action checks the version the ADMIN looked at (`version_id`) is still the current one, so
an approval never applies to a newer extraction by mistake.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.ingestion.sections import Section, curated_markdown, split_sections
from app.db.models import (
    DocumentChunk,
    DocumentReviewEvent,
    DocumentSection,
    DocumentVersion,
    ExtractionStatus,
    IndexStatus,
    JobStage,
    KnowledgeDocument,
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


class UnknownSection(DocumentError):
    status_code = 422
    code = "unknown_section"
    message = "Có phần nội dung không thuộc phiên bản này."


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


async def _for_action(
    db: AsyncSession, document_id: uuid.UUID, version_id: uuid.UUID, expected: ReviewStatus
) -> tuple[KnowledgeDocument, DocumentVersion]:
    document, version = await _current(db, document_id, lock=True)
    ensure_editable(document)
    if version.id != version_id:
        raise VersionChanged()
    if version.review_status != expected.value:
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


# --- HITL 1 -----------------------------------------------------------------------------------


async def save_extraction(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    markdown: str,
) -> DocumentVersion:
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.NEEDS_EXTRACTION_REVIEW
    )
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


async def approve_extraction(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    markdown: str | None = None,
) -> DocumentVersion:
    """Approve the reviewed Markdown (saving `markdown` first when given) and cut it."""
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.NEEDS_EXTRACTION_REVIEW
    )
    if version.extraction_status != ExtractionStatus.EXTRACTED.value:
        raise NotReviewable("Bản trích xuất chưa hoàn tất (còn trang chờ Gemini).")
    key = markdown_object_key(document.id, version.version_no, "reviewed.md")
    if markdown is not None:
        reviewed = _clean(markdown)
    else:
        reviewed = await _read(storage, version.reviewed_md_key or version.extracted_md_key)
        if not reviewed or not reviewed.strip():
            raise EmptyReview()
    sections = split_sections(reviewed)
    if not sections:
        raise EmptyReview()
    await _write(storage, key, reviewed)
    version.reviewed_md_key = key

    await db.execute(delete(DocumentSection).where(DocumentSection.version_id == version.id))
    db.add_all(
        DocumentSection(
            version_id=version.id,
            section_no=section.section_no,
            heading=section.heading,
            level=section.level,
            parents=section.parents,
            content=section.content,
            source_pages=section.source_pages,
            char_count=section.char_count,
            decision=SectionDecision.KEEP.value,
        )
        for section in sections
    )
    version.review_status = ReviewStatus.NEEDS_CURATION_REVIEW.value
    db.add(
        _event(
            version,
            ReviewStage.EXTRACTION,
            ReviewAction.APPROVE,
            actor_id,
            chars_after=len(reviewed),
        )
    )
    sync_document_state(document, version)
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
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.NEEDS_EXTRACTION_REVIEW
    )
    version.review_status = ReviewStatus.REJECTED.value
    db.add(
        _event(version, ReviewStage.EXTRACTION, ReviewAction.REJECT, actor_id, note=note.strip())
    )
    sync_document_state(document, version)
    await db.commit()
    return version


# --- HITL 2 -----------------------------------------------------------------------------------


async def decide_sections(
    db: AsyncSession,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    decisions: dict[uuid.UUID, SectionDecision],
) -> list[DocumentSection]:
    _document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.NEEDS_CURATION_REVIEW
    )
    sections = {
        section.id: section
        for section in await db.scalars(
            select(DocumentSection).where(DocumentSection.version_id == version.id)
        )
    }
    if set(decisions) - set(sections):
        raise UnknownSection()
    now = datetime.now(UTC)
    for section_id, decision in decisions.items():
        section = sections[section_id]
        if section.decision != decision.value or section.decided_by is None:
            section.decision = decision.value
            section.decided_by = actor_id
            section.decided_at = now
    await db.commit()
    return sorted(sections.values(), key=lambda section: section.section_no)


async def approve_curation(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
):
    """Write curated.md from the kept sections and queue the index job."""
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.NEEDS_CURATION_REVIEW
    )
    rows = list(
        await db.scalars(
            select(DocumentSection)
            .where(DocumentSection.version_id == version.id)
            .order_by(DocumentSection.section_no)
        )
    )
    kept = [row for row in rows if row.decision == SectionDecision.KEEP.value]
    if not kept:
        raise NothingKept()
    if await jobs.active_job(db, document.id, JobStage.INDEX) is not None:
        raise ExtractionInProgress("Tài liệu đang được index.")

    markdown = curated_markdown(
        document.title,
        [
            Section(
                row.section_no,
                row.heading,
                row.level,
                row.content,
                list(row.source_pages),
                list(row.parents),
            )
            for row in kept
        ],
    )
    key = markdown_object_key(document.id, version.version_no, "curated.md")
    await _write(storage, key, markdown)
    version.curated_md_key = key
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
            chars_before=sum(row.char_count for row in rows),
            chars_after=sum(row.char_count for row in kept),
        )
    )
    sync_document_state(document, version)
    await db.commit()
    return version, job


async def reopen_extraction(
    db: AsyncSession,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
) -> DocumentVersion:
    """HITL 2 → back to HITL 1 (the ADMIN wants to fix the text before curating)."""
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.NEEDS_CURATION_REVIEW
    )
    await db.execute(delete(DocumentSection).where(DocumentSection.version_id == version.id))
    version.review_status = ReviewStatus.NEEDS_EXTRACTION_REVIEW.value
    db.add(
        _event(
            version,
            ReviewStage.CURATION,
            ReviewAction.REJECT,
            actor_id,
            note="Quay lại duyệt trích xuất",
        )
    )
    sync_document_state(document, version)
    await db.commit()
    return version


async def reopen_approved(
    db: AsyncSession,
    document_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    version_id: uuid.UUID,
    target: ReviewStage,
) -> DocumentVersion:
    """Approved curation → back to a review, to fix the document and index it again.

    Also the way out of a failed index. The version stays the same, so the ADMIN's edits are kept
    and Gemini is not called again. The chunks go in the same transaction: the document leaves the
    chat until the next index. `curated_md_key` stays, because deleting the document removes the
    file through it; the next approval overwrites that file.
    """
    document, version = await _for_action(
        db, document_id, version_id, ReviewStatus.CURATION_APPROVED
    )
    if await jobs.active_job(db, document.id, JobStage.INDEX) is not None:
        raise ExtractionInProgress("Tài liệu đang được index.")
    await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == document.id))
    if target == ReviewStage.EXTRACTION:
        # The Markdown will change, so the sections are cut again on the next approval.
        await db.execute(delete(DocumentSection).where(DocumentSection.version_id == version.id))
        version.review_status = ReviewStatus.NEEDS_EXTRACTION_REVIEW.value
        note = "Mở lại để sửa nội dung và index lại"
    else:
        version.review_status = ReviewStatus.NEEDS_CURATION_REVIEW.value
        note = "Mở lại để chọn lại các phần và index lại"
    version.index_status = IndexStatus.NOT_INDEXED.value
    db.add(_event(version, ReviewStage.CURATION, ReviewAction.REJECT, actor_id, note=note))
    sync_document_state(document, version)
    await db.commit()
    return version
