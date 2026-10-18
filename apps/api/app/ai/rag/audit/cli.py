"""Offline Source Audit & Inventory CLI.

Usage:
    uv run python -m app.ai.rag.audit.cli --input-root data/crawled --output-root data/processed
    uv run python -m app.ai.rag.audit.cli --strict
    uv run python -m app.ai.rag.audit.cli --dry-run
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from app.ai.rag.audit.inventory import scan_source_inventory
from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.mapper import reconcile_programs_and_mappings
from app.ai.rag.audit.metadata_reader import MetadataReader
from app.ai.rag.audit.models import AuditSummary
from app.ai.rag.audit.report import generate_audit_artifacts


def run_audit(
    input_root: Path,
    output_root: Path,
    strict: bool = False,
    dry_run: bool = False,
    quiet: bool = False,
) -> tuple[int, AuditSummary | None]:
    """Execute the full offline source audit pipeline."""
    if not input_root.exists() or not input_root.is_dir():
        if not quiet:
            print(f"Error: Input root directory not found: {input_root}", file=sys.stderr)
        return 2, None

    ledger = IssueLedger()
    reader = MetadataReader(ledger)

    # 1. Read metadata sources
    manifest_path = input_root / "manifests" / "crawl_manifest.json"
    programs_jsonl_path = input_root / "metadata" / "programs.jsonl"
    documents_jsonl_path = input_root / "metadata" / "documents.jsonl"
    summary_md_path = input_root / "reports" / "programs_summary.md"

    manifest_data = reader.read_manifest(manifest_path)
    programs_data = reader.read_programs_jsonl(programs_jsonl_path)
    documents_data = reader.read_documents_jsonl(documents_jsonl_path)
    summary_md_data = reader.read_summary_md(summary_md_path)

    manifest_urls_count = manifest_data.get("total_urls_discovered", 0) if manifest_data else 0
    reported_programs_count = (
        summary_md_data.get("reported_programs_count")
        or (manifest_data.get("total_programs_extracted") if manifest_data else len(programs_data))
    )

    # 2. Inventory and byte verification
    documents = scan_source_inventory(
        input_root=input_root,
        manifest_data=manifest_data,
        document_records=documents_data,
        ledger=ledger,
    )

    # 3. Program reconciliation and mapping
    programs, mappings = reconcile_programs_and_mappings(
        programs_data=programs_data,
        documents=documents,
        ledger=ledger,
    )

    # 4. Generate artifacts
    summary = generate_audit_artifacts(
        output_root=output_root,
        input_root=input_root,
        documents=documents,
        programs=programs,
        mappings=mappings,
        ledger=ledger,
        manifest_urls_count=manifest_urls_count,
        reported_programs_count=reported_programs_count,
        dry_run=dry_run,
    )

    # 5. Output summary to console
    if not quiet:
        print("\n" + "=" * 60)
        print("      ADMISSION X AI — DATA INVENTORY & SOURCE AUDIT (TASK 2.1)")
        print("=" * 60)
        print(f"Input Root             : {input_root}")
        print(f"Output Root            : {output_root}")
        print(f"Dry Run                : {dry_run}")
        print(f"Strict Mode            : {strict}")
        print("-" * 60)
        print(f"Total Discovered URLs  : {summary.total_manifest_urls}")
        print(f"Total Files on Disk    : {summary.total_files_on_disk}")
        print(f"Reconciled Programs    : {summary.total_programs_reconciled}")
        print(f"Inventoried Documents  : {summary.total_documents_inventoried}")
        print(f"Program-Doc Mappings   : {summary.total_mappings_generated}")
        print("-" * 60)
        print(f"Hash Verified Matches  : {summary.hash_verified_count}")
        print(f"Hash Mismatches        : {summary.hash_mismatch_count}")
        print(f"Missing Files          : {summary.missing_file_count}")
        print(f"Corrupt / Invalid Files: {summary.corrupt_file_count}")
        print("-" * 60)
        print(f"Total Issues Recorded  : {summary.total_issues}")
        print(f"  - P0 (Critical)      : {summary.p0_issues_count}")
        print(f"  - P1 (Important)     : {summary.p1_issues_count}")
        print(f"  - P2 (Non-blocking)  : {summary.p2_issues_count}")
        print(f"  - P3 (Cosmetic)      : {summary.p3_issues_count}")
        print("=" * 60)

        if not dry_run:
            print(f"[+] Artifacts written to {output_root}/ (inventory/, reports/)")

    has_blocking = ledger.has_blocking_issues(strict=strict)
    if has_blocking:
        if not quiet:
            print(f"[!] Audit completed with BLOCKING issues under strict={strict}.")
        return 1, summary

    if not quiet:
        print("[+] Audit completed successfully.")
    return 0, summary


def main() -> None:
    """CLI entrypoint."""
    parser = argparse.ArgumentParser(
        description="Offline data inventory and source integrity auditor for Phase 2."
    )
    parser.add_argument(
        "--input-root",
        type=Path,
        default=Path("data/crawled"),
        help="Path to root directory containing crawl artifacts (default: data/crawled)",
    )
    parser.add_argument(
        "--output-root",
        type=Path,
        default=Path("data/processed"),
        help="Path to output directory for inventory and reports (default: data/processed)",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Enforce strict mode: exit with code 1 if any P0 or P1 issues are detected.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Execute audit logic and calculate metrics without writing files to disk.",
    )
    parser.add_argument(
        "--quiet",
        action="store_true",
        help="Suppress console output.",
    )

    args = parser.parse_args()
    exit_code, _ = run_audit(
        input_root=args.input_root,
        output_root=args.output_root,
        strict=args.strict,
        dry_run=args.dry_run,
        quiet=args.quiet,
    )
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
