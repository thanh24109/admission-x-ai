-- Alembic revision 0018_keyword_index — BM25 keyword index of the chunks (docs/rag-epu/PLAN.md R2).
-- Executed statement by statement by migrations/versions/0018_keyword_index.py.
--
-- Additive and idempotent. An inverted index kept in the database (decision Q4): for every
-- chunk, the count of each term (word or pair of neighbouring words, app/services/rag/
-- keywords.py) in two copies, with accents (plain = false) and without (plain = true).
-- term_count on document_chunks is the chunk length BM25 normalizes by. The rows are written
-- with the chunks (index stage, EPU importer) and go with them (ON DELETE CASCADE).
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

create table if not exists chunk_terms (
  chunk_id uuid    not null references document_chunks(id) on delete cascade,
  plain    boolean not null,
  term     text    not null,
  tf       integer not null,
  primary key (chunk_id, plain, term)
);

create index if not exists chunk_terms_term_idx on chunk_terms (plain, term);

alter table document_chunks add column if not exists term_count integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'chunk_terms_tf_positive_chk'
                    and conrelid = 'chunk_terms'::regclass) then
    alter table chunk_terms add constraint chunk_terms_tf_positive_chk check (tf > 0);
  end if;
end $$;

-- Supabase Data API exposure: same policy as the other tables.
alter table chunk_terms enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table chunk_terms from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table chunk_terms from authenticated;
  end if;
end $$;
