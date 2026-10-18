# Phase 2 — Proposed Canonical Data Contracts (V1 Design)

**Design only:** these are JSONL field contracts for later implementation, not a database schema/migration and not a claim of completed extraction.

## 1. SourceDocument

Required: `document_id` (stable), `document_type` (`curriculum|program_listing|admissions_policy|unknown`), `source_url`, `crawl_run_id`, `retrieved_at`, `file_path`, `byte_sha256` (if bytes available), `integrity_status`, `mapping_status`, `review_status`, `issues[]`. Optional: `manifest_sha256`, `mime_type`, `file_size_bytes`, `publication_date`, `effective_from`, `effective_to`, `academic_cohort`, `program_codes[]`, `supersedes_document_id`, `reviewer_reference`, `reviewed_at`.

- `document_id` should not be the filename alone. Use stable provenance identity and version/hash.
- A revised PDF must not overwrite or re-label a previous reviewed revision without audit.
- A missing local file means no computed byte SHA-256; leave it null and record the reason.

## 2. ProgramRecord

Required: `program_code` (string preserving leading zeros), `display_name`, `source_refs[]`, `identity_status`. Optional: `aliases[]`, `degree`, `duration`, `specializations[]`, `cohort`. Names/codes from crawler are **candidates** until compared with source; preserve original raw spelling.

## 3. ProgramDocumentMapping

Required: `program_code`, `document_id`, `relationship` (`curriculum_of|listing_for|unknown`), `mapping_status`, `evidence_refs[]`. Optional: `confidence_note`, `reviewer_reference`, `reviewed_at`, `conflict_reason`. A mapping can be many-to-one or many-to-many; **do not enforce 1:1 unless verified**.

## 4. ExtractedPage

Required: `document_id`, `document_byte_sha256`, `page_number` (1-based PDF page), `extraction_status`, `extractor_name`, `extractor_version`, `blocks[]`. Block types `text|table|heading|image_placeholder|unknown` carry `block_id`, reading order, text or table structure, optional bounding box. Maintain original page coordinates if available. No synthetic line/page references.

## 5. NormalizedSection

Required: `section_id`, `document_id`, `document_byte_sha256`, `heading`, `source_pages[]`, `content_blocks[]`, `normalization_version`, `review_status`. Optional: `section_type`, `program_code`, `cohort`, `warnings[]`.

## 6. AuditIssue and ReviewEvent

`AuditIssue`: `issue_id`, `document_id/program_code`, `severity`, `issue_type`, `source_ref`, `description`, `proposed_action`, `status` and reviewer.  
`ReviewEvent`: `event_id`, `subject_id`, `decision` (`approve|reject|request_changes`), `reviewer_reference`, `reviewed_at`, `evidence_refs[]`, `notes`.

## Validation requirements

- JSON schema/Pydantic strict parsing with unknown fields explicitly controlled and standardized UTF-8.
- Positive 1-based pages; no cross-document page citation without matching byte SHA-256.
- Unique stable keys and consistent foreign references; do not infer missing source references.
- Separate extraction status, evidence authenticity, and human approval.
- Exclude `unknown`, `quarantined` or unapproved admissions claims from any approved export.
- Keep source-specific temporal semantics; do not convert curriculum update year into admissions year.
- Preserve exact source page and table cells for future citation checks.

## Handoff to Phase 3

Export only validated records alongside a schema version, parser version, immutable hash manifest, review ledger, QA summary and unresolved-issue list. Phase 3 chooses SQL tables and migrations independently while honoring these provenance contracts.
