# Admission X AI — Phase 2: Data Preparation & Verification

**Status:** Proposed for project-owner review; **not approved for implementation**.  
**Branch:** `docs/phase-2-data-preparation-plan`  
**Baseline:** Phase 1 acceptance report on `main` and [Agentic RAG Roadmap V1](../phase-1/agentic-rag-roadmap.md).

## Objective

Produce a trustworthy, auditable, **offline** canonical corpus from existing collected EPU program/curriculum inputs. Phase 2 verifies inventory, source identity, program-to-document mapping, PDF extraction, tables, sections, pages, and human QA; it **does not** claim admissions-specific factual answers are ready.

### Scope boundary

- **In:** inventory, source catalog, local byte-hash verification, PDF parsing and table/layout extraction, normalized page/section representations, provenance, quality/quarantine, deterministic tests, acceptance artifacts.
- **Out:** Supabase database migrations (Phase 3), embeddings and indexing (Phase 4), hybrid retrieval (Phase 5), LLM answers (Phase 6), LangGraph (Phase 7), production API or chat changes (Phases 8–9).
- **Source semantics:** curriculum PDFs can support statements about a *verified curriculum* only. They do **not** establish admission scores, quotas, tuition, admissions methods, or future policies. New admissions documents require separate authorized intake and review.
- **Trust invariant:** `downloaded` / `hash_matches_manifest` / `parsed` / `mapping_checked` **do not imply** `approved_for_official_answers`.

## Actual repository baseline observed

| Path | Observation at planning review |
|---|---|
| `data/crawled/manifests/crawl_manifest.json` | Reports crawl run `run_programs_20261017_083156`, 39 discovered/downloaded URLs, 38 program records; `file_inventory` is an empty object. |
| `data/crawled/metadata/programs.jsonl`, `programs.json`, `documents.jsonl` | Candidate machine-readable metadata exists, not yet independently validated. |
| `data/crawled/reports/programs_summary.md` | Reports 38 programs and 38 normalized curriculum PDF filenames, aggregate ~359.17 MB; summary is **not** independent file-byte verification. |
| `data/crawled/raw/pdf/` | Raw PDF directory exists; local working-tree presence and exact file bytes must be checked by Task 2.1. |
| `apps/api/app/ai/rag/ingestion/pipeline.py` | Placeholder raising `NotImplementedError`; no operational Phase 2 parser is established. |
| `evals/datasets/golden_admission_v1.jsonl` | 80 scenario specifications; 45 factual cases remain `NOT_EVALUABLE` until evidence review. |

**Do not interpret reported counts as a verified 1:1 mapping without comparing all three metadata layers, local files, source URLs and hashes.** In particular, the manifest has 39 downloaded URLs (including HTML), not a verified 39-PDF corpus.

## Plan documents (read in order)

1. [scope-and-source-policy.md](scope-and-source-policy.md) — document types, provenance, trust and approval boundaries.
2. [data-inventory-and-audit-plan.md](data-inventory-and-audit-plan.md) — precise Task 2.1 inventory/QA plan.
3. [data-contracts.md](data-contracts.md) — proposed canonical records and status model (design contract only).
4. [implementation-plan.md](implementation-plan.md) — Tasks 2.1–2.5, dependencies, tests, exit gates.
5. [acceptance-criteria.md](acceptance-criteria.md) — verifiable conditions for sign-off and transfer to Phase 3.

## Sequencing and change management

Each Task 2.x is implemented on a separate feature branch, independently audited, merged after applicable checks, and recorded in `docs/ai/phase-2/task-2.x-implementation-report.md`. Do not modify Phase 1 runtime safety/response contracts merely to accommodate raw corpus data. Phase 2 implementation begins **only after this documentation PR is reviewed/merged**.

## Open decisions before Task 2.2

- Local PDF accessibility in CI, artifact storage and maximum file size.
- Parser/tool choice and page/table fidelity evaluation procedure.
- Authority/reviewer for approving document versions and program mappings.
- Whether scanned PDFs require an explicitly authorized OCR workflow.
- Supported academic cohort/effective-date taxonomy and retention policy.
