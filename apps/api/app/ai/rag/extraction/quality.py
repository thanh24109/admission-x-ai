"""Extraction quality analysis, scan detection, and aggregate metrics."""

from __future__ import annotations

from datetime import UTC, datetime

from app.ai.rag.extraction.models import (
    ExtractedPage,
    ExtractedTable,
    ExtractedTextBlock,
    ExtractionDocumentResult,
    ExtractionIssue,
    ExtractionStatus,
    ExtractionSummary,
)


def classify_page_extraction_status(
    char_count: int,
    image_count: int,
) -> tuple[ExtractionStatus, str | None]:
    """Classify a page's extraction state based on observable text and image signals.

    Invariants:
    - Zero extractable text with >=1 embedded image -> REQUIRES_OCR_REVIEW.
    - Zero extractable text with 0 embedded images -> EMPTY.
    - Non-zero extractable text -> EXTRACTED.
    """
    if char_count == 0:
        if image_count > 0:
            return (
                ExtractionStatus.REQUIRES_OCR_REVIEW,
                "scanned_image_only_page_requires_ocr_review",
            )
        return ExtractionStatus.EMPTY, "empty_page_no_content"
    return ExtractionStatus.EXTRACTED, None


def compute_extraction_summary(
    doc_results: list[ExtractionDocumentResult],
    pages: list[ExtractedPage],
    blocks: list[ExtractedTextBlock],
    tables: list[ExtractedTable],
    issues: list[ExtractionIssue],
    total_runtime_seconds: float = 0.0,
) -> ExtractionSummary:
    """Compute aggregate QA metrics with exact numerators and denominators."""
    now_iso = datetime.now(UTC).isoformat()

    docs_total = len(doc_results)
    docs_extracted = sum(
        1 for d in doc_results if d.extraction_status == ExtractionStatus.EXTRACTED
    )
    docs_partial = sum(
        1 for d in doc_results if d.extraction_status == ExtractionStatus.PARTIAL
    )
    docs_ocr_review = sum(
        1 for d in doc_results if d.extraction_status == ExtractionStatus.REQUIRES_OCR_REVIEW
    )
    docs_failed = sum(
        1 for d in doc_results if d.extraction_status == ExtractionStatus.FAILED
    )
    docs_skipped = sum(
        1 for d in doc_results if d.extraction_status == ExtractionStatus.SKIPPED
    )

    pgs_total = len(pages)
    pgs_extracted = sum(
        1 for p in pages if p.extraction_status == ExtractionStatus.EXTRACTED
    )
    pgs_ocr_review = sum(
        1 for p in pages if p.extraction_status == ExtractionStatus.REQUIRES_OCR_REVIEW
    )
    pgs_empty = sum(
        1 for p in pages if p.extraction_status == ExtractionStatus.EMPTY
    )
    pgs_failed = sum(
        1 for p in pages if p.extraction_status == ExtractionStatus.FAILED
    )

    tables_with_warnings = sum(1 for t in tables if len(t.warnings) > 0)
    integrity_failures = sum(
        1 for iss in issues if iss.issue_type in ("HASH_MISMATCH", "CORRUPT_PDF", "MISSING_PDF")
    )

    p0_cnt = sum(1 for iss in issues if iss.severity == "P0")
    p1_cnt = sum(1 for iss in issues if iss.severity == "P1")
    p2_cnt = sum(1 for iss in issues if iss.severity == "P2")
    p3_cnt = sum(1 for iss in issues if iss.severity == "P3")

    page_cov = round(pgs_extracted / pgs_total, 4) if pgs_total > 0 else 0.0
    doc_succ = round(docs_extracted / docs_total, 4) if docs_total > 0 else 0.0

    # Clean extraction: no P0 or P1 blocking errors
    is_clean = (p0_cnt == 0 and p1_cnt == 0 and docs_failed == 0)

    return ExtractionSummary(
        timestamp_utc=now_iso,
        documents_total=docs_total,
        documents_extracted=docs_extracted,
        documents_partial=docs_partial,
        documents_requires_ocr_review=docs_ocr_review,
        documents_failed=docs_failed,
        documents_skipped=docs_skipped,
        pages_total=pgs_total,
        pages_extracted=pgs_extracted,
        pages_requires_ocr_review=pgs_ocr_review,
        pages_empty=pgs_empty,
        pages_failed=pgs_failed,
        text_blocks_total=len(blocks),
        tables_total=len(tables),
        tables_with_warnings=tables_with_warnings,
        integrity_failures=integrity_failures,
        total_issues=len(issues),
        p0_issues_count=p0_cnt,
        p1_issues_count=p1_cnt,
        p2_issues_count=p2_cnt,
        p3_issues_count=p3_cnt,
        page_coverage_ratio=page_cov,
        extraction_success_ratio=doc_succ,
        total_runtime_seconds=round(total_runtime_seconds, 2),
        is_clean_extraction=is_clean,
    )
