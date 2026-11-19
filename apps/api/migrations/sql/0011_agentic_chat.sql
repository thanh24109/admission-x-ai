-- ===========================================================================
-- Alembic revision 0011_agentic_chat
-- Expands chat_messages_source_chk to allow 'agent', 'out_of_scope', 'clarify'
-- and adds chat_turn_traces table for execution logs and metrics.
-- ===========================================================================

-- 1. Replace chat_messages_source_chk constraint
alter table chat_messages drop constraint if exists chat_messages_source_chk;
alter table chat_messages add constraint chat_messages_source_chk
    check (source is null or source in ('faq', 'rag', 'handover', 'unavailable', 'agent', 'out_of_scope', 'clarify'));

-- 2. Create chat_turn_traces table
create table if not exists chat_turn_traces (
    id uuid primary key default gen_random_uuid(),
    conversation_id uuid references chat_conversations(id) on delete cascade,
    user_id uuid references users(id) on delete set null,
    message_id uuid references chat_messages(id) on delete cascade,
    question text not null,
    route_decision text not null,
    route_confidence double precision not null default 1.0,
    route_reason text not null default '',
    model text,
    latency_ms integer not null default 0,
    prompt_tokens integer not null default 0,
    completion_tokens integer not null default 0,
    total_tokens integer not null default 0,
    tool_calls jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now()
);

-- 3. Indexes
create index if not exists chat_turn_traces_conversation_idx on chat_turn_traces (conversation_id);
create index if not exists chat_turn_traces_created_at_idx on chat_turn_traces (created_at desc);

-- 4. Enable Row Level Security
alter table chat_turn_traces enable row level security;
