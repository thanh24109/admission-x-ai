"""Extraction pipeline orchestrating inventory reading, parsing, and artifact generation."""

from __future__ import annotations

import time
from pathlib import Path

from app.ai.rag.extraction.models import (
    ExtractedPage,
    ExtractedTable,
    ExtractedTextBlock,
    ExtractionDocumentResult,
    ExtractionIssue,
    ExtractionStatus,
    ExtractionSummary,
)
from app.ai.rag.extraction.parser import BasePdfParser, PdfPlumberParser
from app.ai.rag.extraction.provenance import (
    SecurityPathViolation,
    load_candidate_documents,
    resolve_contained_pdf_path,
    verify_source_pdf_bytes,
)
from app.ai.rag.extraction.quality import compute_extraction_summary
from app.ai.rag.extraction.report import write_extraction_artifacts


class ExtractionPipeline:
    """Orchestrates deterministic PDF extraction across the authorized corpus."""

    def __init__(
        self,
        inventory_path: Path,
        mapping_path: Path,
        pdf_root: Path,
        output_root: Path,
        report_root: Path,
        parser: BasePdfParser | None = None,
        dry_run: bool = False,
        strict: bool = False,
        limit_documents: int | None = None,
        target_document_id: str | None = None,
    ) -> None:
        self.inventory_path = inventory_path
        self.mapping_path = mapping_path
        self.pdf_root = pdf_root
        self.output_root = output_root
        self.report_root = report_root
        self.parser = parser or PdfPlumberParser()
        self.dry_run = dry_run
        self.strict = strict
        self.limit_documents = limit_documents
        self.target_document_id = target_document_id

    def execute(self) -> tuple[ExtractionSummary, list[ExtractionDocumentResult], list[ExtractionIssue]]:
        """Run the end-to-end extraction pipeline."""
        start_time = time.time()

        # 1. Load candidates
        candidates = load_candidate_documents(
            inventory_path=self.inventory_path,
            mapping_path=self.mapping_path,
            pdf_root=self.pdf_root,
        )

        if self.target_document_id:
            candidates = [c for c in candidates if c["document_id"] == self.target_document_id]

        if self.limit_documents and self.limit_documents > 0:
            candidates = candidates[: self.limit_documents]

        doc_results: list[ExtractionDocumentResult] = []
        all_pages: list[ExtractedPage] = []
        all_blocks: list[ExtractedTextBlock] = []
        all_tables: list[ExtractedTable] = []
        all_issues: list[ExtractionIssue] = []

        issue_seq = 1

        for cand in candidates:
            doc_id = cand["document_id"]
            expected_hash = cand["expected_byte_sha256"]
            raw_path = cand["resolved_path"]
            program_codes = cand["program_codes"]

            # Security check: path containment
            try:
                safe_path = resolve_contained_pdf_path(raw_path, self.pdf_root)
            except SecurityPathViolation as err:
                issue = ExtractionIssue(
                    issue_id=f"EXT-{issue_seq:04d}",
                    severity="P0",
                    issue_type="PATH_TRAVERSAL",
                    affected_file=str(raw_path),
                    document_id=doc_id,
                    description=f"Security path containment failed: {err}",
                    recommended_action="Reject input and quarantine metadata entry",
                )
                issue_seq += 1
                all_issues.append(issue)
                doc_results.append(
                    ExtractionDocumentResult(
                        document_id=doc_id,
                        document_byte_sha256=expected_hash or "UNKNOWN",
                        source_file=Path(raw_path).name,
                        program_codes=program_codes,
                        extraction_status=ExtractionStatus.SKIPPED,
                        extractor_name=self.parser.name,
                        extractor_version=self.parser.version,
                        integrity_verified=False,
                        issues=[issue.issue_id],
                    )
                )
                continue

            # Integrity check: byte existence, magic bytes (%PDF-), streaming SHA-256
            is_valid, computed_hash, _file_size, err_msg = verify_source_pdf_bytes(
                file_path=safe_path,
                expected_hash=expected_hash,
            )

            if not is_valid:
                iss_type = "HASH_MISMATCH" if "mismatch" in (err_msg or "") else "CORRUPT_PDF"
                if "exist" in (err_msg or ""):
                    iss_type = "MISSING_PDF"
                issue = ExtractionIssue(
                    issue_id=f"EXT-{issue_seq:04d}",
                    severity="P1",
                    issue_type=iss_type,
                    affected_file=str(safe_path),
                    document_id=doc_id,
                    description=err_msg or "Integrity check failed",
                    recommended_action="Ensure raw crawler files match manifest SHA-256",
                )
                issue_seq += 1
                all_issues.append(issue)
                doc_results.append(
                    ExtractionDocumentResult(
                        document_id=doc_id,
                        document_byte_sha256=computed_hash or expected_hash or "UNKNOWN",
                        source_file=safe_path.name,
                        program_codes=program_codes,
                        extraction_status=ExtractionStatus.FAILED,
                        extractor_name=self.parser.name,
                        extractor_version=self.parser.version,
                        integrity_verified=False,
                        issues=[issue.issue_id],
                    )
                )
                continue

            # Parse document
            doc_res, pages, blocks, tables, parser_issues = self.parser.parse_pdf(
                file_path=safe_path,
                document_id=doc_id,
                document_hash=computed_hash or expected_hash or "",
                program_codes=program_codes,
            )

            doc_results.append(doc_res)
            all_pages.extend(pages)
            all_blocks.extend(blocks)
            all_tables.extend(tables)

            for p_iss in parser_issues:
                p_iss.issue_id = f"EXT-{issue_seq:04d}"
                issue_seq += 1
                all_issues.append(p_iss)

        # Deterministic sorting
        doc_results.sort(key=lambda d: d.document_id)
        all_pages.sort(key=lambda p: (p.document_id, p.page_number))
        all_blocks.sort(key=lambda b: (b.document_id, b.page_number, b.block_index))
        all_tables.sort(key=lambda t: (t.document_id, t.page_number, t.table_index))
        all_issues.sort(key=lambda i: i.issue_id)

        runtime = time.time() - start_time
        summary = compute_extraction_summary(
            doc_results=doc_results,
            pages=all_pages,
            blocks=all_blocks,
            tables=all_tables,
            issues=all_issues,
            total_runtime_seconds=runtime,
        )

        write_extraction_artifacts(
            output_root=self.output_root,
            report_root=self.report_root,
            doc_results=doc_results,
            pages=all_pages,
            blocks=all_blocks,
            tables=all_tables,
            issues=all_issues,
            summary=summary,
            dry_run=self.dry_run,
        )

        return summary, doc_results, all_issues
