"""Command-line interface for Task 2.2 PDF Extraction Pipeline."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from app.ai.rag.extraction.parser import PdfPlumberParser, PyMuPDFParser
from app.ai.rag.extraction.pipeline import ExtractionPipeline


def build_parser() -> argparse.ArgumentParser:
    """Construct CLI argument parser for PDF extraction."""
    parser = argparse.ArgumentParser(
        description="Admission X AI — Phase 2 Task 2.2: Deterministic PDF & Table Extraction Pipeline",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument(
        "--inventory",
        type=Path,
        default=Path("data/processed/inventory/source_inventory.jsonl"),
        help="Path to source inventory JSONL from Task 2.1",
    )
    parser.add_argument(
        "--mapping",
        type=Path,
        default=Path("data/processed/inventory/program_document_map.jsonl"),
        help="Path to program-document mapping JSONL from Task 2.1",
    )
    parser.add_argument(
        "--pdf-root",
        type=Path,
        default=Path("data/crawled/raw/pdf"),
        help="Authorized directory containing raw PDF files",
    )
    parser.add_argument(
        "--output-root",
        type=Path,
        default=Path("data/processed/extraction"),
        help="Directory to save extracted artifacts (pages, text blocks, tables)",
    )
    parser.add_argument(
        "--report-root",
        type=Path,
        default=Path("data/processed/reports"),
        help="Directory to save summary reports (JSON, Markdown)",
    )
    parser.add_argument(
        "--parser-engine",
        choices=["pdfplumber", "pymupdf"],
        default="pdfplumber",
        help="PDF extraction engine to use",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Perform extraction and compute metrics without writing files",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Fail with exit code 1 if any P0 or P1 blocking issue occurs",
    )
    parser.add_argument(
        "--limit-documents",
        type=int,
        default=None,
        help="Limit number of documents to extract (for testing / benchmarking)",
    )
    parser.add_argument(
        "--document-id",
        type=str,
        default=None,
        help="Extract a single targeted document by ID",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Print verbose progress information",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint."""
    parser = build_parser()
    args = parser.parse_args(argv)

    print("=" * 60)
    print("      ADMISSION X AI — PDF & TABLE EXTRACTION (TASK 2.2)")
    print("=" * 60)
    print(f"Inventory Path         : {args.inventory}")
    print(f"Mapping Path           : {args.mapping}")
    print(f"PDF Root               : {args.pdf_root}")
    print(f"Output Root            : {args.output_root}")
    print(f"Report Root            : {args.report_root}")
    print(f"Parser Engine          : {args.parser_engine}")
    print(f"Dry Run                : {args.dry_run}")
    print(f"Strict Mode            : {args.strict}")
    if args.limit_documents:
        print(f"Limit Documents        : {args.limit_documents}")
    if args.document_id:
        print(f"Target Document ID     : {args.document_id}")
    print("-" * 60)

    engine = PdfPlumberParser() if args.parser_engine == "pdfplumber" else PyMuPDFParser()

    pipeline = ExtractionPipeline(
        inventory_path=args.inventory,
        mapping_path=args.mapping,
        pdf_root=args.pdf_root,
        output_root=args.output_root,
        report_root=args.report_root,
        parser=engine,
        dry_run=args.dry_run,
        strict=args.strict,
        limit_documents=args.limit_documents,
        target_document_id=args.document_id,
    )

    summary, _doc_results, _issues = pipeline.execute()

    print(f"Candidate Documents    : {summary.documents_total}")
    print(f"  - Extracted (Text)   : {summary.documents_extracted}")
    print(f"  - Scanned (OCR Req)  : {summary.documents_requires_ocr_review}")
    print(f"  - Partial Extraction : {summary.documents_partial}")
    print(f"  - Failed / Skipped   : {summary.documents_failed + summary.documents_skipped}")
    print("-" * 60)
    print(f"Total Pages Observed   : {summary.pages_total}")
    print(f"  - Text Pages Extracted: {summary.pages_extracted}")
    print(f"  - Scanned Pages (OCR): {summary.pages_requires_ocr_review}")
    print(f"  - Empty Pages        : {summary.pages_empty}")
    print("-" * 60)
    print(f"Extracted Text Blocks  : {summary.text_blocks_total}")
    print(f"Extracted Tables       : {summary.tables_total}")
    print(f"Tables with Warnings   : {summary.tables_with_warnings}")
    print(f"Integrity Failures     : {summary.integrity_failures}")
    print("-" * 60)
    print(f"Total Issues Recorded  : {summary.total_issues}")
    print(f"  - P0 (Critical)      : {summary.p0_issues_count}")
    print(f"  - P1 (Important)     : {summary.p1_issues_count}")
    print(f"  - P2 (Non-blocking)  : {summary.p2_issues_count}")
    print(f"  - P3 (Cosmetic)      : {summary.p3_issues_count}")
    print(f"Runtime                : {summary.total_runtime_seconds}s")
    print("=" * 60)

    if not args.dry_run:
        print(f"[+] Artifacts written to {args.output_root}/ and {args.report_root}/")

    if args.strict and not summary.is_clean_extraction:
        print(
            f"[-] Strict mode check FAILED: {summary.p0_issues_count} P0 issues, "
            f"{summary.p1_issues_count} P1 issues, {summary.documents_failed} failed documents.",
            file=sys.stderr,
        )
        return 1

    print("[+] Extraction pipeline completed successfully.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
