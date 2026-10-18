"""Program-to-document reconciliation and mapping ledger."""

from __future__ import annotations

import re
from typing import Any

from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.models import (
    DocumentType,
    IssueSeverity,
    IssueType,
    MappingStatus,
    ProgramDocumentMapping,
    ProgramRecord,
    SourceDocument,
)


def is_valid_major_code(code: str) -> bool:
    """Validate program/major code format (typically 7 numeric digits)."""
    if not isinstance(code, str):
        return False
    # EPU and MOET bachelor major codes are typically 7 digits, e.g., 7510301
    return bool(re.match(r"^\d{7}$", code.strip()))


def reconcile_programs_and_mappings(
    programs_data: list[dict[str, Any]],
    documents: list[SourceDocument],
    ledger: IssueLedger,
) -> tuple[list[ProgramRecord], list[ProgramDocumentMapping]]:
    """Reconcile programs and documents into explicit mapping ledger.

    Invariants:
    - Never assume positional 1:1 row ordering.
    - Candidate mappings remain MAPPED_CANDIDATE until human review.
    - Multiple document attachments per program are permitted.
    """
    programs: list[ProgramRecord] = []
    mappings: list[ProgramDocumentMapping] = []
    seen_program_codes: set[str] = set()

    # Index documents by multiple keys: document_id, local_path, source_url, program_code
    docs_by_id = {d.document_id: d for d in documents}
    docs_by_path = {d.file_path: d for d in documents if d.file_path}
    docs_by_url = {d.source_url: d for d in documents if d.source_url}

    for p_entry in programs_data:
        raw_code = p_entry.get("major_code")
        name = p_entry.get("major_name") or p_entry.get("name") or ""

        if not raw_code:
            ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.UNKNOWN_PROGRAM_CODE,
                affected_source=str(p_entry),
                description=f"Program record missing required major_code: '{name}'",
                recommended_action="Supply official MOET 7-digit major code.",
            )
            continue

        program_code = str(raw_code).strip()

        if not is_valid_major_code(program_code):
            ledger.add_issue(
                severity=IssueSeverity.P2,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=f"program:{program_code}",
                program_code=program_code,
                description=f"Program code '{program_code}' does not match standard 7-digit format.",
                recommended_action="Verify program code against MOET catalog.",
            )

        if program_code in seen_program_codes:
            ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.DUPLICATE_PROGRAM_CODE,
                affected_source=f"program:{program_code}",
                program_code=program_code,
                description=f"Duplicate program_code found in programs dataset: {program_code}",
                recommended_action="Deduplicate program entries.",
            )
        seen_program_codes.add(program_code)

        prog_issues: list[str] = []
        prog_record = ProgramRecord(
            program_code=program_code,
            display_name=name,
            degree=p_entry.get("degree"),
            duration=p_entry.get("duration"),
            specializations=p_entry.get("specializations", []),
            source_refs=[p_entry.get("source_url")] if p_entry.get("source_url") else [],
            identity_status="candidate",
            cohort=p_entry.get("cohort"),
            issues=prog_issues,
        )
        programs.append(prog_record)

        # Map to candidate documents via attachments
        attachments = p_entry.get("attachments", [])
        matched_docs: list[SourceDocument] = []

        for att in attachments:
            att_url = att.get("source_url")
            att_path = att.get("local_path")
            att_sha = att.get("sha256")

            matched = None
            if att_path and att_path.replace("\\", "/") in docs_by_path:
                matched = docs_by_path[att_path.replace("\\", "/")]
            elif att_url and att_url in docs_by_url:
                matched = docs_by_url[att_url]
            elif att_sha:
                for d in documents:
                    if d.byte_sha256 == att_sha or d.manifest_sha256 == att_sha:
                        matched = d
                        break

            if matched:
                matched_docs.append(matched)

        # If no attachment match, check documents by program_code tag
        if not matched_docs:
            for d in documents:
                if program_code in d.program_codes:
                    matched_docs.append(d)

        if not matched_docs:
            iss = ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.UNMAPPED_DOCUMENT,
                affected_source=f"program:{program_code}",
                program_code=program_code,
                description=f"No candidate document found for program {program_code} ({name})",
                recommended_action="Locate curriculum PDF or verify crawler extraction for this program.",
            )
            prog_issues.append(iss.issue_id)
        else:
            # Generate mappings
            for doc in matched_docs:
                rel = "curriculum_of" if doc.document_type == DocumentType.CURRICULUM else "listing_for"
                mapping_id = f"map_{program_code}_{doc.document_id}"
                mapping = ProgramDocumentMapping(
                    mapping_id=mapping_id,
                    program_code=program_code,
                    document_id=doc.document_id,
                    relationship=rel,
                    mapping_status=MappingStatus.MAPPED_CANDIDATE,  # Invariant: never auto-reviewed
                    evidence_refs=[doc.file_path or doc.source_url or doc.document_id],
                )
                mappings.append(mapping)

    # Detect ambiguous documents linked to multiple distinct programs
    doc_to_programs: dict[str, list[str]] = {}
    for m in mappings:
        doc_to_programs.setdefault(m.document_id, []).append(m.program_code)

    for doc_id, p_codes in doc_to_programs.items():
        if len(set(p_codes)) > 1:
            doc_obj = docs_by_id.get(doc_id)
            # Only curriculum PDFs should typically be 1-to-1; listings can be 1-to-many
            if doc_obj and doc_obj.document_type == DocumentType.CURRICULUM:
                iss = ledger.add_issue(
                    severity=IssueSeverity.P1,
                    issue_type=IssueType.AMBIGUOUS_MAPPING,
                    affected_source=doc_id,
                    document_id=doc_id,
                    description=(
                        f"Curriculum document {doc_id} is associated with multiple program codes: {p_codes}"
                    ),
                    evidence={"document_id": doc_id, "program_codes": p_codes},
                    recommended_action="Verify if the PDF is a joint curriculum or if crawler metadata confused mappings.",
                )
                # Update mapping status to AMBIGUOUS
                for m in mappings:
                    if m.document_id == doc_id:
                        m.mapping_status = MappingStatus.AMBIGUOUS
                        m.conflict_reason = f"Associated with multiple programs: {p_codes}"
                        m.issues.append(iss.issue_id)

    return sorted(programs, key=lambda p: p.program_code), sorted(mappings, key=lambda m: m.mapping_id)
