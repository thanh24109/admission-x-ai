-- ===========================================================================
-- Alembic revision 0012_intent_trace
-- Records the intent frame of each question turn (docs/intent/DESIGN.md §8).
-- ===========================================================================

alter table chat_turn_traces add column if not exists intent text;
alter table chat_turn_traces add column if not exists intent_kind text;
alter table chat_turn_traces add column if not exists slots jsonb;

create index if not exists chat_turn_traces_intent_idx on chat_turn_traces (intent);
