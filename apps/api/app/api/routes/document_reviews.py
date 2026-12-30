"""/api/v1/knowledge-documents/{id}/review|chunks — the one-screen review, and the chunks.

Reading the review is open to ADMIN and ACADEMIC_STAFF; every change is ADMIN only (decision of
2026-10-29: the ADMIN reviews). Each change names the version it was made on (`version_id`);
409 version_changed when a newer extraction replaced it. Design: docs/ingestion/05-*.md.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingAuthError, EmbeddingError, embedding_provider_from_settings
from app.api.deps import auth_error, get_auth_db, get_markdown_storage, require_roles
from app.core.config import settings
from app.core.roles import STAFF_ROLES, RoleCode
from app.db.models import DocumentChunk, KnowledgeDocument, User
from app.schemas.knowledge_documents import (
    ChunkOut,
    ChunkSearchIn,
    ChunkSearchOut,
    DocumentInfoIn,
    DocumentInfoOut,
    DocumentRef,
    PreviewChunkOut,
    ReviewEventOut,
    ReviewOut,
    ReviewPreviewIn,
    ReviewPreviewOut,
    ReviewPublishIn,
    ReviewRejectIn,
    ReviewSaveIn,
    SectionOut,
    UserRef,
    VersionRefIn,
)
from app.services import index_service, review_service
from app.services.knowledge_document_service import DocumentError, DocumentNotFound
from app.services.rag.retrieval import search_document
from app.services.storage import SupabaseStorage

router = APIRouter(prefix="/knowledge-documents", tags=["knowledge-documents"])

require_readers = require_roles(RoleCode.ADMIN, *STAFF_ROLES)
require_admin = require_roles(RoleCode.ADMIN)


def _http_error(exc: DocumentError) -> HTTPException:
    error = auth_error(exc.status_code, exc.code, exc.message)
    error.detail.update(exc.extra)
    return error


def _info_in(info: DocumentInfoIn) -> review_service.DocumentInfoInput:
    return review_service.DocumentInfoInput(
        doc_type=info.doc_type,
        issuing_number=info.issuing_number,
        issued_on=info.issued_on,
        validity=info.validity,
        validity_note=info.validity_note,
        cohort_from=info.cohort_from,
        cohort_to=info.cohort_to,
        supersedes=tuple(info.supersedes),
    )


def _info_out(document: KnowledgeDocument) -> DocumentInfoOut:
    return DocumentInfoOut(
        doc_type=document.doc_type,
        issuing_number=document.issuing_number,
        doc_code=document.doc_code,
        issued_on=document.issued_on,
        validity=document.validity,
        validity_note=document.validity_note,
        cohort_from=document.cohort_from,
        cohort_to=document.cohort_to,
    )


async def _supersedes(db: AsyncSession, document: KnowledgeDocument) -> list[DocumentRef]:
    if not document.doc_code:
        return []
    rows = await db.scalars(
        select(KnowledgeDocument)
        .where(KnowledgeDocument.superseded_by == document.doc_code)
        .order_by(KnowledgeDocument.title)
    )
    return [
        DocumentRef(id=row.id, title=row.title, doc_code=row.doc_code, validity=row.validity)
        for row in rows
    ]


async def _review_out(
    db: AsyncSession, storage: SupabaseStorage, document_id: uuid.UUID
) -> ReviewOut:
    view = await review_service.get_review(db, storage, document_id)
    version = view.version
    return ReviewOut(
        document_id=view.document.id,
        version_id=version.id,
        version_no=version.version_no,
        extraction_status=version.extraction_status,
        review_status=version.review_status,
        index_status=version.index_status,
        extracted_markdown=view.extracted_markdown,
        reviewed_markdown=view.reviewed_markdown,
        sections=[
            SectionOut(
                id=s.id,
                section_no=s.section_no,
                heading=s.heading,
                level=s.level,
                parents=list(s.parents or []),
                content=s.content,
                source_pages=list(s.source_pages or []),
                char_count=s.char_count,
                decision=s.decision,
                decided_at=s.decided_at,
            )
            for s in view.sections
        ],
        events=[
            ReviewEventOut(
                stage=row.event.stage,
                action=row.event.action,
                note=row.event.note,
                chars_before=row.event.chars_before,
                chars_after=row.event.chars_after,
                actor=UserRef(id=row.actor.id, full_name=row.actor.full_name)
                if row.actor
                else None,
                created_at=row.event.created_at,
            )
            for row in view.events
        ],
        chunk_count=await index_service.chunk_count(db, view.document.id),
        info=_info_out(view.document),
        supersedes=await _supersedes(db, view.document),
    )


@router.get("/{document_id}/review", response_model=ReviewOut)
async def get_review(
    document_id: uuid.UUID,
    _user: User = Depends(require_readers),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_markdown_storage),
) -> ReviewOut:
    """Current version: draft, reviewed Markdown, sections (after HITL 1) and the audit trail."""
    try:
        return await _review_out(db, storage, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.put("/{document_id}/review", response_model=ReviewOut)
async def save_review(
    document_id: uuid.UUID,
    payload: ReviewSaveIn,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_markdown_storage),
) -> ReviewOut:
    """Save the ADMIN's edits of the draft as reviewed.md (HITL 1, not approved yet)."""
    try:
        await review_service.save_extraction(
            db,
            storage,
            document_id,
            actor_id=admin.id,
            version_id=payload.version_id,
            markdown=payload.markdown,
        )
        return await _review_out(db, storage, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.post("/{document_id}/review/preview", response_model=ReviewPreviewOut)
async def preview_review(
    document_id: uuid.UUID,
    payload: ReviewPreviewIn,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> ReviewPreviewOut:
    """The chunks the text would give (corpus rules), with what the first page suggests."""
    try:
        result = await review_service.preview(
            db,
            document_id,
            version_id=payload.version_id,
            markdown=payload.markdown,
            info=_info_in(payload.info) if payload.info else None,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    suggested = result.suggested
    return ReviewPreviewOut(
        structure=result.plan.structure,
        chunks=[
            PreviewChunkOut(
                position=n,
                label=item.chunk.label,
                heading_path=item.chunk.heading_path,
                body=item.chunk.body,
                text=item.text,
                page_from=item.chunk.page_from,
                page_to=item.chunk.page_to,
                char_count=len(item.text),
                excluded=item.excluded,
            )
            for n, item in enumerate(result.chunks)
        ],
        suggested=DocumentInfoOut(
            doc_type=suggested.doc_type,
            issuing_number=suggested.issuing_number,
            doc_code=suggested.doc_code,
            issued_on=suggested.issued_on,
        ),
    )


@router.post(
    "/{document_id}/review/publish",
    response_model=ReviewOut,
    status_code=status.HTTP_202_ACCEPTED,
)
async def publish_review(
    document_id: uuid.UUID,
    payload: ReviewPublishIn,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_markdown_storage),
) -> ReviewOut:
    """Save the text, chunks and document info, then index ("Đưa vào kho")."""
    try:
        await review_service.publish(
            db,
            storage,
            document_id,
            actor_id=admin.id,
            version_id=payload.version_id,
            markdown=payload.markdown,
            excluded=set(payload.excluded),
            info=_info_in(payload.info),
        )
        return await _review_out(db, storage, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.post("/{document_id}/review/reject", response_model=ReviewOut)
async def reject_review(
    document_id: uuid.UUID,
    payload: ReviewRejectIn,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_markdown_storage),
) -> ReviewOut:
    """Reject the extraction with a reason (the document has to be extracted again)."""
    try:
        await review_service.reject_extraction(
            db, document_id, actor_id=admin.id, version_id=payload.version_id, note=payload.note
        )
        return await _review_out(db, storage, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.post("/{document_id}/review/reopen", response_model=ReviewOut)
async def reopen_review(
    document_id: uuid.UUID,
    payload: VersionRefIn,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
    storage: SupabaseStorage = Depends(get_markdown_storage),
) -> ReviewOut:
    """Reopen a published document to fix it and index it again; it leaves the chat until then."""
    try:
        await review_service.reopen_approved(
            db, document_id, actor_id=admin.id, version_id=payload.version_id
        )
        return await _review_out(db, storage, document_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc


# --- chunks ("Chunk & Kiểm thử") ------------------------------------------------------------


def _chunk_out(chunk: DocumentChunk, similarity: float | None = None) -> ChunkOut:
    return ChunkOut(
        id=chunk.id,
        chunk_no=chunk.chunk_no,
        heading_path=chunk.heading_path,
        content=chunk.content,
        source_pages=[int(p) for p in chunk.source_pages or []],
        char_count=chunk.char_count,
        provider=chunk.provider,
        model=chunk.model,
        dimensions=chunk.dimensions,
        created_at=chunk.created_at,
        similarity=similarity,
    )


async def _chunks(db: AsyncSession, document_id: uuid.UUID) -> list[DocumentChunk]:
    if await db.get(KnowledgeDocument, document_id) is None:
        raise _http_error(DocumentNotFound())
    return list(
        await db.scalars(
            select(DocumentChunk)
            .where(DocumentChunk.document_id == document_id)
            .order_by(DocumentChunk.chunk_no)
        )
    )


@router.get("/{document_id}/chunks", response_model=list[ChunkOut])
async def list_chunks(
    document_id: uuid.UUID,
    _user: User = Depends(require_readers),
    db: AsyncSession = Depends(get_auth_db),
) -> list[ChunkOut]:
    """Indexed chunks of the document, in order (empty before the index job)."""
    return [_chunk_out(chunk) for chunk in await _chunks(db, document_id)]


@router.post("/{document_id}/chunks/search", response_model=ChunkSearchOut)
async def search_chunks(
    document_id: uuid.UUID,
    payload: ChunkSearchIn,
    _user: User = Depends(require_readers),
    db: AsyncSession = Depends(get_auth_db),
) -> ChunkSearchOut:
    """Try a question against this document's chunks (same embedding model as the chat)."""
    chunks = {chunk.id: chunk for chunk in await _chunks(db, document_id)}
    try:
        provider = embedding_provider_from_settings(settings)
    except EmbeddingAuthError as exc:
        raise auth_error(503, "embedding_not_configured", exc.message) from exc
    try:
        scores = await search_document(db, provider, document_id, payload.query)
    except EmbeddingError as exc:
        raise auth_error(
            503, exc.code, "Không tạo được embedding cho câu hỏi. Vui lòng thử lại sau."
        ) from exc
    finally:
        await provider.aclose()
    return ChunkSearchOut(
        query=payload.query,
        min_similarity=settings.rag_min_similarity,
        results=[_chunk_out(chunks[cid], score) for cid, score in scores.items() if cid in chunks],
    )
