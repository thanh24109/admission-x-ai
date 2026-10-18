# Phase 2 — Acceptance Criteria & Phase 3 Entry Gate

## Task gates

**2.1 — Inventory**
- All manifest URLs and metadata input records reconciled with actual files, not inferred from reported totals.
- Unique program identities and candidate mappings reviewed; ambiguous cases quarantined.
- File-byte SHA-256 calculated where actual files exist; hash mismatches explicitly documented.
- Executable deterministic audit tests and repeatable inventory snapshot; zero silent omissions.

**2.2 — Extraction**
- Reproducible 1-based PDF page text and table provenance.
- Representative QA across text/table/scan types with measured coverage and logged failure classes.
- Malformed PDFs or unavailable files fail/report safely; no fabricated text/pages.
- Original raw PDFs unchanged.

**2.3 — Normalization**
- Schema-validated program/document/page/section records with versioned IDs.
- Complete bidirectional traceability from normalized block to source document hash/page.
- Null/unknown for unconfirmed effective dates or missing fields; no inferred EPU policy claims.

**2.4 — Provenance & QA**
- A documented reviewer process, decisions and immutable/equivalent audit trail.
- Unapproved/quarantined inputs excluded from approved subset.
- Conflicting mappings, duplicate revisions, document classification and year/cohort ambiguity reported.
- Verified byte integrity clearly separate from authentic authority and human approval.

**2.5 — Acceptance / Go-No-Go**
- All mandatory tests passing and evidence backed by reproducible commands and files.
- Complete inventory and processing report with counts, numerators, denominators and exceptions.
- Manifested Phase 3 handoff of approved subset (or explicitly limited approved subset).
- Every open P0/P1 identified and resolved or Phase 2 verdict is FAIL.
- P2/P3 and source availability limitations in risk register.
- Final `docs/ai/phase-2/phase-2-acceptance-report.md` verdict: PASS, PASS WITH CONDITIONS, or FAIL; owner sign-off required.

## Cross-phase regression gate

Run Phase 1 backend/harness and frontend security tests in CI as relevant to every code change. Phase 2 must not weaken admission safeguards or promote raw PDF chunks to `OFFICIAL_EPU` evidence without approval and citation-to-source provenance.

## Phase 3 entry criteria

1. Owner approves Phase 2 acceptance report.
2. Stable canonical schema & versioning documented; parser provenance reproducible.
3. Approved corpus subset and review ledger available to load into Supabase, with quarantined/unverified inputs explicitly excluded.
4. Document source trust/applicability contract accepted by backend and future search adapters.
5. Phase 3 implementation can start with SQL migrations, pgvector/FTS indexes and permissions **without having to invent missing source metadata**.

**No Phase 2 acceptance criterion requires** embeddings, working hybrid retrieval, LLM answers, LangGraph, production UI, or factual scoring of all 45 pending admission scenarios.
