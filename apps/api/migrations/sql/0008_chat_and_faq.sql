-- Alembic revision 0008_chat_and_faq — saved conversations and the FAQ answered before RAG
-- (docs/chat/01-chat-and-faq.md). Executed statement by statement by
-- migrations/versions/0008_chat_and_faq.py.
--
-- Additive and idempotent like 0001-0007. The FAQ vector uses `extensions.vector` from 0007.
-- Avoid ":name" tokens outside "::" casts: Alembic wraps statements in text().

-- ---------------------------------------------------------------------------
-- 1. chat_conversations: one per conversation of a signed-in user
-- ---------------------------------------------------------------------------
create table if not exists chat_conversations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users(id) on delete cascade,
  title           text not null,
  message_count   int  not null default 0,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index if not exists chat_conversations_user_recent_idx
  on chat_conversations (user_id, last_message_at desc, id desc);

-- ---------------------------------------------------------------------------
-- 2. faqs: questions and approved answers, matched before RAG
-- ---------------------------------------------------------------------------
create table if not exists faqs (
  id                 uuid primary key default gen_random_uuid(),
  question           text not null,
  question_key       text not null,
  answer             text not null,
  is_published       boolean not null default true,
  use_count          int  not null default 0,
  embedding          extensions.vector(1536),
  embedding_provider text,
  embedding_model    text,
  created_by         uuid references users(id) on delete set null,
  updated_by         uuid references users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create unique index if not exists faqs_question_key_key on faqs (question_key);

-- ---------------------------------------------------------------------------
-- 3. chat_messages: the turns of a conversation
-- ---------------------------------------------------------------------------
create table if not exists chat_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references chat_conversations(id) on delete cascade,
  role            text not null,
  content         text not null,
  citations       jsonb not null default '[]'::jsonb,
  source          text,
  handover        boolean not null default false,
  faq_id          uuid references faqs(id) on delete set null,
  feedback        text,
  created_at      timestamptz not null default now()
);

create index if not exists chat_messages_conversation_idx
  on chat_messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- 4. CHECK constraints
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'chat_messages_role_chk'
                    and conrelid = 'chat_messages'::regclass) then
    alter table chat_messages add constraint chat_messages_role_chk
      check (role in ('user', 'assistant'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'chat_messages_source_chk'
                    and conrelid = 'chat_messages'::regclass) then
    alter table chat_messages add constraint chat_messages_source_chk
      check (source is null or source in ('faq', 'rag', 'handover', 'unavailable'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'chat_messages_feedback_chk'
                    and conrelid = 'chat_messages'::regclass) then
    alter table chat_messages add constraint chat_messages_feedback_chk
      check (feedback is null or feedback in ('like', 'dislike'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. updated_at trigger (set_updated_at() comes from 0001)
-- ---------------------------------------------------------------------------
drop trigger if exists faqs_set_updated_at on faqs;
create trigger faqs_set_updated_at before update on faqs
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Supabase Data API exposure: same policy as the other tables.
-- ---------------------------------------------------------------------------
alter table chat_conversations enable row level security;
alter table chat_messages enable row level security;
alter table faqs enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table chat_conversations, chat_messages, faqs from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table chat_conversations, chat_messages, faqs from authenticated;
  end if;
end $$;
