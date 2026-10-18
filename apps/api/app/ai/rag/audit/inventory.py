"""Inventory scanner and reconciler for physical and metadata source artifacts."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app.ai.rag.audit.integrity import compute_streaming_sha256, verify_file_integrity
from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.models import (
    DocumentType,
    IntegrityStatus,
    IssueSeverity,
    IssueType,
    MappingStatus,
    ReviewStatus,
    SourceDocument,
)


def classify_document(local_path_str: str | None, doc_type_raw: str | None) -> DocumentType:
    """Classify candidate document type based on evidence."""
    if not local_path_str:
        if doc_type_raw == "html":
            return DocumentType.PROGRAM_LISTING
        if doc_type_raw == "pdf":
            return DocumentType.CURRICULUM
        return DocumentType.UNKNOWN

    norm = local_path_str.lower().replace("\\", "/")
    if norm.endswith(".pdf"):
        return DocumentType.CURRICULUM
    if norm.endswith((".html", ".htm")):
        return DocumentType.PROGRAM_LISTING
    return DocumentType.UNKNOWN


def scan_source_inventory(
    input_root: Path,
    manifest_data: dict[str, Any] | None,
    document_records: list[dict[str, Any]],
    ledger: IssueLedger,
) -> list[SourceDocument]:
    """Scan and reconcile physical files and metadata into SourceDocument records."""
    documents: list[SourceDocument] = []
    seen_doc_ids: set[str] = set()
    seen_local_paths: set[str] = set()
    hash_to_docs: dict[str, list[str]] = {}

    url_to_hash = manifest_data.get("url_to_hash", {}) if manifest_data else {}
    crawl_run_id = manifest_data.get("run_id") if manifest_data else None

    # 1. Process documents from documents.jsonl
    for record in document_records:
        doc_id = record.get("document_id")
        if not doc_id:
            ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.INVALID_METADATA,
                affected_source="documents.jsonl",
                description="Document record missing required 'document_id'",
                evidence=record,
                recommended_action="Ensure all records in documents.jsonl have a unique document_id.",
            )
            continue

        if doc_id in seen_doc_ids:
            ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.DUPLICATE_DOCUMENT,
                affected_source="documents.jsonl",
                document_id=doc_id,
                description=f"Duplicate document_id found: {doc_id}",
                recommended_action="Resolve ID collisions in documents.jsonl.",
            )
        seen_doc_ids.add(doc_id)

        source_url = record.get("source_url")
        canonical_url = record.get("canonical_url")
        parent_url = record.get("parent_url")
        raw_local_path = record.get("local_path")
        manifest_hash = record.get("sha256") or url_to_hash.get(source_url)
        reported_size = record.get("file_size_bytes")
        major_code = record.get("major_code")
        program_codes = [major_code] if major_code else []

        # Determine physical file path
        file_path_on_disk: Path | None = None
        rel_path_str: str | None = None
        if raw_local_path:
            norm_rel = raw_local_path.replace("\\", "/")
            seen_local_paths.add(norm_rel)
            candidate_path = input_root / norm_rel
            if candidate_path.exists():
                file_path_on_disk = candidate_path
                rel_path_str = norm_rel
            else:
                # File path specified in metadata but missing on disk
                rel_path_str = norm_rel

        # Verify integrity
        integrity_status, computed_hash, actual_size = verify_file_integrity(
            file_path=file_path_on_disk,
            expected_hash=manifest_hash,
            ledger=ledger,
            source_identifier=source_url or raw_local_path or doc_id,
            document_id=doc_id,
        )

        doc_type = classify_document(raw_local_path, record.get("document_type"))

        # Temporal check: unknown dates must stay unknown
        pub_date = record.get("publication_date")
        eff_from = record.get("effective_from")
        eff_to = record.get("effective_to")
        cohort = record.get("academic_cohort") or record.get("cohort")

        doc_issues: list[str] = []
        if pub_date is None and eff_from is None and doc_type == DocumentType.CURRICULUM:
            iss = ledger.add_issue(
                severity=IssueSeverity.P2,
                issue_type=IssueType.UNKNOWN_EFFECTIVE_DATE,
                affected_source=source_url or str(file_path_on_disk),
                document_id=doc_id,
                description=f"Document {doc_id} has no explicit effective_from or publication_date in metadata.",
                recommended_action="Retain date as unknown; do not guess cohort from filename.",
            )
            doc_issues.append(iss.issue_id)

        # Track hash duplicates across documents
        if computed_hash:
            hash_to_docs.setdefault(computed_hash, []).append(doc_id)

        doc_obj = SourceDocument(
            document_id=doc_id,
            document_type=doc_type,
            source_url=source_url,
            canonical_url=canonical_url,
            parent_url=parent_url,
            crawl_run_id=crawl_run_id,
            retrieved_at=record.get("downloaded_at"),
            file_path=rel_path_str if file_path_on_disk else None,
            byte_sha256=computed_hash,
            manifest_sha256=manifest_hash,
            mime_type="application/pdf" if doc_type == DocumentType.CURRICULUM else (
                "text/html" if doc_type == DocumentType.PROGRAM_LISTING else None
            ),
            file_size_bytes=actual_size,
            reported_size_bytes=reported_size,
            integrity_status=integrity_status,
            mapping_status=MappingStatus.MAPPED_CANDIDATE if program_codes else MappingStatus.UNMAPPED,
            review_status=ReviewStatus.UNREVIEWED,  # Strict invariant: never auto-approved
            program_codes=program_codes,
            publication_date=pub_date,
            effective_from=eff_from,
            effective_to=eff_to,
            academic_cohort=cohort,
            issues=doc_issues,
            metadata_extra=record.get("metadata_extra", {}),
        )
        documents.append(doc_obj)

    # 2. Check for extra physical files on disk that are not tracked in documents.jsonl
    raw_dir = input_root / "raw"
    if raw_dir.exists():
        for file_path in raw_dir.rglob("*"):
            if file_path.is_file():
                rel = file_path.relative_to(input_root).as_posix()
                if rel not in seen_local_paths and not file_path.name.startswith("."):
                    iss = ledger.add_issue(
                        severity=IssueSeverity.P2,
                        issue_type=IssueType.EXTRA_FILE_UNTRACKED,
                        affected_source=rel,
                        description=f"Untracked raw file discovered on disk: {rel}",
                        recommended_action="Inspect whether file belongs to the crawl corpus and add to metadata.",
                    )
                    # Also inventory untracked file
                    comp_hash, actual_sz = None, None
                    try:
                        actual_sz = file_path.stat().st_size
                        if actual_sz > 0:
                            comp_hash = compute_streaming_sha256(file_path)
                    except OSError:
                        pass

                    extra_doc = SourceDocument(
                        document_id=f"untracked_{file_path.stem[:12]}",
                        document_type=classify_document(rel, None),
                        file_path=rel,
                        byte_sha256=comp_hash,
                        file_size_bytes=actual_sz,
                        integrity_status=IntegrityStatus.NOT_CHECKED,
                        mapping_status=MappingStatus.UNMAPPED,
                        review_status=ReviewStatus.UNREVIEWED,
                        issues=[iss.issue_id],
                    )
                    documents.append(extra_doc)

    # 3. Surface duplicate document hashes
    for h, doc_ids in hash_to_docs.items():
        if len(doc_ids) > 1:
            ledger.add_issue(
                severity=IssueSeverity.P2,
                issue_type=IssueType.DUPLICATE_DOCUMENT,
                affected_source=f"hash:{h[:16]}",
                description=f"Multiple documents share identical byte SHA-256 hash: {doc_ids}",
                evidence={"shared_hash": h, "document_ids": doc_ids},
                recommended_action="Deduplicate or verify why multiple document records share identical bytes.",
            )

    return sorted(documents, key=lambda d: d.document_id)
