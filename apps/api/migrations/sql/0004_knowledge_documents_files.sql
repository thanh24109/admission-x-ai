-- Alembic revision 0004_knowledge_documents_files — uploaded files and indexing state on
-- knowledge_documents (docs/knowledge-sources/01-audit.md §3.1).
-- Executed statement by statement by migrations/versions/0004_knowledge_documents_files.py.
--
-- Additive and idempotent like 0001-0003. File columns are nullable: rows created before this
-- revision have no file; the upload API always fills them. The file itself lives in the
-- private Supabase Storage bucket under storage_key.
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
alter table knowledge_documents add column if not exists description       text not null default '';
alter table knowledge_documents add column if not exists keywords          text[] not null default '{}';
alter table knowledge_documents add column if not exists original_filename text;
alter table knowledge_documents add column if not exists file_type         text;
alter table knowledge_documents add column if not exists mime_type         text;
alter table knowledge_documents add column if not exists size_bytes        bigint;
alter table knowledge_documents add column if not exists sha256            text;
alter table knowledge_documents add column if not exists storage_key       text;
alter table knowledge_documents add column if not exists processing_status text not null default 'pending';
alter table knowledge_documents add column if not exists processing_error  text;
alter table knowledge_documents add column if not exists search_text       text not null default '';
alter table knowledge_documents add column if not exists title_key         text not null default '';

do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = current_schema()
                    and table_name = 'knowledge_documents' and column_name = 'uploaded_by') then
    alter table knowledge_documents add column uploaded_by uuid references users(id) on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------
create unique index if not exists knowledge_documents_storage_key_key
  on knowledge_documents (storage_key);
create index if not exists knowledge_documents_created_at_idx
  on knowledge_documents (created_at desc);
create index if not exists knowledge_documents_processing_status_idx
  on knowledge_documents (processing_status);
create index if not exists knowledge_documents_sha256_idx on knowledge_documents (sha256);

-- ---------------------------------------------------------------------------
-- 3. Checks
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_processing_status_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_processing_status_chk
      check (processing_status in ('pending', 'processing', 'indexed', 'failed'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_file_type_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_file_type_chk
      check (file_type is null or file_type in ('pdf', 'doc', 'docx', 'pptx', 'xlsx', 'jpg', 'png'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_size_positive_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_size_positive_chk
      check (size_bytes is null or size_bytes > 0);
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_title_not_blank_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_title_not_blank_chk
      check (btrim(title) <> '') not valid;
  end if;
end $$;
