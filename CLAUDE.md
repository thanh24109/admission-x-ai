# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project context

Monorepo for an EPU (Electric Power University, Vietnam) RAG chatbot. It started as **Admission X AI** (an admissions/tuyển sinh assistant) and is being moved to an **academic affairs (học vụ) document Q&A** system. Expect admissions-era names to remain on purpose: `run_admission_graph`, `AdmissionState`, `/candidate/*` routes, `golden_admission*.jsonl`, and Vietnamese admissions copy in fallbacks. Don't rename these as a side effect of other work; renames need their own planned refactor (see README §12). The admissions datasets and crawler output are **not** valid academic-affairs knowledge.

User-facing strings are mostly Vietnamese. Product intent lives in `PRODUCT.md` and `README_ACADEMIC_RAG_AI.md`.

## Commands

Run everything from the repo root. Python is a `uv` workspace (root `pyproject.toml` → member `apps/api`), so `uv run` from the root resolves the `app.*` package.

```bash
npm run setup            # npm install + uv sync + apps/web install
npm run dev              # API (:8000) + web (:3000) via concurrently
npm run dev:api          # uv run uvicorn app.main:app --reload --port 8000
npm run dev:web          # next dev in apps/web

npm test                 # pytest apps/api/tests + evals/harness/tests
npm run test:api
npm run test:evals
npm run test:crawler     # tests/test_crawler (root-level tests dir)
uv run pytest apps/api/tests/test_decision_engine.py::test_name -q   # single test

npm run lint:api         # ruff check apps/api evals workers scripts (line-length 100, py311)
npm run format:api
npm run lint:web         # next lint
npm run build:web        # this is all frontend CI runs
npm --prefix apps/web test   # node --test --experimental-strip-types on an explicit file list
```

Frontend tests use Node's built-in runner, not Jest/Vitest. **New test files have to be added to the `test` script in `apps/web/package.json` by hand.** Because tests run under raw Node type-stripping, the modules they import (`src/lib/chatClient.ts`, `src/i18n/config.ts`, …) use relative imports with explicit `.ts` extensions instead of the `@/` alias.

Offline eval harness (what backend CI runs after pytest):

```bash
PYTHONPATH=apps/api:. uv run python -m evals.harness.runner \
  --dataset evals/datasets/golden_admission_v1.jsonl --mode all --strict --output evals/reports/ci/golden
# --mode: all | policy | decision | contract   (contract suite: evals/datasets/synthetic_contracts_v1.jsonl)
```

Docker: `cp .env.example .env && docker compose up --build`. `make` targets mirror the npm scripts.

## Backend architecture (`apps/api/app`)

There are two parallel layers. They are **not connected yet**:

1. **Live request path**: `main.py` → `api/routes/chat.py` → `ai/graph/builder.run_admission_graph`. Despite the LangGraph framing, this is a plain loop over node functions in `ai/graph/nodes.py` (`input_guard → intent_classifier → retrieve → generate → grounding_check → confidence_gate`). `retrieve` returns empty context, so every chat currently becomes a handover. No LLM or vector store is wired in.

2. **Deterministic policy stack** (Phase 1, heavily tested, used by tests and evals only):
   - `ai/config/policy_config.py` loads and validates `docs/ai/phase-1/rulebase-v1.yaml`. The YAML in `docs/` is runtime config, not just documentation.
   - `ai/rules/` (`RulebaseEngine`) evaluates rules `RB-01…RB-13` into a `PolicyEvaluationReport`.
   - `ai/decision/engine.py` (`DecisionEngine`) turns the report plus evidence/citation state into a `DecisionResult` (ANSWER / PARTIAL_ANSWER / CLARIFY / ABSTAIN / SAFE_FALLBACK / BLOCK / OFFER_HANDOVER). Its evaluation order follows `docs/ai/phase-1/decision-matrix.md`.
   - `ai/decision/mappings.assemble_response_envelope` → `schemas/response_envelope.py`; citations follow `schemas/citation.py`.
   - `ai/guardrails/` (injection, PII, commitment guard) and `ai/tools/contracts.py`.

   These modules are deliberately pure: no LLM, DB, or HTTP. Code comments cite their governing spec in `docs/ai/phase-1/*.md` (decision-matrix, response-contract, citation-contract, agent-state-execution-policy). Read the spec before changing behavior, because the evals encode it.

Invariants the tests and evals enforce: only verified official evidence produces `ANSWER` with citations; general-knowledge answers never carry official citations; offering a handover never creates a ticket; prompt-injection and PII rules short-circuit to BLOCK before evidence is checked.

Other pieces: `core/config.py` (pydantic-settings; reads `.env` from cwd **and** repo root, and rewrites `DATABASE_URL` to `postgresql+asyncpg://`, falling back to the Supabase IPv4 pooler); `db/session.py` (optional SQLAlchemy async pool, initialized only when `DATABASE_URL` is set; `/health/db` reports it). Schema is in `supabase/migrations/`. `workers/` are stubs.

## Evals (`evals/harness`)

`runner.py` loads a JSONL golden dataset (`loader.py`, `validator.py`), sends each case to every adapter whose `supports_case` matches (`adapters/policy_adapter.py`, `decision_adapter.py`, `contract_adapter.py`), scores with `evaluators/`, and writes JSON and Markdown reports. Cases no adapter supports are reported as unsupported, never silently dropped. `--strict` fails CI on regressions. Changes to decision or rules behavior usually require updating dataset expectations as well.

## Frontend architecture (`apps/web`)

Next.js 15 App Router + React 19, Tailwind 3, shadcn-style Radix components (`components.json`), zustand, react-hook-form + zod, next-intl.

- **Role areas** under `src/app/`: public portal (`/`, `/tuyensinh`, `/dao-tao`, `/post`, `/page`), student (`/candidate/*`, the legacy name for the student area), `/admin/*` (documents, RAG eval, roles and permissions), `/staff/*` (academic staff: handovers, document review, questions, reports). Each area has its own layout component in `src/components/<area>/layout/`.
- **Mostly mock data**: most screens read from `src/data/*Mock*.ts` and `src/services/*` with types in `src/types/`. Real API calls go through `NEXT_PUBLIC_API_URL`; check whether a screen is still mock-backed before assuming it is wired.
- **Auth is mocked**: `src/lib/mockAuth.tsx` provides ADMIN / CANDIDATE / ACADEMIC_STAFF roles through localStorage. It is active only when `NODE_ENV=development` **and** `NEXT_PUBLIC_ENABLE_MOCK_AUTH=true`. Keep that double gate.
- **Chat trust boundary**: `src/lib/chatClient.ts` validates API responses and citation URLs (an allowlist of `APPROVED_DOCUMENT_PATH_PREFIXES` plus traversal/encoding checks). On failure it shows `SAFE_STATIC_ERROR_MESSAGE` and never synthesizes answers or citations on the client.
- **i18n**: only the homepage is localized, using `messages/{vi,en}.json` and `src/i18n/` with a cookie-based locale (`epu_home_locale`, default `vi`). The `vi` and `en` keys must stay in sync; `tests/homepageI18n.test.ts` checks this.
- Design tooling: `.impeccable/` config; `make design-audit` runs `npx impeccable detect apps/web`.

## Notes

- Implementation history and acceptance criteria per task are in `docs/ai/phase-1/`, `docs/ai/phase-2/`, `docs/academic-staff/`, and `docs/frontend/`.
- README lists `crawler:crawl/report/retry` npm scripts that don't exist. The admissions crawler lives in `scripts/crawler/` (`cli.py`, `sources.yaml`); the only wired script is `npm run crawler:programs`.
