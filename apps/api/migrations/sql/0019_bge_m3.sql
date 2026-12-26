-- Alembic revision 0019_bge_m3 — embeddings move from OpenAI (1536) to BGE-M3 (1024).
-- Executed statement by statement by migrations/versions/0019_bge_m3.py.
--
-- The vectors of one model cannot be converted into another's, so the type change clears them:
-- chunks are embedded again by importing the EPU corpus (its precomputed BGE-M3 vectors) or by
-- re-indexing, FAQs by npm run embed:faqs -- --apply. Each column is changed only while it
-- still has 1536 dimensions, so running this again clears nothing.
-- Chunk embeddings become nullable: chunks of superseded documents are kept without a vector
-- (they are never searched).
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

drop index if exists document_chunks_embedding_idx;

alter table document_chunks alter column embedding drop not null;

do $$
begin
  if exists (select 1 from pg_attribute
              where attrelid = 'document_chunks'::regclass and attname = 'embedding'
                and format_type(atttypid, atttypmod) like '%vector(1536)') then
    alter table document_chunks alter column embedding type extensions.vector(1024) using null;
  end if;
  if exists (select 1 from pg_attribute
              where attrelid = 'faqs'::regclass and attname = 'embedding'
                and format_type(atttypid, atttypmod) like '%vector(1536)') then
    alter table faqs alter column embedding type extensions.vector(1024) using null;
    update faqs set embedding_provider = null, embedding_model = null;
  end if;
end $$;

create index if not exists document_chunks_embedding_idx
  on document_chunks using hnsw (embedding extensions.vector_cosine_ops);
