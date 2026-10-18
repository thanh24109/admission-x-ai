# Phase 2 — Work Breakdown, Dependencies & Deliverables

**Approach:** 5 independently auditable tasks with scoped PRs. No Supabase, embeddings, retrieval or LLM deployment in this phase.

| Task | Goal | Dependencies | Main deliverables | Gate |
|---|---|---|---|---|
| 2.1 Inventory & Source Audit | Reconcile crawl records, program metadata and actual PDF bytes | Docs approved | Inventory CLI, mapping ledger, discrepancy report, audit report | All inputs accounted; hashes/mappings honest |
| 2.2 PDF Extraction | Extract original PDF pages and tables without losing provenance | 2.1 | Page/block extractor, parser interface, extraction reports, synthetic tests | Proven pages, reproducible failures, table QA |
| 2.3 Normalization | Build coherent program/section/page representation | 2.2 | Canonical JSONL, versioned schema, validators, normalization tests | Traceable back to PDF bytes/page |
| 2.4 Provenance & Human QA | Review mapping, document effective date/cohort and extracted content | 2.3 | Review ledger, quarantine, source approval rules, sampled QA | No automatic approval; critical issues resolved |
| 2.5 Phase 2 Acceptance | Validate exports and prepare Phase 3 handoff | 2.1–2.4 | Acceptance report, manifest and approved subset, unresolved backlog | Formal PASS / PASS WITH CONDITIONS / FAIL |

## Task 2.2 extraction strategy

Use a small offline proof of concept before committing to a parser: select representative text PDFs, dense tables, mixed layouts and scanned pages. Compare at least two extraction approaches when practical, recording trade-offs (table-cell fidelity, exact page attribution, speed, licensing). Do not assume OCR is required; route image-only pages to `requires_ocr_review` until approved. Fail deterministically on missing/corrupt files. Preserve coordinates/reading order where feasible.

## Task 2.3 normalization

- Maintain raw text/table and normalized text separately.
- Stable section IDs tied to document hash/version and page range.
- Retain course names, credit/unit columns, prerequisites and academic cohort when explicitly in source.
- Do not fabricate metadata when PDF omits it.
- Explicit handling for duplicate pages, merged tables, section boundaries and Unicode issues.
- Keep future chunking design metadata; actual embedding/indexing is Phase 4.

## Task 2.4 review and quarantine

- Human review sampling plans must include tricky/failed cases, not only clean PDFs.
- A reviewer decides approved document/version and program mapping; parser confidence is only an aid.
- Quarantine unknown/mismatched documents and preserve the original bytes.
- Document official-source applicability and document type separately.
- No direct write into trusted citation catalog solely from crawler fields.

## Guardrails and tests (every task)

- No network access required for default test suite; use bounded synthetic fixtures.
- Treat PDF/HTML as untrusted input; no execution of embedded payloads.
- No modification of existing 80 golden or 8 synthetic evaluation records without separate review.
- Do not weaken RulebaseEngine, DecisionEngine, citation verifier, or frontend URL protections.
- No new user-facing answer-generation behavior.
- Track parse success, page coverage, table-fidelity sample, mapping coverage and approval counts **with raw numerators/denominators**. Targets to be calibrated after Task 2.1 and representative PDF sampling, not invented in advance.

## Suggested implementation branch sequence

`feat/phase-2-task-2-1-source-audit` → `feat/phase-2-task-2-2-pdf-extraction` → `feat/phase-2-task-2-3-normalization` → `feat/phase-2-task-2-4-provenance-qa` → `feat/phase-2-task-2-5-acceptance`.

Each branch starts from fresh `main` after previous audited merge, with an implementation report under `docs/ai/phase-2/`. No automatic merge.

## Known risks and prerequisites

- PDFs may be too large for CI; an approved artifact store and representative fixture subset may be necessary.
- Manifest `file_inventory` is empty, limiting direct filename-to-hash verification.
- Source URLs can contain update years that differ from relevant academic cohort.
- Admission-policy document supply is not confirmed in the approved Phase 0 corpus.
- Existing Phase 1 acceptance reports use local file links; new reports should use repository-relative links.
- Dependency vulnerabilities noted in Phase 1 should be reviewed separately; no unscoped dependency upgrade in Phase 2 data parser tasks.
