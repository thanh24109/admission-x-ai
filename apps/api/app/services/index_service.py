"""Index stage of the document pipeline (architecture doc §6; docs/ingestion/04-*.md).

Queued when the ADMIN publishes the review (app/services/review_service.py). Every kept section
is one chunk, cut by the corpus rules at the review: `IndexStage` (worker) writes its text the
way the corpus's chunks read (title and number, validity note, heading path, body:
`epu_chunks.chunk_text`), embeds it with the configured model (EMBEDDING_MODEL, BGE-M3 on this
machine) and replaces the document's chunks in `document_chunks`, with their keyword index
(`chunk_terms`), in one transaction, so retrieval never sees half of a document or two versions
of it. Only the text of approved sections is embedded, never the management JSON (§6.1).

Job logs and errors carry counts and codes only, never document text.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import (
    EmbeddingAuthError,
    EmbeddingProvider,
    EmbeddingQuotaExceeded,
    EmbeddingUnavailable,
)
from app.ai.embeddings.base import EmbeddingError
from app.ai.ingestion.epu_chunks import LABEL_SEPARATOR, PATH_SEPARATOR, chunk_text
from app.db.models import (
    DocumentChunk,
    DocumentSection,
    DocumentVersion,
    IndexStatus,
    IngestionJob,
    KnowledgeDocument,
    ReviewStatus,
    SectionDecision,
)
from app.services.ingestion_jobs import JobError, RetryLater
from app.services.ingestion_status import sync_document_state
from app.services.ingestion_worker import JobContext
from app.services.rag.keyword_index import index_chunks

INDEX_FAILURE_MESSAGES = {
    "embedding_not_configured": "Chưa có mô hình embedding BGE-M3 trên máy chủ.",
    "embedding_auth": "Không nạp được mô hình embedding BGE-M3 (thiếu trong bộ nhớ đệm).",
    "embedding_failed": "Không tạo được embedding. Đã thử lại nhiều lần.",
    "not_curated": "Phiên bản chưa được duyệt sàng lọc.",
    "nothing_to_index": "Không có phần nội dung nào được giữ lại để index.",
    "lease_expired": "Tiến trình index dừng giữa chừng nhiều lần.",
    "internal_error": "Lỗi nội bộ khi index.",
}
DEFAULT_INDEX_FAILURE = "Index thất bại."

# Builds the provider for one job (the BGE-M3 model is loaded on its first embed).
ProviderFactory = Callable[[], EmbeddingProvider]


class IndexStage:
    """Stage handler of `index` jobs (registered in workers/ingestion/worker.py)."""

    def __init__(self, provider_factory: ProviderFactory) -> None:
        self._provider_factory = provider_factory

    async def run(self, ctx: JobContext) -> None:
        async with ctx.sessions() as db:
            version = await db.get(DocumentVersion, ctx.job.version_id)
            document = await db.get(KnowledgeDocument, ctx.job.document_id)
            rows = list(
                await db.scalars(
                    select(DocumentSection)
                    .where(
                        DocumentSection.version_id == ctx.job.version_id,
                        DocumentSection.decision == SectionDecision.KEEP.value,
                    )
                    .order_by(DocumentSection.section_no)
                )
            )
        if version is None or document is None:
            raise JobError("not_curated", "Phiên bản không còn tồn tại.")
        if version.review_status != ReviewStatus.CURATION_APPROVED.value:
            raise JobError("not_curated", "Phiên bản chưa được duyệt.")
        chunks = [_chunk(document, row, n) for n, row in enumerate(rows)]
        if not chunks:
            raise JobError("nothing_to_index", "Không có nội dung nào được giữ lại.")
        await ctx.progress(
            done=0,
            total=len(chunks),
            step="Tạo embedding",
            message=f"{len(chunks)} đoạn",
        )

        try:
            provider = self._provider_factory()
        except EmbeddingAuthError as exc:
            raise JobError("embedding_not_configured", exc.message) from exc
        try:
            vectors = await provider.embed([chunk.content for chunk in chunks])
        except EmbeddingQuotaExceeded as exc:
            wait = round(exc.retry_after or 60) + 5
            await ctx.log(
                f"{provider.name} hết hạn mức embedding; thử lại sau {wait} giây", "WARNING"
            )
            raise RetryLater("embedding_quota", "Hết hạn mức embedding.", wait) from exc
        except EmbeddingAuthError as exc:
            raise JobError("embedding_auth", exc.message) from exc
        except EmbeddingUnavailable as exc:
            raise JobError("embedding_failed", exc.message, retryable=True) from exc
        except EmbeddingError as exc:
            raise JobError("embedding_failed", exc.message, retryable=True) from exc
        finally:
            await provider.aclose()
        if any(len(vector) != provider.dimensions for vector in vectors):
            raise JobError("embedding_failed", "Số chiều vector không khớp cấu hình.")
        await ctx.progress(done=len(chunks), step="Lưu chunk")

        async with ctx.sessions() as db:
            document = await db.scalar(
                select(KnowledgeDocument)
                .where(KnowledgeDocument.id == ctx.job.document_id)
                .with_for_update()
            )
            version = await db.get(DocumentVersion, ctx.job.version_id, with_for_update=True)
            if document is None or version is None:
                raise JobError("not_curated", "Tài liệu đã bị xóa trong lúc index.")
            # One indexed version per document: the new chunks replace every older one.
            await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == document.id))
            rows_to_add = []
            for chunk, vector in zip(chunks, vectors, strict=True):
                chunk.document_id = document.id
                chunk.version_id = version.id
                chunk.embedding = vector
                chunk.provider = provider.name
                chunk.model = provider.model
                chunk.dimensions = provider.dimensions
                rows_to_add.append(chunk)
            db.add_all(rows_to_add)
            await db.flush()
            # Keyword (BM25) index of the same chunks, in the same transaction (Alembic 0018).
            await index_chunks(db, rows_to_add)
            older = await db.scalars(
                select(DocumentVersion).where(
                    DocumentVersion.document_id == document.id,
                    DocumentVersion.id != version.id,
                    DocumentVersion.index_status == IndexStatus.INDEXED.value,
                )
            )
            for old in older:
                old.index_status = IndexStatus.NOT_INDEXED.value
            version.index_status = IndexStatus.INDEXED.value
            if document.current_version_id == version.id:
                sync_document_state(document, version)
            await db.commit()
        await ctx.progress(
            step="Hoàn tất",
            message=f"Đã index {len(chunks)} chunk ({provider.name} · {provider.model})",
            level="SUCCESS",
        )

    async def on_failed(self, db: AsyncSession, job: IngestionJob, code: str) -> None:
        version = await db.get(DocumentVersion, job.version_id, with_for_update=True)
        if version is None:
            return
        version.index_status = IndexStatus.INDEX_FAILED.value
        document = await db.get(KnowledgeDocument, job.document_id, with_for_update=True)
        if document is not None and document.current_version_id == version.id:
            sync_document_state(
                document, version, error=INDEX_FAILURE_MESSAGES.get(code, DEFAULT_INDEX_FAILURE)
            )


def _chunk(document: KnowledgeDocument, section: DocumentSection, n: int) -> DocumentChunk:
    """The chunk of one kept section (provider fields are set once the vector is made)."""
    parts = [*(section.parents or []), section.heading] if section.heading else []
    label = LABEL_SEPARATOR.join(part for part in parts if part)
    pages = sorted(int(page) for page in section.source_pages or [])
    content = chunk_text(
        title=document.title,
        issuing_number=document.issuing_number,
        validity=document.validity,
        validity_note=document.validity_note,
        label=label,
        body=section.content,
    )
    return DocumentChunk(
        section_id=section.id,
        chunk_no=n + 1,
        chunk_key=f"{document.doc_code or str(document.id)[:8]}#{n:03d}",
        section_label=label,
        page_from=pages[0] if pages else None,
        page_to=pages[-1] if pages else None,
        heading_path=PATH_SEPARATOR.join(part for part in parts if part),
        content=content,
        source_pages=pages,
        char_count=len(content),
    )


async def chunk_count(db: AsyncSession, document_id: uuid.UUID) -> int:
    from sqlalchemy import func

    return int(
        await db.scalar(
            select(func.count())
            .select_from(DocumentChunk)
            .where(DocumentChunk.document_id == document_id)
        )
        or 0
    )
