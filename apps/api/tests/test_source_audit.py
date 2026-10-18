"""Comprehensive unit and regression tests for Phase 2 Task 2.1 Source Audit.

Uses isolated temporary synthetic fixtures; does not depend on actual EPU PDFs in CI.
Verifies all 20 required coverage areas specified in Task 2.1 instructions.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest

from app.ai.rag.audit.cli import run_audit
from app.ai.rag.audit.integrity import (
    check_pdf_magic,
    verify_file_integrity,
)
from app.ai.rag.audit.inventory import scan_source_inventory
from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.mapper import reconcile_programs_and_mappings
from app.ai.rag.audit.metadata_reader import MetadataReader
from app.ai.rag.audit.models import (
    DocumentType,
    IntegrityStatus,
    IssueSeverity,
    IssueType,
    MappingStatus,
    ReviewStatus,
)


@pytest.fixture
def synthetic_corpus(tmp_path: Path) -> dict[str, Path]:
    """Create a minimal synthetic crawl directory structure with mock artifacts."""
    input_root = tmp_path / "crawled"
    input_root.mkdir()
    (input_root / "manifests").mkdir()
    (input_root / "metadata").mkdir()
    (input_root / "reports").mkdir()
    (input_root / "raw" / "pdf").mkdir(parents=True)
    (input_root / "raw" / "html").mkdir(parents=True)

    # Valid synthetic PDF
    pdf_content = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
    pdf_hash = hashlib.sha256(pdf_content).hexdigest()
    pdf_path = input_root / "raw" / "pdf" / "01_7510301_test.pdf"
    pdf_path.write_bytes(pdf_content)

    # Valid synthetic HTML
    html_content = b"<html><body><h1>EPU Test</h1></body></html>"
    html_hash = hashlib.sha256(html_content).hexdigest()
    html_path = input_root / "raw" / "html" / "test.html"
    html_path.write_bytes(html_content)

    # Manifest
    manifest = {
        "run_id": "test_run_001",
        "total_urls_discovered": 2,
        "total_files_downloaded": 2,
        "total_programs_extracted": 1,
        "url_to_hash": {
            "https://epu.edu.vn/doc/test.pdf": pdf_hash,
            "https://epu.edu.vn/page/test.html": html_hash,
        },
        "hash_to_path": {
            pdf_hash: "raw/pdf/01_7510301_test.pdf",
            html_hash: "raw/html/test.html",
        },
    }
    with open(input_root / "manifests" / "crawl_manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f)

    # Programs jsonl
    prog_record = {
        "stt": 1,
        "major_code": "7510301",
        "major_name": "Công nghệ kỹ thuật điện",
        "degree": "Kỹ sư",
        "duration": "4,5 năm",
        "attachments": [
            {
                "file_name": "01_7510301_test.pdf",
                "source_url": "https://epu.edu.vn/doc/test.pdf",
                "local_path": "raw/pdf/01_7510301_test.pdf",
                "sha256": pdf_hash,
            }
        ],
    }
    with open(input_root / "metadata" / "programs.jsonl", "w", encoding="utf-8") as f:
        f.write(json.dumps(prog_record) + "\n")

    # Documents jsonl
    doc_records = [
        {
            "document_id": "doc_test_pdf_001",
            "title": "CTĐT Test PDF",
            "source_url": "https://epu.edu.vn/doc/test.pdf",
            "document_type": "pdf",
            "major_code": "7510301",
            "local_path": "raw/pdf/01_7510301_test.pdf",
            "sha256": pdf_hash,
            "file_size_bytes": len(pdf_content),
            "downloaded_at": "2026-10-18T00:00:00Z",
        },
        {
            "document_id": "doc_test_html_001",
            "title": "Page Test HTML",
            "source_url": "https://epu.edu.vn/page/test.html",
            "document_type": "html",
            "major_code": None,
            "local_path": "raw/html/test.html",
            "sha256": html_hash,
            "file_size_bytes": len(html_content),
            "downloaded_at": "2026-10-18T00:00:00Z",
        },
    ]
    with open(input_root / "metadata" / "documents.jsonl", "w", encoding="utf-8") as f:
        f.writelines(json.dumps(r) + "\n" for r in doc_records)

    output_root = tmp_path / "processed"
    return {
        "input_root": input_root,
        "output_root": output_root,
        "pdf_path": pdf_path,
        "pdf_hash": pdf_hash,
    }


# 1. Correct program/document mapping
def test_correct_program_document_mapping(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    reader = MetadataReader(ledger)
    manifest = reader.read_manifest(synthetic_corpus["input_root"] / "manifests" / "crawl_manifest.json")
    docs_data = reader.read_documents_jsonl(synthetic_corpus["input_root"] / "metadata" / "documents.jsonl")
    progs_data = reader.read_programs_jsonl(synthetic_corpus["input_root"] / "metadata" / "programs.jsonl")

    docs = scan_source_inventory(synthetic_corpus["input_root"], manifest, docs_data, ledger)
    _progs, mappings = reconcile_programs_and_mappings(progs_data, docs, ledger)

    assert len(mappings) == 1
    assert mappings[0].program_code == "7510301"
    assert mappings[0].document_id == "doc_test_pdf_001"
    assert mappings[0].mapping_status == MappingStatus.MAPPED_CANDIDATE
    assert mappings[0].relationship == "curriculum_of"


# 2. Missing PDF detection
def test_missing_pdf_detection(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    synthetic_corpus["pdf_path"].unlink()  # Delete the physical file

    status, h, sz = verify_file_integrity(
        file_path=synthetic_corpus["pdf_path"],
        expected_hash=synthetic_corpus["pdf_hash"],
        ledger=ledger,
        source_identifier="test_doc",
        document_id="doc_missing",
    )

    assert status == IntegrityStatus.FILE_MISSING
    assert h is None
    assert sz is None
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.MISSING_PDF and i.severity == IssueSeverity.P1 for i in issues)


# 3. Corrupt PDF signature
def test_corrupt_pdf_signature(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    # Write invalid content missing %PDF- header
    synthetic_corpus["pdf_path"].write_bytes(b"INVALID_HEADER_NOT_A_PDF\n")

    status, _h, _sz = verify_file_integrity(
        file_path=synthetic_corpus["pdf_path"],
        expected_hash=None,
        ledger=ledger,
        source_identifier="test_corrupt",
        document_id="doc_corrupt",
    )

    assert status == IntegrityStatus.INVALID_FILE
    assert not check_pdf_magic(synthetic_corpus["pdf_path"])
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.CORRUPT_PDF and i.severity == IssueSeverity.P0 for i in issues)


# 4. Byte-level SHA-256 match
def test_byte_level_sha256_match(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    status, computed, sz = verify_file_integrity(
        file_path=synthetic_corpus["pdf_path"],
        expected_hash=synthetic_corpus["pdf_hash"],
        ledger=ledger,
        source_identifier="test_pdf",
        document_id="doc_valid",
    )

    assert status == IntegrityStatus.MATCHES_MANIFEST
    assert computed == synthetic_corpus["pdf_hash"]
    assert sz is not None and sz > 0
    assert len(ledger.get_issues()) == 0


# 5. SHA-256 mismatch
def test_sha256_mismatch(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    wrong_hash = "0000000000000000000000000000000000000000000000000000000000000000"

    status, computed, _sz = verify_file_integrity(
        file_path=synthetic_corpus["pdf_path"],
        expected_hash=wrong_hash,
        ledger=ledger,
        source_identifier="test_mismatch",
        document_id="doc_mismatch",
    )

    assert status == IntegrityStatus.HASH_MISMATCH
    assert computed == synthetic_corpus["pdf_hash"]
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.HASH_MISMATCH and i.severity == IssueSeverity.P1 for i in issues)


# 6. Duplicate document hash
def test_duplicate_document_hash(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    docs_data = [
        {
            "document_id": "doc_1",
            "title": "Doc 1",
            "local_path": "raw/pdf/01_7510301_test.pdf",
            "sha256": synthetic_corpus["pdf_hash"],
        },
        {
            "document_id": "doc_2",
            "title": "Doc 2",
            "local_path": "raw/pdf/01_7510301_test.pdf",
            "sha256": synthetic_corpus["pdf_hash"],
        },
    ]

    scan_source_inventory(synthetic_corpus["input_root"], {}, docs_data, ledger)
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.DUPLICATE_DOCUMENT and i.severity == IssueSeverity.P2 for i in issues)


# 7. Duplicate program code
def test_duplicate_program_code(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    progs_data = [
        {"major_code": "7510301", "major_name": "Program A"},
        {"major_code": "7510301", "major_name": "Program B"},
    ]

    reconcile_programs_and_mappings(progs_data, [], ledger)
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.DUPLICATE_PROGRAM_CODE and i.severity == IssueSeverity.P1 for i in issues)


# 8. Malformed JSONL
def test_malformed_jsonl(tmp_path: Path):
    ledger = IssueLedger()
    reader = MetadataReader(ledger)
    bad_file = tmp_path / "bad.jsonl"
    bad_file.write_text('{"valid": 1}\nNOT_VALID_JSON\n{"valid": 2}\n', encoding="utf-8")

    records = reader.read_programs_jsonl(bad_file)
    assert len(records) == 2
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.INVALID_METADATA and i.severity == IssueSeverity.P1 for i in issues)


# 9. Unknown or invalid program code
def test_unknown_or_invalid_program_code():
    ledger = IssueLedger()
    progs_data = [
        {"major_code": "", "major_name": "No Code"},
        {"major_code": "ABC", "major_name": "Invalid Code"},
    ]

    reconcile_programs_and_mappings(progs_data, [], ledger)
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.UNKNOWN_PROGRAM_CODE for i in issues)
    assert any(i.issue_type == IssueType.INVALID_METADATA for i in issues)


# 10. Ambiguous program-to-PDF mapping
def test_ambiguous_program_to_pdf_mapping(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    # 2 different programs pointing to the exact same curriculum PDF
    progs_data = [
        {
            "major_code": "7510301",
            "major_name": "Major 1",
            "attachments": [{"local_path": "raw/pdf/01_7510301_test.pdf"}],
        },
        {
            "major_code": "7510302",
            "major_name": "Major 2",
            "attachments": [{"local_path": "raw/pdf/01_7510301_test.pdf"}],
        },
    ]

    docs_data = [
        {
            "document_id": "doc_shared",
            "title": "Shared PDF",
            "local_path": "raw/pdf/01_7510301_test.pdf",
            "document_type": "pdf",
        }
    ]
    docs = scan_source_inventory(synthetic_corpus["input_root"], {}, docs_data, ledger)
    _, mappings = reconcile_programs_and_mappings(progs_data, docs, ledger)

    assert any(m.mapping_status == MappingStatus.AMBIGUOUS for m in mappings)
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.AMBIGUOUS_MAPPING and i.severity == IssueSeverity.P1 for i in issues)


# 11. Missing manifest hash
def test_missing_manifest_hash(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    status, _, _ = verify_file_integrity(
        file_path=synthetic_corpus["pdf_path"],
        expected_hash=None,
        ledger=ledger,
        source_identifier="missing_manifest",
        document_id="doc_no_hash",
    )

    assert status == IntegrityStatus.MANIFEST_HASH_MISSING
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.MANIFEST_HASH_MISSING and i.severity == IssueSeverity.P2 for i in issues)


# 12. Unknown date/cohort handling
def test_unknown_date_cohort_handling(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    docs_data = [
        {
            "document_id": "doc_undated",
            "title": "Undated",
            "local_path": "raw/pdf/01_7510301_test.pdf",
            "publication_date": None,
            "effective_from": None,
        }
    ]

    docs = scan_source_inventory(synthetic_corpus["input_root"], {}, docs_data, ledger)
    assert docs[0].publication_date is None
    assert docs[0].effective_from is None
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.UNKNOWN_EFFECTIVE_DATE for i in issues)


# 13. Invalid source file extension
def test_invalid_source_file_extension(synthetic_corpus: dict[str, Path]):
    ledger = IssueLedger()
    unsupported = synthetic_corpus["input_root"] / "raw" / "unsupported.exe"
    unsupported.write_bytes(b"MZ_TEST_EXE")

    docs = scan_source_inventory(synthetic_corpus["input_root"], {}, [], ledger)
    issues = ledger.get_issues()
    assert any(i.issue_type == IssueType.EXTRA_FILE_UNTRACKED for i in issues)
    # Untracked document is classified as UNKNOWN
    untracked_doc = next(d for d in docs if "unsupported" in (d.file_path or ""))
    assert untracked_doc.document_type == DocumentType.UNKNOWN


# 14. Empty source directory
def test_empty_source_directory(tmp_path: Path):
    empty_in = tmp_path / "empty_in"
    empty_in.mkdir()
    empty_out = tmp_path / "empty_out"

    code, summary = run_audit(input_root=empty_in, output_root=empty_out, quiet=True)
    assert code == 0
    assert summary is not None
    assert summary.total_files_on_disk == 0
    assert summary.total_documents_inventoried == 0


# 15. Deterministic output ordering
def test_deterministic_output_ordering(synthetic_corpus: dict[str, Path]):
    code1, _ = run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=synthetic_corpus["output_root"] / "run1",
        quiet=True,
    )
    code2, _ = run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=synthetic_corpus["output_root"] / "run2",
        quiet=True,
    )

    assert code1 == code2
    file1 = (synthetic_corpus["output_root"] / "run1" / "inventory" / "source_inventory.jsonl").read_text(encoding="utf-8")
    file2 = (synthetic_corpus["output_root"] / "run2" / "inventory" / "source_inventory.jsonl").read_text(encoding="utf-8")
    assert file1 == file2


# 16. CLI strict exit behavior
def test_cli_strict_exit_behavior(synthetic_corpus: dict[str, Path]):
    # In synthetic corpus, manifest hash matches perfectly -> strict exit code should be 0
    code, _ = run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=synthetic_corpus["output_root"],
        strict=True,
        quiet=True,
    )
    assert code == 0

    # Introduce a P1 issue (delete PDF)
    synthetic_corpus["pdf_path"].unlink()
    code_strict, _ = run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=synthetic_corpus["output_root"],
        strict=True,
        quiet=True,
    )
    assert code_strict == 1

    # In non-strict mode, P1 issue should exit with code 0
    code_non_strict, _ = run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=synthetic_corpus["output_root"],
        strict=False,
        quiet=True,
    )
    assert code_non_strict == 0


# 17. Dry-run does not write files
def test_dry_run_does_not_write_files(synthetic_corpus: dict[str, Path]):
    out = synthetic_corpus["output_root"] / "dry_run_out"
    code, summary = run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=out,
        dry_run=True,
        quiet=True,
    )

    assert code == 0
    assert summary is not None
    assert not out.exists()


# 18. Idempotent repeated execution
def test_idempotent_repeated_execution(synthetic_corpus: dict[str, Path]):
    out = synthetic_corpus["output_root"] / "idempotent"
    run_audit(input_root=synthetic_corpus["input_root"], output_root=out, quiet=True)
    mtime1 = (out / "reports" / "source_audit_summary.json").stat().st_mtime
    assert mtime1 > 0

    run_audit(input_root=synthetic_corpus["input_root"], output_root=out, quiet=True)
    summary_data = json.loads((out / "reports" / "source_audit_summary.json").read_text(encoding="utf-8"))
    assert summary_data["total_documents_inventoried"] == 2


# 19. Source PDF bytes remain unchanged
def test_source_pdf_bytes_remain_unchanged(synthetic_corpus: dict[str, Path]):
    before_bytes = synthetic_corpus["pdf_path"].read_bytes()
    before_hash = hashlib.sha256(before_bytes).hexdigest()

    run_audit(
        input_root=synthetic_corpus["input_root"],
        output_root=synthetic_corpus["output_root"],
        quiet=True,
    )

    after_bytes = synthetic_corpus["pdf_path"].read_bytes()
    after_hash = hashlib.sha256(after_bytes).hexdigest()
    assert before_bytes == after_bytes
    assert before_hash == after_hash


# 20. No record automatically receives approved authority status
def test_no_record_automatically_receives_approved_status(synthetic_corpus: dict[str, Path]):
    out = synthetic_corpus["output_root"] / "unapproved"
    run_audit(input_root=synthetic_corpus["input_root"], output_root=out, quiet=True)

    inv_lines = (out / "inventory" / "source_inventory.jsonl").read_text(encoding="utf-8").strip().splitlines()
    for line in inv_lines:
        record = json.loads(line)
        assert record["review_status"] == ReviewStatus.UNREVIEWED.value
        assert record["review_status"] != ReviewStatus.APPROVED.value

    map_lines = (out / "inventory" / "program_document_map.jsonl").read_text(encoding="utf-8").strip().splitlines()
    for line in map_lines:
        mapping = json.loads(line)
        assert mapping["mapping_status"] == MappingStatus.MAPPED_CANDIDATE.value
        assert mapping["mapping_status"] != MappingStatus.MAPPING_REVIEWED.value
