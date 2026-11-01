"""The three status groups of a document and the legacy processing_status derived from them.

knowledge_documents keeps `processing_status` (pending | processing | indexed | failed) for the
list API, filters and statistics. Nothing writes it directly any more: `sync_document_state`
copies the state of the current version and derives it, so there is one state machine
(docs/ingestion/01-audit.md §2.3).
"""

from __future__ import annotations

from app.db.models import (
    DocumentVersion,
    ExtractionStatus,
    IndexStatus,
    KnowledgeDocument,
    ProcessingStatus,
    ReviewStatus,
)


def derive_processing_status(
    extraction_status: str, review_status: str, index_status: str
) -> ProcessingStatus:
    if index_status == IndexStatus.INDEXED:
        return ProcessingStatus.INDEXED
    if (
        extraction_status == ExtractionStatus.EXTRACTION_FAILED
        or index_status == IndexStatus.INDEX_FAILED
        or review_status == ReviewStatus.REJECTED
    ):
        return ProcessingStatus.FAILED
    if extraction_status == ExtractionStatus.UPLOADED:
        return ProcessingStatus.PENDING
    # Extracting, waiting for Gemini, waiting for an ADMIN review, indexing.
    return ProcessingStatus.PROCESSING


def sync_document_state(
    document: KnowledgeDocument, version: DocumentVersion, *, error: str | None = None
) -> None:
    """Make `version` the current one and copy its state onto the document row."""
    document.current_version_id = version.id
    document.extraction_status = version.extraction_status
    document.review_status = version.review_status
    document.index_status = version.index_status
    document.page_count = version.page_count
    document.processing_status = derive_processing_status(
        version.extraction_status, version.review_status, version.index_status
    ).value
    document.processing_error = error
