-- Alembic revision 0005_document_ingestion — extraction versions, page provenance and the
-- background job queue of the document pipeline (docs/ingestion/01-audit.md §4, §6).
-- Executed statement by statement by migrations/versions/0005_document_ingestion.py.
--
-- Additive and idempotent like 0001-0004. Status values are lowercase like the rest of the
-- schema; they follow the three groups of the architecture doc §8.2 (extraction / review /
-- index) plus `needs_vlm` (pages that only Gemini can read, Task 3).
-- knowledge_documents keeps processing_status: the service derives it from the three new
-- columns (app/services/ingestion_status.py) so the list API and UI keep working.
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

-- ---------------------------------------------------------------------------
-- 1. document_versions: one row per extraction run of a document
-- ---------------------------------------------------------------------------
create table if not exists document_versions (
  id                uuid primary key default gen_random_uuid(),
  document_id       uuid not null references knowledge_documents(id) on delete cascade,
  version_no        int  not null,
  source_sha256     text not null,
  extraction_status text not null default 'uploaded',
  review_status     text not null default 'not_reviewed',
  index_status      text not null default 'not_indexed',
  extracted_md_key  text,
  reviewed_md_key   text,
  curated_md_key    text,
  page_count        int,
  warnings          jsonb not null default '[]'::jsonb,
  created_by        uuid references users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists document_versions_document_version_key
  on document_versions (document_id, version_no);

-- ---------------------------------------------------------------------------
-- 2. document_pages: provenance of every page of a version
-- ---------------------------------------------------------------------------
create table if not exists document_pages (
  version_id uuid not null references document_versions(id) on delete cascade,
  page_no    int  not null,
  kind       text not null,
  method     text not null,
  model      text,
  char_count int  not null default 0,
  status     text not null,
  warnings   jsonb not null default '[]'::jsonb,
  primary key (version_id, page_no)
);

-- ---------------------------------------------------------------------------
-- 3. ingestion_jobs: queue read by the worker (workers/ingestion), no Redis
-- ---------------------------------------------------------------------------
create table if not exists ingestion_jobs (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references knowledge_documents(id) on delete cascade,
  version_id   uuid references document_versions(id) on delete cascade,
  stage        text not null,
  status       text not null default 'queued',
  attempts     int  not null default 0,
  max_attempts int  not null default 3,
  run_after    timestamptz not null default now(),
  locked_by    text,
  locked_until timestamptz,
  progress     jsonb not null default '{}'::jsonb,
  error_code   text,
  error        text,
  options      jsonb not null default '{}'::jsonb,
  created_by   uuid references users(id) on delete set null,
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz
);

create index if not exists ingestion_jobs_status_run_after_idx
  on ingestion_jobs (status, run_after);
create index if not exists ingestion_jobs_document_idx
  on ingestion_jobs (document_id, created_at desc);
-- At most one waiting or running job per document and stage.
create unique index if not exists ingestion_jobs_active_key
  on ingestion_jobs (document_id, stage) where status in ('queued', 'running');

-- ---------------------------------------------------------------------------
-- 4. Current state on knowledge_documents (copied from the current version for list filters)
-- ---------------------------------------------------------------------------
alter table knowledge_documents add column if not exists extraction_status text not null default 'uploaded';
alter table knowledge_documents add column if not exists review_status     text not null default 'not_reviewed';
alter table knowledge_documents add column if not exists index_status      text not null default 'not_indexed';
alter table knowledge_documents add column if not exists page_count        int;

do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = current_schema()
                    and table_name = 'knowledge_documents' and column_name = 'current_version_id') then
    alter table knowledge_documents add column current_version_id uuid
      references document_versions(id) on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Checks
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'document_versions_extraction_status_chk'
                    and conrelid = 'document_versions'::regclass) then
    alter table document_versions add constraint document_versions_extraction_status_chk
      check (extraction_status in ('uploaded', 'extracting', 'needs_vlm', 'extracted', 'extraction_failed'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_versions_review_status_chk'
                    and conrelid = 'document_versions'::regclass) then
    alter table document_versions add constraint document_versions_review_status_chk
      check (review_status in ('not_reviewed', 'needs_extraction_review', 'extraction_approved',
                               'needs_curation_review', 'curation_approved', 'rejected'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_versions_index_status_chk'
                    and conrelid = 'document_versions'::regclass) then
    alter table document_versions add constraint document_versions_index_status_chk
      check (index_status in ('not_indexed', 'indexing', 'indexed', 'index_failed'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_versions_version_no_chk'
                    and conrelid = 'document_versions'::regclass) then
    alter table document_versions add constraint document_versions_version_no_chk
      check (version_no > 0);
  end if;

  if not exists (select 1 from pg_constraint
                  where conname = 'document_pages_kind_chk'
                    and conrelid = 'document_pages'::regclass) then
    alter table document_pages add constraint document_pages_kind_chk
      check (kind in ('text', 'scan', 'empty', 'image', 'document'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_pages_method_chk'
                    and conrelid = 'document_pages'::regclass) then
    alter table document_pages add constraint document_pages_method_chk
      check (method in ('pymupdf', 'markitdown', 'gemini', 'none'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_pages_status_chk'
                    and conrelid = 'document_pages'::regclass) then
    alter table document_pages add constraint document_pages_status_chk
      check (status in ('extracted', 'needs_vlm', 'skipped', 'failed'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_pages_page_no_chk'
                    and conrelid = 'document_pages'::regclass) then
    alter table document_pages add constraint document_pages_page_no_chk check (page_no > 0);
  end if;

  if not exists (select 1 from pg_constraint
                  where conname = 'ingestion_jobs_stage_chk'
                    and conrelid = 'ingestion_jobs'::regclass) then
    alter table ingestion_jobs add constraint ingestion_jobs_stage_chk
      check (stage in ('extract', 'curate_suggest', 'index', 'reindex'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'ingestion_jobs_status_chk'
                    and conrelid = 'ingestion_jobs'::regclass) then
    alter table ingestion_jobs add constraint ingestion_jobs_status_chk
      check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'ingestion_jobs_attempts_chk'
                    and conrelid = 'ingestion_jobs'::regclass) then
    alter table ingestion_jobs add constraint ingestion_jobs_attempts_chk
      check (attempts >= 0 and max_attempts > 0);
  end if;

  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_extraction_status_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_extraction_status_chk
      check (extraction_status in ('uploaded', 'extracting', 'needs_vlm', 'extracted', 'extraction_failed'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_review_status_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_review_status_chk
      check (review_status in ('not_reviewed', 'needs_extraction_review', 'extraction_approved',
                               'needs_curation_review', 'curation_approved', 'rejected'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_index_status_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_index_status_chk
      check (index_status in ('not_indexed', 'indexing', 'indexed', 'index_failed'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 6. updated_at trigger (set_updated_at() comes from 0001)
-- ---------------------------------------------------------------------------
drop trigger if exists document_versions_set_updated_at on document_versions;
create trigger document_versions_set_updated_at before update on document_versions
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Supabase Data API exposure: same policy as the other tables.
-- ---------------------------------------------------------------------------
alter table document_versions enable row level security;
alter table document_pages enable row level security;
alter table ingestion_jobs enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table document_versions, document_pages, ingestion_jobs from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table document_versions, document_pages, ingestion_jobs from authenticated;
  end if;
end $$;
