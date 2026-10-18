"""File byte integrity and cryptographic hash verification.

Requirements:
- Streaming SHA-256 computation in 64KB chunks (never load entire 20MB+ files into memory).
- PDF header/magic bytes validation (%PDF-).
- Independent integrity statuses without certifying source authority.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.models import IntegrityStatus, IssueSeverity, IssueType


def compute_streaming_sha256(file_path: Path, chunk_size: int = 65536) -> str:
    """Compute SHA-256 hex digest using streaming chunks."""
    hasher = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()


def check_pdf_magic(file_path: Path) -> bool:
    """Verify that file begins with standard PDF header '%PDF-'."""
    try:
        with open(file_path, "rb") as f:
            header = f.read(5)
            return header.startswith(b"%PDF-")
    except OSError:
        return False


def verify_file_integrity(
    file_path: Path | None,
    expected_hash: str | None,
    ledger: IssueLedger,
    source_identifier: str,
    document_id: str | None = None,
) -> tuple[IntegrityStatus, str | None, int | None]:
    """Inspect physical file existence, size, magic signature and SHA-256.

    Returns:
        tuple of (IntegrityStatus, computed_byte_sha256, actual_size_bytes)
    """
    if file_path is None or not file_path.exists():
        ledger.add_issue(
            severity=IssueSeverity.P1,
            issue_type=IssueType.MISSING_PDF,
            affected_source=source_identifier,
            document_id=document_id,
            description=f"Expected source file does not exist on disk: {file_path}",
            recommended_action="Ensure the crawler artifact is downloaded and accessible.",
        )
        return IntegrityStatus.FILE_MISSING, None, None

    try:
        size = file_path.stat().st_size
        if size == 0:
            ledger.add_issue(
                severity=IssueSeverity.P0,
                issue_type=IssueType.CORRUPT_PDF,
                affected_source=source_identifier,
                document_id=document_id,
                description=f"File exists but is 0 bytes (empty): {file_path}",
                recommended_action="Re-download or quarantine the empty file.",
            )
            return IntegrityStatus.INVALID_FILE, None, 0

        # Check PDF signature if extension is .pdf
        is_pdf = file_path.suffix.lower() == ".pdf"
        if is_pdf and not check_pdf_magic(file_path):
            ledger.add_issue(
                severity=IssueSeverity.P0,
                issue_type=IssueType.CORRUPT_PDF,
                affected_source=source_identifier,
                document_id=document_id,
                description=f"File has .pdf extension but lacks '%PDF-' magic header: {file_path}",
                recommended_action="Quarantine file and inspect whether it is corrupted or an error page.",
            )
            computed_hash = compute_streaming_sha256(file_path)
            return IntegrityStatus.INVALID_FILE, computed_hash, size

        # Compute streaming hash
        computed_hash = compute_streaming_sha256(file_path)

        # Compare with expected hash
        if not expected_hash:
            ledger.add_issue(
                severity=IssueSeverity.P2,
                issue_type=IssueType.MANIFEST_HASH_MISSING,
                affected_source=source_identifier,
                document_id=document_id,
                description=f"File exists on disk with hash {computed_hash[:12]}, but manifest hash is missing.",
                recommended_action="Update crawl manifest with the computed hash after independent verification.",
            )
            return IntegrityStatus.MANIFEST_HASH_MISSING, computed_hash, size

        if computed_hash.lower() == expected_hash.lower():
            return IntegrityStatus.MATCHES_MANIFEST, computed_hash, size

        ledger.add_issue(
            severity=IssueSeverity.P1,
            issue_type=IssueType.HASH_MISMATCH,
            affected_source=source_identifier,
            document_id=document_id,
            description=(
                f"SHA-256 hash mismatch: disk={computed_hash[:16]}... "
                f"manifest={expected_hash[:16]}..."
            ),
            evidence={
                "computed_sha256": computed_hash,
                "manifest_sha256": expected_hash,
                "file_path": str(file_path),
            },
            recommended_action="Investigate if the file was modified, truncated, or replaced during/after download.",
        )
        return IntegrityStatus.HASH_MISMATCH, computed_hash, size

    except OSError as e:
        ledger.add_issue(
            severity=IssueSeverity.P0,
            issue_type=IssueType.CORRUPT_PDF,
            affected_source=source_identifier,
            document_id=document_id,
            description=f"OS read error accessing file {file_path}: {e}",
            recommended_action="Check filesystem permissions and disk health.",
        )
        return IntegrityStatus.READ_ERROR, None, None
