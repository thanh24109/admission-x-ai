-- Alembic revision 0017_document_metadata — metadata of the EPU document corpus (docs/rag-epu/PLAN.md R1).
-- Executed statement by statement by migrations/versions/0017_document_metadata.py.
--
-- Additive and idempotent. The documents of the EPU corpus (E:\crawldataepu, imported by
-- scripts/import_epu_corpus.py) carry their legal metadata: issuing number, dates, validity,
-- the document that replaced them, the cohorts a regulation applies to and the links to the
-- school's page and original file. Chunks keep their own label (Điều / mục) and page range.
-- origin = 'epu_corpus' marks imported documents: their content is read only on the web and
-- only changes when the corpus is imported again (decision Q6 of the plan).
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

-- ---------------------------------------------------------------------------
-- 1. knowledge_documents
-- ---------------------------------------------------------------------------
alter table knowledge_documents add column if not exists origin            text not null default 'upload';
alter table knowledge_documents add column if not exists doc_code          text;
alter table knowledge_documents add column if not exists doc_type          text;
alter table knowledge_documents add column if not exists issuing_number    text;
alter table knowledge_documents add column if not exists issued_on         date;
alter table knowledge_documents add column if not exists posted_on         date;
alter table knowledge_documents add column if not exists validity          text not null default 'in_force';
alter table knowledge_documents add column if not exists superseded_by     text;
alter table knowledge_documents add column if not exists validity_note     text;
alter table knowledge_documents add column if not exists source_url        text;
alter table knowledge_documents add column if not exists original_file_url text;
alter table knowledge_documents add column if not exists structure_kind    text;
alter table knowledge_documents add column if not exists cohort_from       integer;
alter table knowledge_documents add column if not exists cohort_to         integer;
alter table knowledge_documents add column if not exists content_sha256    text;

create unique index if not exists knowledge_documents_doc_code_key
  on knowledge_documents (doc_code) where doc_code is not null;
create index if not exists knowledge_documents_validity_idx on knowledge_documents (validity);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_origin_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_origin_chk
      check (origin in ('upload', 'epu_corpus'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_doc_type_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_doc_type_chk
      check (doc_type is null or doc_type in ('regulation', 'guide', 'form'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_validity_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_validity_chk
      check (validity in ('in_force', 'transitional', 'to_verify', 'superseded'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_structure_kind_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_structure_kind_chk
      check (structure_kind is null
             or structure_kind in ('by_article', 'by_heading', 'by_step', 'form'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_cohort_range_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_cohort_range_chk
      check (cohort_from is null or cohort_to is null or cohort_from <= cohort_to);
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_epu_code_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_epu_code_chk
      check (origin <> 'epu_corpus' or doc_code is not null);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. document_chunks
-- ---------------------------------------------------------------------------
alter table document_chunks add column if not exists chunk_key     text;
alter table document_chunks add column if not exists section_label text not null default '';
alter table document_chunks add column if not exists page_from     integer;
alter table document_chunks add column if not exists page_to       integer;

create index if not exists document_chunks_chunk_key_idx
  on document_chunks (chunk_key) where chunk_key is not null;
