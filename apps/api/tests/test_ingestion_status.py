"""Unit tests of the derived processing_status and of the job backoff (no DB)."""

import pytest

from app.db.models import (
    DocumentVersion,
    ExtractionStatus,
    IndexStatus,
    KnowledgeDocument,
    ProcessingStatus,
    ReviewStatus,
)
from app.services.ingestion_jobs import MAX_BACKOFF_SECONDS, backoff_seconds
from app.services.ingestion_status import derive_processing_status, sync_document_state

E, R, I = ExtractionStatus, ReviewStatus, IndexStatus


@pytest.mark.parametrize(
    ("extraction", "review", "index", "expected"),
    [
        (E.UPLOADED, R.NOT_REVIEWED, I.NOT_INDEXED, ProcessingStatus.PENDING),
        (E.EXTRACTING, R.NOT_REVIEWED, I.NOT_INDEXED, ProcessingStatus.PROCESSING),
        (E.NEEDS_VLM, R.NOT_REVIEWED, I.NOT_INDEXED, ProcessingStatus.PROCESSING),
        (E.EXTRACTED, R.NEEDS_EXTRACTION_REVIEW, I.NOT_INDEXED, ProcessingStatus.PROCESSING),
        (E.EXTRACTED, R.CURATION_APPROVED, I.INDEXING, ProcessingStatus.PROCESSING),
        (E.EXTRACTED, R.CURATION_APPROVED, I.INDEXED, ProcessingStatus.INDEXED),
        (E.EXTRACTION_FAILED, R.NOT_REVIEWED, I.NOT_INDEXED, ProcessingStatus.FAILED),
        (E.EXTRACTED, R.REJECTED, I.NOT_INDEXED, ProcessingStatus.FAILED),
        (E.EXTRACTED, R.CURATION_APPROVED, I.INDEX_FAILED, ProcessingStatus.FAILED),
    ],
)
def test_processing_status_is_derived_from_the_three_groups(
    extraction, review, index, expected
) -> None:
    assert derive_processing_status(extraction, review, index) == expected


def test_sync_copies_the_current_version_onto_the_document() -> None:
    document = KnowledgeDocument(processing_status=ProcessingStatus.PENDING.value)
    version = DocumentVersion(
        extraction_status=E.NEEDS_VLM.value,
        review_status=R.NOT_REVIEWED.value,
        index_status=I.NOT_INDEXED.value,
        page_count=43,
    )
    sync_document_state(document, version, error="vlm_unavailable")
    assert document.extraction_status == "needs_vlm"
    assert document.page_count == 43
    assert document.processing_status == "processing"
    assert document.processing_error == "vlm_unavailable"


def test_backoff_doubles_and_is_capped() -> None:
    assert [backoff_seconds(n) for n in (1, 2, 3)] == [30, 60, 120]
    assert backoff_seconds(20) == MAX_BACKOFF_SECONDS
