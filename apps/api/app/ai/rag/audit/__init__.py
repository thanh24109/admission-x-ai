"""Phase 2 Data Inventory and Source Audit module."""

from app.ai.rag.audit.integrity import compute_streaming_sha256, verify_file_integrity
from app.ai.rag.audit.inventory import scan_source_inventory
from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.mapper import reconcile_programs_and_mappings
from app.ai.rag.audit.metadata_reader import MetadataReader
from app.ai.rag.audit.models import (
    AuditIssue,
    AuditSummary,
    DocumentType,
    IntegrityStatus,
    IssueSeverity,
    IssueType,
    MappingStatus,
    ProgramDocumentMapping,
    ProgramRecord,
    ReviewStatus,
    SourceDocument,
)
from app.ai.rag.audit.report import generate_audit_artifacts

__all__ = [
    "AuditIssue",
    "AuditSummary",
    "DocumentType",
    "IntegrityStatus",
    "IssueLedger",
    "IssueSeverity",
    "IssueType",
    "MappingStatus",
    "MetadataReader",
    "ProgramDocumentMapping",
    "ProgramRecord",
    "ReviewStatus",
    "SourceDocument",
    "compute_streaming_sha256",
    "generate_audit_artifacts",
    "reconcile_programs_and_mappings",
    "scan_source_inventory",
    "verify_file_integrity",
]
