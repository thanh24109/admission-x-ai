-- Alembic revision 0007_review_and_index — the ADMIN reviews (HITL 1 and HITL 2) and the
-- vector index of the document pipeline (architecture doc §5, §6, §8; docs/ingestion/04-*.md).
-- Executed statement by statement by migrations/versions/0007_review_and_index.py.
--
-- Additive and idempotent like 0001-0006. pgvector lives in the `extensions` schema (Supabase
-- convention), so the type is always written `extensions.vector`; queries do not depend on the
-- search_path. Avoid ":name" tokens outside "::" casts: Alembic wraps statements in text().

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. document_review_events: audit of every review action (save, approve, reject)
-- ---------------------------------------------------------------------------
create table if not exists document_review_events (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references document_versions(id) on delete cascade,
  stage        text not null,
  action       text not null,
  note         text,
  chars_before int,
  chars_after  int,
  actor_id     uuid references users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists document_review_events_version_idx
  on document_review_events (version_id, created_at);

-- ---------------------------------------------------------------------------
-- 2. document_sections: the reviewed Markdown cut by headings (HITL 2 keeps or excludes them)
-- ---------------------------------------------------------------------------
create table if not exists document_sections (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references document_versions(id) on delete cascade,
  section_no   int  not null,
  heading      text not null default '',
  level        int  not null default 0,
  parents      jsonb not null default '[]'::jsonb,
  content      text not null,
  source_pages jsonb not null default '[]'::jsonb,
  char_count   int  not null default 0,
  decision     text not null default 'keep',
  decided_by   uuid references users(id) on delete set null,
  decided_at   timestamptz
);

create unique index if not exists document_sections_version_section_key
  on document_sections (version_id, section_no);

-- ---------------------------------------------------------------------------
-- 3. document_chunks: text of the curated sections with its embedding (RAG retrieval)
-- ---------------------------------------------------------------------------
create table if not exists document_chunks (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references knowledge_documents(id) on delete cascade,
  version_id   uuid not null references document_versions(id) on delete cascade,
  section_id   uuid references document_sections(id) on delete set null,
  chunk_no     int  not null,
  heading_path text not null default '',
  content      text not null,
  source_pages jsonb not null default '[]'::jsonb,
  char_count   int  not null default 0,
  embedding    extensions.vector(1536) not null,
  provider     text not null,
  model        text not null,
  dimensions   int  not null,
  created_at   timestamptz not null default now()
);

create index if not exists document_chunks_document_idx on document_chunks (document_id);
create index if not exists document_chunks_embedding_idx
  on document_chunks using hnsw (embedding extensions.vector_cosine_ops);

-- ---------------------------------------------------------------------------
-- 4. CHECK constraints
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'document_review_events_stage_chk'
                    and conrelid = 'document_review_events'::regclass) then
    alter table document_review_events add constraint document_review_events_stage_chk
      check (stage in ('extraction', 'curation'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_review_events_action_chk'
                    and conrelid = 'document_review_events'::regclass) then
    alter table document_review_events add constraint document_review_events_action_chk
      check (action in ('save', 'approve', 'reject'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_sections_decision_chk'
                    and conrelid = 'document_sections'::regclass) then
    alter table document_sections add constraint document_sections_decision_chk
      check (decision in ('keep', 'exclude'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Supabase Data API exposure: same policy as the other tables.
-- ---------------------------------------------------------------------------
alter table document_review_events enable row level security;
alter table document_sections enable row level security;
alter table document_chunks enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table document_review_events, document_sections, document_chunks from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table document_review_events, document_sections, document_chunks
      from authenticated;
  end if;
end $$;
