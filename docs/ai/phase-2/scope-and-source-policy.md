# Phase 2 — Source Scope, Trust Boundaries & Review Policy

## Authorized starting scope

The existing Phase 0 collection consists of program listings and candidate **curriculum** PDFs linked through `data/crawled`. Inventory numbers come from existing crawler artifacts, not from this plan's independent inspection of each PDF.

### Source classes

| Class | Example | Admissible Phase 2 claims | Restricted claims |
|---|---|---|---|
| Program directory HTML | `https://epu.edu.vn/page/dai-hoc` | Program listing/links *after review* | Tuition, cutoff, quota, admission method |
| Curriculum PDF | Candidate PDF under `raw/pdf/` with original EPU URL | Curriculum content, courses, structure, cohort **only if text and applicability verified** | Admissions policies, tuition, scores, quotas |
| Admissions notice/policy PDF | **Not assumed present in approved V1 corpus** | Only after separately registered, reviewed, versioned intake | Never inferred from curriculum |
| Untrusted web/snippets/synthetic test data | Third-party or fixture | Never an official claim | All EPU-specific assertions |

`epu.edu.vn`, `old.epu.edu.vn` and `tuyensinh.epu.edu.vn` URLs are provenance candidates, **not cryptographic proof**. A hostname allowlist is not evidence that content is authentic, current, or in force.

## Evidence state machine (proposed)

`discovered → downloaded → hash_checked → parsed → mapping_reviewed → content_reviewed → approved`. Invalid/ambiguous inputs can move to `quarantined`; superseded revisions become `superseded`. An approval must be a review event, not automatically inferred from a successful parser or a crawler attribute.

Keep independent dimensions for:

- **Acquisition:** missing / available / corrupt.
- **Integrity:** not_checked / matches_manifest / mismatch / no_manifest_hash.
- **Mapping:** unmapped / proposed / reviewed / rejected.
- **Extraction:** not_run / partial / complete / failed.
- **Authority:** unreviewed / reviewed / approved / rejected.
- **Temporal validity:** unknown / applicable / expired / superseded.

Do not collapse these into a single Boolean `verified`. A match to the manifest hash only proves consistency with the crawl record, not authenticity of EPU publication.

## Provenance minimum

Each source needs stable document ID, program ID(s), original URL and retrieval timestamp, local storage reference, SHA-256 of **actual bytes**, crawl manifest hash when present, MIME/type, doc classification, version/cohort and applicability with `unknown` allowed, approval status, reviewer and timestamp. A page/section/table reference needs document hash + 1-based PDF page number and extraction tool/version.

Do not create fake page numbers or excerpts. Preserve source snippets with original Vietnamese diacritics; normalization must retain traceability to original page(s).

## Security and privacy

- Allowlisted fetch destinations and no arbitrary user-supplied URL ingestion; reject redirects to untrusted hosts.
- Prevent path traversal, oversized files, decompression bombs, unsupported file types, and external links/scripts embedded inside PDFs.
- Never execute PDF content, embedded attachments, macros or inferred instructions.
- Strip/redact personal information from excerpts if discovered; do not send source text to third-party parsing/embedding services without explicit approval.
- Preserve local originals as immutable inputs; parser outputs stored separately.
- Synthetic fixtures remain separate from real source artifacts.

## Human review and disputes

Only an authorized reviewer can approve a mapping/version and factual content. Hash mismatches, non-unique program mapping, missing PDFs, discrepant program codes, illegible tables, and uncertain effective years are quarantine conditions until resolved. Review history must be append-only or otherwise auditable.

### Release boundaries

Phase 2 exports an **approved corpus subset** and an explicit unresolved backlog. It does **not** mark all 45 pending factual golden scenarios as evaluable automatically, and does not authorize policy claims from curriculum material. Existing RulebaseEngine, DecisionEngine and citation contracts from Phase 1 remain the safety baseline.
