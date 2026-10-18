"""Canonical data models for Phase 2 Task 2.1 Data Inventory & Source Audit.

Follows specifications defined in docs/ai/phase-2/data-contracts.md.
All models are strictly typed and deterministic.
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class DocumentType(str, Enum):
    """Classification of documents discovered in the crawl corpus."""

    CURRICULUM = "curriculum"
    PROGRAM_LISTING = "program_listing"
    ADMISSIONS_POLICY = "admissions_policy"
    UNKNOWN = "unknown"


class IntegrityStatus(str, Enum):
    """File byte and cryptographic hash verification status."""

    NOT_CHECKED = "NOT_CHECKED"
    MATCHES_MANIFEST = "MATCHES_MANIFEST"
    HASH_MISMATCH = "HASH_MISMATCH"
    MANIFEST_HASH_MISSING = "MANIFEST_HASH_MISSING"
    FILE_MISSING = "FILE_MISSING"
    INVALID_FILE = "INVALID_FILE"
    READ_ERROR = "READ_ERROR"


class MappingStatus(str, Enum):
    """Status of the association between academic programs and candidate documents."""

    MAPPED_CANDIDATE = "MAPPED_CANDIDATE"
    MAPPING_REVIEWED = "MAPPING_REVIEWED"
    UNMAPPED = "UNMAPPED"
    AMBIGUOUS = "AMBIGUOUS"
    CONFLICTING = "CONFLICTING"
    REJECTED = "REJECTED"


class ReviewStatus(str, Enum):
    """Human review and authority status. Defaults to UNREVIEWED.

    Invariant: No automated script or crawler hash comparison promotes
    a document to APPROVED or VERIFIED.
    """

    UNREVIEWED = "UNREVIEWED"
    IN_REVIEW = "IN_REVIEW"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    NEEDS_REVISION = "NEEDS_REVISION"


class IssueSeverity(str, Enum):
    """Severity classification for audit findings."""

    P0 = "P0"  # Critical integrity/security blocker (corrupt file, zero bytes)
    P1 = "P1"  # Missing file, unresolved mapping conflict, hash mismatch
    P2 = "P2"  # Recoverable metadata, untracked extra file, ambiguous date
    P3 = "P3"  # Cosmetic / minor documentation gap


class IssueType(str, Enum):
    """Categorized data quality and integrity issue types."""

    MISSING_PDF = "MISSING_PDF"
    CORRUPT_PDF = "CORRUPT_PDF"
    HASH_MISMATCH = "HASH_MISMATCH"
    DUPLICATE_DOCUMENT = "DUPLICATE_DOCUMENT"
    DUPLICATE_PROGRAM_CODE = "DUPLICATE_PROGRAM_CODE"
    UNKNOWN_PROGRAM_CODE = "UNKNOWN_PROGRAM_CODE"
    AMBIGUOUS_MAPPING = "AMBIGUOUS_MAPPING"
    UNMAPPED_DOCUMENT = "UNMAPPED_DOCUMENT"
    INVALID_METADATA = "INVALID_METADATA"
    UNSUPPORTED_FILE_TYPE = "UNSUPPORTED_FILE_TYPE"
    UNKNOWN_EFFECTIVE_DATE = "UNKNOWN_EFFECTIVE_DATE"
    MANIFEST_HASH_MISSING = "MANIFEST_HASH_MISSING"
    EXTRA_FILE_UNTRACKED = "EXTRA_FILE_UNTRACKED"
    SCHEMA_VIOLATION = "SCHEMA_VIOLATION"


class AuditIssue(BaseModel):
    """A structured finding recorded in the data quality ledger."""

    model_config = ConfigDict(extra="forbid")

    issue_id: str = Field(description="Deterministic identifier, e.g. ISS-001")
    severity: IssueSeverity
    issue_type: IssueType
    affected_source: str
    program_code: str | None = None
    document_id: str | None = None
    description: str
    evidence: dict[str, Any] | str | None = None
    recommended_action: str
    status: str = "open"


class SourceDocument(BaseModel):
    """A physical or discovered source document record in the inventory."""

    model_config = ConfigDict(extra="forbid")

    document_id: str = Field(description="Stable provenance identity, e.g. doc_<hash12>")
    document_type: DocumentType = DocumentType.UNKNOWN
    source_url: str | None = None
    canonical_url: str | None = None
    parent_url: str | None = None
    crawl_run_id: str | None = None
    retrieved_at: str | None = None
    file_path: str | None = Field(
        default=None, description="Relative repo path if file exists, else null"
    )
    byte_sha256: str | None = Field(
        default=None, description="SHA-256 computed from actual file bytes"
    )
    manifest_sha256: str | None = Field(
        default=None, description="SHA-256 recorded in crawl manifest"
    )
    mime_type: str | None = None
    file_size_bytes: int | None = Field(
        default=None, description="Actual physical byte size on disk"
    )
    reported_size_bytes: int | None = Field(
        default=None, description="Size reported in crawler metadata"
    )
    integrity_status: IntegrityStatus = IntegrityStatus.NOT_CHECKED
    mapping_status: MappingStatus = MappingStatus.UNMAPPED
    review_status: ReviewStatus = ReviewStatus.UNREVIEWED
    program_codes: list[str] = Field(default_factory=list)
    publication_date: str | None = None
    effective_from: str | None = None
    effective_to: str | None = None
    academic_cohort: str | None = None
    issues: list[str] = Field(default_factory=list, description="Associated issue IDs")
    metadata_extra: dict[str, Any] = Field(default_factory=dict)


class ProgramRecord(BaseModel):
    """A standardized undergraduate program record extracted from metadata."""

    model_config = ConfigDict(extra="forbid")

    program_code: str = Field(description="Major code preserving leading zeros")
    display_name: str
    degree: str | None = None
    duration: str | None = None
    specializations: list[str] = Field(default_factory=list)
    source_refs: list[str] = Field(default_factory=list)
    identity_status: str = "candidate"
    cohort: str | None = None
    issues: list[str] = Field(default_factory=list)


class ProgramDocumentMapping(BaseModel):
    """Explicit mapping entry between an academic program and a candidate document."""

    model_config = ConfigDict(extra="forbid")

    mapping_id: str = Field(description="Stable deterministic mapping ID")
    program_code: str
    document_id: str
    relationship: str = "curriculum_of"  # curriculum_of | listing_for | unknown
    mapping_status: MappingStatus = MappingStatus.MAPPED_CANDIDATE
    evidence_refs: list[str] = Field(default_factory=list)
    confidence_note: str | None = None
    reviewer_reference: str | None = None
    reviewed_at: str | None = None
    conflict_reason: str | None = None
    issues: list[str] = Field(default_factory=list)


class AuditSummary(BaseModel):
    """Executive summary metrics of the audit run."""

    model_config = ConfigDict(extra="forbid")

    audit_timestamp: str
    input_root: str
    output_root: str
    total_manifest_urls: int
    total_files_on_disk: int
    total_programs_reported: int
    total_programs_reconciled: int
    total_documents_inventoried: int
    total_mappings_generated: int
    hash_verified_count: int
    hash_mismatch_count: int
    missing_file_count: int
    corrupt_file_count: int
    unmapped_document_count: int
    ambiguous_mapping_count: int
    total_issues: int
    p0_issues_count: int
    p1_issues_count: int
    p2_issues_count: int
    p3_issues_count: int
    is_clean_audit: bool
