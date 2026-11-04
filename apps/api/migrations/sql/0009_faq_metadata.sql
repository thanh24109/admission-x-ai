-- Alembic revision 0009_faq_metadata — where a FAQ comes from (docs/chat/01-chat-and-faq.md):
-- its id in the seed file, category, keywords and source URL.
-- Additive and idempotent like 0001-0008.

alter table faqs add column if not exists external_id text;
alter table faqs add column if not exists category text;
alter table faqs add column if not exists keywords jsonb not null default '[]'::jsonb;
alter table faqs add column if not exists source_url text;

-- Seeding a file again updates its FAQs instead of adding copies.
create unique index if not exists faqs_external_id_key on faqs (external_id)
  where external_id is not null;
