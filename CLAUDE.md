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
npm run dev:worker       # document pipeline worker (polls ingestion_jobs; part of npm run dev)

npm test                 # pytest apps/api/tests + evals/harness/tests
npm run test:api
npm run test:evals
npm run test:crawler     # tests/test_crawler (root-level tests dir)
npm run crawler:student-portal   # crawl sv.epu.edu.vn news (see Notes)
uv run pytest apps/api/tests/test_decision_engine.py::test_name -q   # single test

npm run lint:api         # ruff check apps/api evals workers scripts (line-length 100, py311)
npm run format:api
npm run lint:web         # next lint
npm run build:web        # this is all frontend CI runs
npm --prefix apps/web test   # node --test --experimental-strip-types on an explicit file list
```

Frontend tests use Node's built-in runner, not Jest/Vitest. **New test files have to be added to the `test` script in `apps/web/package.json` by hand.** Because tests run under raw Node type-stripping, the modules they import (`src/lib/chatClient.ts`, `src/i18n/config.ts`, …) use relative imports with explicit `.ts` extensions instead of the `@/` alias (`tsconfig` has `allowImportingTsExtensions`, so such modules may also import each other's values, e.g. `services/adminUserService.ts`).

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

Other pieces: `core/config.py` (pydantic-settings; reads `.env` from cwd **and** repo root, and rewrites `DATABASE_URL` to `postgresql+asyncpg://`, falling back to the Supabase IPv4 pooler); `db/session.py` (optional SQLAlchemy async pool, initialized only when `DATABASE_URL` is set; `/health/db` reports it). `workers/` are stubs.

**Database schema & migrations:** `supabase/migrations/0001_init.sql` is the legacy bootstrap (documents, chunks, handovers) and is not managed by Alembic. Everything newer goes through **Alembic** in `apps/api/migrations/` (config `apps/api/alembic.ini`, async/asyncpg, URL from `DATABASE_URL`). ORM models live in `app/db/models/` on `app.db.base.Base`; `env.py` only manages tables present on that metadata. Revisions `0001_auth`, `0002_user_admin` (profile columns, `must_change_password`, `user_activity_logs`), `0003_document_categories` (`document_categories`, minimal `knowledge_documents`), `0004_knowledge_documents_files` (file columns, processing state) and `0005_document_ingestion` (pipeline tables, see Document pipeline) execute the idempotent, legacy-safe SQL in `migrations/sql/` statement by statement (`app/db/sql_script.py`; asyncpg rejects multi-statement prepares, and Alembic wraps statements in `text()`, so avoid `:name` tokens). `env.py` refuses `APP_ENV=production` without `-x allow_production=true`; downgrading either revision requires `ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1`. `tests/test_auth_schema.py` and `tests/test_user_admin_schema.py` check that ORM models and migration SQL declare the same columns.

```bash
npm run db:migrate:sql   # print SQL only, no DB connection — review before applying
npm run db:migrate       # alembic upgrade head against DATABASE_URL
npm run db:revision -- "message"   # autogenerate from ORM models
npm run seed:dev         # dry run; add -- --apply. Needs APP_ENV=development + DEV_*_PASSWORD
npm run storage:setup    # dry run; add -- --apply [--verify]. Supabase Storage bucket for documents
npm run seed:documents   # dry run; add -- --apply. Seeds data/crawled/sv_epu files into the knowledge base
```

DB-backed tests (`tests/test_auth_migration_live.py`, `tests/test_auth_flow_live.py`) run only with `AUTH_TEST_DATABASE_URL` set in the shell; `conftest.py` gives each test a throwaway schema whose `search_path` deliberately excludes `public` (with `public` in the path, a migrated database's `public.alembic_version` makes Alembic skip the upgrade and the test writes to real tables).

**Auth (docs/auth/03-auth-implementation.md):** `/api/v1/auth/{login,refresh,logout,logout-all,me}` in `api/routes/auth.py`; logic in `services/auth_service.py` (ORM, owns its transactions). Access token = HS256 JWT, 15 min (`core/security.py`, needs `JWT_SECRET` ≥ 32 chars, else auth endpoints return 503). Refresh token = opaque random string in an HttpOnly cookie (`Path=/api/v1/auth`), stored only as SHA-256 in `auth_sessions`, rotated on every refresh; replaying a rotated token after a 20 s grace revokes the whole login (`family_id`), within the grace it returns 409 `refresh_race`. `load_principal` re-checks user status, `token_version`, role and session on every request. RBAC: `api/deps.py` → `get_current_user`, `get_optional_user` (`/chat` stays open to guests), `require_roles(RoleCode...)`; current matrix: handovers GET = ACADEMIC_STAFF/ADMIN, POST = any user; metrics = ADMIN; conversations = any user. Dependencies validate the bearer token before asking for a DB session, so missing tokens give 401 even without a database. Roles: `STUDENT | ACADEMIC_STAFF | ADMIN` (`core/roles.py`); the web UI still calls students `CANDIDATE` (mapping in `apps/web/src/lib/authRoles.ts`). Errors are `{"detail": {"code", "message"}}` with Vietnamese messages. Demo quick login (`GET /auth/demo-accounts`, `POST /auth/demo-login {role}`) signs into the seeded `DEV_*_EMAIL` accounts without a password; it exists only when `APP_ENV=development` **and** `DEMO_LOGIN_ENABLED=true` (404 otherwise); `components/auth/DemoQuickLogin.tsx` renders it on `/login` only when the API lists demo accounts.

**Admin user management (docs/admin-users/):** `api/routes/admin_users.py` (`/api/v1/admin/users…` and `/api/v1/admin/roles`, ADMIN only) over `services/admin_user_service.py`; list/stats/departments, CRUD (soft delete), `PATCH …/role`, `POST …/lock|unlock|reset-password`, `GET …/activities`. Creating or resetting an account sets the temporary password `ADMIN_TEMP_PASSWORD` (default `123456789`), flags `must_change_password` and returns the password once for hand-over; the user then calls `POST /auth/change-password`. Role change, lock, delete and reset revoke the user's sessions (so `load_principal` rejects their tokens at once). Admins cannot change their own role, lock, reset or delete themselves (409 `cannot_modify_self`). Every change and every login is written to `user_activity_logs` via `services/activity_log.py`, in the same transaction. `core/permissions.py` describes what each role may do; it mirrors the RBAC in the routes and does not grant anything by itself.

**Document categories (docs/document-categories/):** `api/routes/document_categories.py` → `services/document_category_service.py`. Read (`GET /api/v1/document-categories?q=`, `/{id}`) is open to any signed-in user; create/update/delete and `GET …/slug-preview` need ADMIN. Documents (`knowledge_documents.category_id`) reference a category by its uuid with `ON DELETE RESTRICT`; the slug is never a foreign key. The slug is generated on the server from the name (`core/slug.py`, mirrored by `apps/web/src/lib/vietnameseText.ts`), suffixed `-2`, `-3`… on conflict, regenerated on rename, and rejected if a client sends it. Names are unique case-insensitively. `DELETE` on a category with documents returns 409 `category_in_use` unless `?move_to=<id>` is given, in which case documents are moved and the category deleted in one transaction. Search (`q`) and sorting are accent-insensitive and done in Python (few categories, no `unaccent`).

**Knowledge documents (docs/knowledge-sources/):** `api/routes/knowledge_documents.py` → `services/knowledge_document_service.py` (`/api/v1/knowledge-documents`: paged list with `q`/`category_id`/`file_type`/`status`/`sort`, `/stats`, `/{id}`, multipart `POST` upload, `PATCH`, `bulk/category`, `{id}/reprocess`, `{id}/download` signed URL, `DELETE`, `bulk/delete`). ADMIN and ACADEMIC_STAFF read/upload/edit; delete is ADMIN only. Alembic `0004_knowledge_documents_files` adds the file columns, `processing_status` (`pending|processing|indexed|failed`, separate from the publication `status`) and the accent-free `search_text`/`title_key` that the service rewrites on every write (search is `LIKE` on `search_text`). Uploads are checked on extension, magic bytes, size and SHA-256 duplicates; the object is stored before the row is inserted (removed if the insert fails), and on delete the row goes first, then the file (best effort). Tests override `deps.get_storage` with `tests/fake_storage.py`. Nothing indexes documents yet: uploads stay `pending`.

**File storage (docs/storage/01-supabase-storage.md):** uploaded documents go to the private Supabase Storage bucket `STORAGE_BUCKET` (default `knowledge-documents`; 50 MB, PDF/DOC/DOCX/PPTX/XLSX/JPEG/PNG only), created by `scripts/setup_storage.py`. `services/storage.py` (`SupabaseStorage`, async httpx) is the only way in: it uses the secret key, there are no `storage.objects` policies for anon/authenticated, and browsers get short-lived signed URLs. Object keys are ASCII: `documents/<document uuid>/<slug>.<ext>` (`document_object_key`); the original name and title belong in the database. Uploads go through `/api/v1/knowledge-documents` (see Knowledge documents); `scripts/seed_knowledge_documents.py` seeds the crawled files through the same service (folder = category slug, file name = title, SHA-256 duplicates skipped).

**Document pipeline (ADMISSION_X_AI_DOCUMENT_EXTRACTION_ARCHITECTURE.md, docs/ingestion/):** built task by task (§12 of the architecture doc; Task 1 audit in `docs/ingestion/01-audit.md`, with the decisions taken). Alembic `0005_document_ingestion` adds `document_versions` (one per extraction run), `document_pages` (per-page provenance: kind, method, Gemini model), `ingestion_jobs` (the queue) and three status columns on `knowledge_documents` (`extraction_status`, `review_status`, `index_status`, lowercase values, CHECKed). `processing_status` is no longer written directly: `services/ingestion_status.sync_document_state` derives it. Jobs (`services/ingestion_jobs.py`) are claimed with `FOR UPDATE SKIP LOCKED` under a lease that the worker renews; `RetryLater` re-queues without using an attempt (model quota), `JobError(retryable=…)` retries with backoff or fails; one active job per (document, stage). The loop is `services/ingestion_worker.IngestionWorker`, started by `workers/ingestion/worker.py` (stage handlers registered in `build_handlers`); it polls because the Supabase pooler has no LISTEN/NOTIFY. Job errors and logs hold codes and short messages only, never document text. Markdown goes to the separate private bucket `STORAGE_MARKDOWN_BUCKET` (`knowledge-markdown`, `markdown_object_key`), created by `npm run storage:setup`. Only ADMIN starts extraction and reviews; extraction covers PDF, DOCX, JPG, PNG only; documents over 30 pages need ADMIN confirmation. Extraction (Task 2): `app/ai/ingestion/` is pure (no DB/IO). The ADMIN chooses how to extract: `router.preview` (`GET …/{id}/extraction-preview`) first classifies every page without extracting it (`PageCategory`: text, text_with_images, unreadable = broken text layer per `text_quality` (under 5 % Vietnamese diacritics, common in old school PDFs), scan, empty, image, document) and suggests a mode; the ADMIN then picks `ExtractionMode` `auto` (readable pages via PyMuPDF/MarkItDown, the rest via Gemini), `parser_only` (no Gemini; such pages are skipped with `vlm_not_selected`) or `by_page` (Gemini for the listed `vlm_pages`, PyMuPDF for the others). `router.make_plan` validates it per file type (`ALLOWED_MODES`: DOCX auto/parser_only, images auto only); the plan travels in the job `options` and is reported on versions as `mode`/`vlm_pages`. Readable PDF pages go through PyMuPDF (tables via `find_tables`, "Chương"/short "Điều" lines as headings); a broken text layer is never kept. DOCX goes through MarkItDown, with python-docx flagging merged cells. Pages sent to Gemini are `needs_vlm` until Task 3. `services/extraction_service.py` has `preview_extraction`, `request_extraction` (`POST /knowledge-documents/{id}/extract` with `mode`, `vlm_pages`, `confirm_large`, ADMIN; `/reprocess` is the same; bad plans give 422 `invalid_extraction_plan` with `reason`) and `ExtractStage` (the worker handler: pages to `document_pages`, draft with `<!-- page: N -->` markers to the Markdown bucket, version moves to `extracted` + `needs_extraction_review`, or to `needs_vlm`). Reads: `GET …/{id}/extraction|versions|jobs`, and `GET /knowledge-documents/jobs` (queue).

## Evals (`evals/harness`)

`runner.py` loads a JSONL golden dataset (`loader.py`, `validator.py`), sends each case to every adapter whose `supports_case` matches (`adapters/policy_adapter.py`, `decision_adapter.py`, `contract_adapter.py`), scores with `evaluators/`, and writes JSON and Markdown reports. Cases no adapter supports are reported as unsupported, never silently dropped. `--strict` fails CI on regressions. Changes to decision or rules behavior usually require updating dataset expectations as well.

## Frontend architecture (`apps/web`)

Next.js 15 App Router + React 19, Tailwind 3, shadcn-style Radix components (`components.json`), zustand, react-hook-form + zod, next-intl.

- **Role areas** under `src/app/`: public portal (`/`, `/tuyensinh`, `/dao-tao`, `/post`, `/page`), student (`/candidate/*`, the legacy name for the student area), `/admin/*` (documents, RAG eval, roles and permissions), `/staff/*` (academic staff: handovers, document review, questions, reports). Each area has its own layout component in `src/components/<area>/layout/`.
- **Mostly mock data**: most screens read from `src/data/*Mock*.ts` and `src/services/*` with types in `src/types/`. Real API calls go through `NEXT_PUBLIC_API_URL`; check whether a screen is still mock-backed before assuming it is wired. `/admin/users` is API-backed: `lib/adminUsers.ts` maps API ↔ UI (roles `student|officer|admin` ↔ `STUDENT|ACADEMIC_STAFF|ADMIN`, Vietnam-time dates) and `services/adminUserService.ts` calls it through `authFetch`; the role matrix page `/admin/users/roles` is still mock. `/admin/documents/categories` is API-backed too (`services/documentCategoryService.ts`, `lib/documentCategories.ts`); the slug field in its form is a read-only preview from the server. `/admin/documents` (Nguồn tri thức) is API-backed (`services/knowledgeDocumentService.ts`, `lib/knowledgeDocuments.ts`). The document pipeline UI (Task 2) uses `services/ingestionService.ts` and `lib/ingestion.ts` (API shapes, `pipelineStage` picking one badge from the three status groups, `<!-- page: N -->` splitting). The list shows pipeline badges and an ADMIN-only "Trích xuất" action: `components/admin/knowledge/useDocumentExtraction.tsx` opens `ExtractDialog` (pre-check summary, suggested mode, the three modes, page list parsed by `parsePageRanges`; for documents over 30 pages starting there is the confirmation; `ApiError.details` carries extra error fields) and polls while an extraction runs. For API documents, `/admin/documents/[id]` renders `components/admin/documents/detail/live/*` (Tổng quan, Xử lý & nhật ký, Nội dung trích xuất; `useDocumentPipeline` polls while a job is active); the Chunk/Cấu hình tabs and the sample tabs stay mock until Task 7. `/admin/documents/sync` shows the real queue (`LiveProcessingQueue`), the sample artboard only in demo mode.
- **Auth**: `src/lib/apiClient.ts` (`createAuthClient`) keeps the access token in memory only, sends `credentials: "include"` for the refresh cookie, refreshes once on 401 with a single shared in-flight refresh, and retries a 409 race once. `src/lib/authContext.tsx` (`AuthProvider`/`useAuth`, types in `src/types/auth.ts`) is the app-wide provider: silent refresh on load, proactive refresh before expiry, `login`, `loginAsDemo`, `logout`, `logoutAll`, `changePassword`, `authFetch`. `components/auth/PasswordChangeGate.tsx` (in the root layout) blocks the app until a user flagged `mustChangePassword` sets their own password. Use `authFetch` for API calls that should carry the user's identity, and `user` from `useAuth()` for display (components fall back to static sample names only when signed out). Route protection is `components/auth/RouteGuard.tsx` (redirects to `/login?next=…`; `safeNextPath` blocks open redirects); it is a UX guard, the API enforces access. There is no mock/localStorage auth any more (`NEXT_PUBLIC_ENABLE_MOCK_AUTH` was removed); use demo login for quick sign-ins. Register/forgot/reset-password pages still call backend endpoints that do not exist yet.
- **Chat trust boundary**: `src/lib/chatClient.ts` validates API responses and citation URLs (an allowlist of `APPROVED_DOCUMENT_PATH_PREFIXES` plus traversal/encoding checks). On failure it shows `SAFE_STATIC_ERROR_MESSAGE` and never synthesizes answers or citations on the client.
- **i18n**: only the homepage is localized, using `messages/{vi,en}.json` and `src/i18n/` with a cookie-based locale (`epu_home_locale`, default `vi`). The `vi` and `en` keys must stay in sync; `tests/homepageI18n.test.ts` checks this.
- Design tooling: `.impeccable/` config; `make design-audit` runs `npx impeccable detect apps/web`.

## Notes

- Implementation history and acceptance criteria per task are in `docs/ai/phase-1/`, `docs/ai/phase-2/`, `docs/academic-staff/`, and `docs/frontend/`.
- Crawler: `npm run crawler:student-portal` (`scripts/crawler/crawl_epu_student_portal.py`, parsers in `parsers/epu_student_portal.py`, shared `downloader.py`/`storage.py`) crawls the student portal news of sv.epu.edu.vn (Bản tin xu hướng, Thông báo chung, Cẩm nang sinh viên, Quy định - Quy chế), 10 newest articles per category by default (`--max-articles 0` for all), into `data/crawled/sv_epu/<category>/<date>_<slug>/` with the page, body text, `metadata.json` and attached files (PDF/DOCX/images from media.epu.edu.vn); complete articles are skipped on re-runs (`--refresh` to redo). The old admissions crawler (programs, tuyensinh pages) and its data in `data/crawled` / `data/processed` were removed; `apps/api/app/ai/rag/audit` and `rag/extraction` (Phase 2 tools) still expect that old layout.
