# Task 2.1 — Data Inventory & Source Audit Plan

**Status:** Planned, not executed. **No counts below are independently certified.**

## Inputs in the current repository

- `data/crawled/manifests/crawl_manifest.json`: reported 39 URLs, 39 downloads, 38 extracted programs; `file_inventory: {}`; `url_to_hash` map.
- `data/crawled/metadata/programs.jsonl` and `programs.json`: candidate program records.
- `data/crawled/metadata/documents.jsonl`: candidate document metadata.
- `data/crawled/reports/programs_summary.md`: table of 38 programs, 38 PDF names and reported total 359.17 MB.
- `data/crawled/raw/pdf/` and `data/crawled/raw/html/`: local raw artifacts to inspect.
- `apps/api/app/ai/rag/ingestion/pipeline.py`: still a stub; no parser evaluation implied.

## Proposed deterministic audit steps

1. **Snapshot** current `main` SHA, manifest run ID, input file paths, sizes and hash of every metadata file; do not edit originals.
2. **Enumerate actual byte files** in `raw/pdf/` and HTML folder. Verify availability, readable PDF magic/header, file sizes, duplicate SHA-256, missing/extra files; never assume summary implies local availability.
3. **Parse metadata** JSONL line-by-line; validate UTF-8, schema variations, unique program codes, duplicate IDs/links and missing fields. Keep invalid lines in an error report without silently dropping them.
4. **Cross-join** program metadata, document metadata, summary rows, original source URLs, manifest URL hashes, and local PDF filenames. Record unmatched and many-to-one cases. Do not invent mapping from positional row order or title similarity.
5. **Recompute SHA-256 from raw PDF bytes** and compare with the manifest hash for the matching *source URL*. Treat absent/mismatched hashes as review issues, not as trusted.
6. **Classify** each candidate document as curriculum / program HTML / admissions_policy / unknown from reviewable evidence, not filenames alone.
7. **Temporal audit:** separate crawl date, PDF filename year, document publication date, program cohort and admissions year. Unknown values stay unknown.
8. **Inspect risk samples** including largest PDFs, scanned or mixed-language pages, dense tables, duplicate versions and documents lacking obvious codes. Record rationale.
9. **Issue ledger** every discrepancy with severity, category, source identifier, reproducible observation and remedy.
10. **Sign off inventory** only on independently verified counts, mapping ledger and outstanding quarantine.

## Output artifacts for Task 2.1 implementation

| Artifact | Proposed path | Content |
|---|---|---|
| Inventory snapshot | `data/processed/inventory/source_inventory.jsonl` | One row per source file/URL; byte hash, size, provenance and statuses |
| Mapping ledger | `data/processed/inventory/program_document_map.jsonl` | Candidate program↔PDF mapping with evidence/review status |
| Discrepancies | `data/processed/reports/source_audit_issues.jsonl` | Missing/corrupt/duplicate/conflict/unsupported |
| Human audit report | `docs/ai/phase-2/task-2.1-implementation-report.md` | Verified counts, checks, samples, limitations |
| Test fixtures | `apps/api/tests/` or appropriate isolated data tests | Synthetic corrupted/duplicate/missing inputs |

These are **target paths**, not statements that files already exist. If data is too large for Git, publish only reproducible manifests/reports, with external content-addressed storage decision documented. Never commit unreviewed data as authoritative factual gold labels.

## Quality gate

- Audit tool runs offline, deterministically, read-only on source data.
- All metadata input rows accounted for: valid + rejected = total.
- All source-to-document relationships include explicit `mapped`, `unmapped` or `ambiguous` status.
- Every hash claim has a source-byte computation; mismatch is surfaced.
- No source promoted to `approved` automatically.
- Clear distinction between **reported 38 PDFs** and **verified local PDF count**.
- Test missing/corrupt PDF, duplicate hashes, wrong mapping, non-PDF masquerade, malformed JSONL and temporal ambiguity.
- CLI returns nonzero for structurally invalid inputs or required inventory artifacts missing. Quarantinable input quality defects are reported with meaningful severity; not silently swallowed.

## Important ambiguity to resolve

The manifest states `total_files_downloaded: 39` while the report lists 38 PDFs; the 39 includes a program-page HTML entry in `url_to_hash`. This is not automatically a mismatch: reconcile by artifact type and actual files. The manifest `file_inventory` object is empty, so bytes must be independently enumerated.

Do not claim admissions document intake or source validation is complete until the original published bytes and authorized review are recorded.
