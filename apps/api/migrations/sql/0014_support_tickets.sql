-- Alembic revision 0014_support_tickets — support tickets sent by students to three units
-- (docs/tickets/PLAN.md §5). Executed statement by statement by
-- migrations/versions/0014_support_tickets.py.
--
-- Additive and idempotent like 0001-0013. Request types live in
-- app/services/tickets/catalog.yaml; a ticket keeps its type as text so catalogue edits never
-- break old rows. Avoid ":name" tokens outside "::" casts: Alembic wraps statements in text().

-- ---------------------------------------------------------------------------
-- 1. IT_SUPPORT role: Trung tâm CNTT staff, ticket queue only (app/core/roles.py SYSTEM_ROLES)
-- ---------------------------------------------------------------------------
insert into roles (code, name, description, is_system) values
  ('IT_SUPPORT', 'Trung tâm CNTT', 'Cán bộ Trung tâm Công nghệ thông tin: chỉ tiếp nhận và xử lý ticket hỗ trợ.', true)
on conflict (code) do update set is_system = true;

-- ---------------------------------------------------------------------------
-- 2. support_units: the receiving units (must match catalog.yaml units)
-- ---------------------------------------------------------------------------
create table if not exists support_units (
  code             text primary key,
  name             text not null,
  is_default_queue boolean not null default false,
  active           boolean not null default true,
  created_at       timestamptz not null default now()
);

insert into support_units (code, name, is_default_queue) values
  ('ctsv', 'Công tác sinh viên', false),
  ('hoc_vu', 'Học vụ', true),
  ('cntt', 'Trung tâm Công nghệ thông tin', false)
on conflict (code) do nothing;

-- Members besides the unit's default roles (catalog.yaml units[].roles).
create table if not exists support_unit_members (
  unit_code  text not null references support_units(code) on delete cascade,
  user_id    uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (unit_code, user_id)
);

-- ---------------------------------------------------------------------------
-- 3. support_tickets
-- ---------------------------------------------------------------------------
create sequence if not exists support_ticket_code_seq;

create table if not exists support_tickets (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null default ('TK-' || lpad(nextval('support_ticket_code_seq')::text, 6, '0')),
  student_id           uuid not null references users(id) on delete cascade,
  request_type         text not null,
  unit_code            text not null references support_units(code),
  kind                 text not null,
  priority             text not null default 'normal',
  confidential         boolean not null default false,
  subject              text not null,
  body                 text not null,
  fields               jsonb not null default '{}'::jsonb,
  origin               text not null default 'form',
  bot_draft_edited     boolean,
  suggested_unit_code  text,
  conversation_id      uuid references chat_conversations(id) on delete set null,
  source_message_id    uuid references chat_messages(id) on delete set null,
  context              jsonb not null default '{}'::jsonb,
  status               text not null default 'open',
  assigned_staff_id    uuid references users(id) on delete set null,
  sla_due_at           timestamptz not null,
  waiting_since        timestamptz,
  first_response_at    timestamptz,
  resolved_at          timestamptz,
  closed_at            timestamptz,
  student_last_seen_at timestamptz,
  satisfaction         int,
  idempotency_key      text not null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create unique index if not exists support_tickets_code_key on support_tickets (code);
create unique index if not exists support_tickets_idempotency_key
  on support_tickets (student_id, idempotency_key);
create index if not exists support_tickets_student_recent_idx
  on support_tickets (student_id, created_at desc);
create index if not exists support_tickets_queue_idx
  on support_tickets (unit_code, status, sla_due_at);
create index if not exists support_tickets_assigned_idx on support_tickets (assigned_staff_id);

-- ---------------------------------------------------------------------------
-- 4. Messages, audit events, attachments
-- ---------------------------------------------------------------------------
create table if not exists support_ticket_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references support_tickets(id) on delete cascade,
  author_id   uuid references users(id) on delete set null,
  author_role text not null,
  body        text not null,
  is_internal boolean not null default false,
  ai_draft    boolean not null default false,
  citations   jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists support_ticket_messages_ticket_idx
  on support_ticket_messages (ticket_id, created_at);

create table if not exists support_ticket_events (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references support_tickets(id) on delete cascade,
  actor_id   uuid references users(id) on delete set null,
  event      text not null,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists support_ticket_events_ticket_idx
  on support_ticket_events (ticket_id, created_at);

create table if not exists support_ticket_attachments (
  id           uuid primary key default gen_random_uuid(),
  ticket_id    uuid not null references support_tickets(id) on delete cascade,
  message_id   uuid references support_ticket_messages(id) on delete set null,
  uploaded_by  uuid references users(id) on delete set null,
  file_name    text not null,
  content_type text not null,
  size_bytes   int  not null,
  storage_key  text not null,
  created_at   timestamptz not null default now()
);

create index if not exists support_ticket_attachments_ticket_idx
  on support_ticket_attachments (ticket_id);

-- ---------------------------------------------------------------------------
-- 5. CHECK constraints
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'support_tickets_status_chk'
                    and conrelid = 'support_tickets'::regclass) then
    alter table support_tickets add constraint support_tickets_status_chk
      check (status in ('open', 'in_progress', 'waiting_student', 'answered', 'closed', 'cancelled'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'support_tickets_kind_chk'
                    and conrelid = 'support_tickets'::regclass) then
    alter table support_tickets add constraint support_tickets_kind_chk
      check (kind in ('inquiry', 'request', 'incident', 'confidential'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'support_tickets_priority_chk'
                    and conrelid = 'support_tickets'::regclass) then
    alter table support_tickets add constraint support_tickets_priority_chk
      check (priority in ('low', 'normal', 'high'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'support_tickets_origin_chk'
                    and conrelid = 'support_tickets'::regclass) then
    alter table support_tickets add constraint support_tickets_origin_chk
      check (origin in ('form', 'chatbot'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'support_tickets_satisfaction_chk'
                    and conrelid = 'support_tickets'::regclass) then
    alter table support_tickets add constraint support_tickets_satisfaction_chk
      check (satisfaction is null or satisfaction between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'support_ticket_messages_author_role_chk'
                    and conrelid = 'support_ticket_messages'::regclass) then
    alter table support_ticket_messages add constraint support_ticket_messages_author_role_chk
      check (author_role in ('student', 'staff', 'system'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'support_ticket_events_event_chk'
                    and conrelid = 'support_ticket_events'::regclass) then
    alter table support_ticket_events add constraint support_ticket_events_event_chk
      check (event in ('created', 'assigned', 'forwarded', 'status_changed', 'replied',
                       'info_requested', 'student_replied', 'note_added', 'attachment_added',
                       'faq_proposed', 'faq_published', 'doc_gap_flagged'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 6. updated_at trigger (set_updated_at() comes from 0001)
-- ---------------------------------------------------------------------------
drop trigger if exists support_tickets_set_updated_at on support_tickets;
create trigger support_tickets_set_updated_at before update on support_tickets
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Supabase Data API exposure: same policy as the other tables.
-- ---------------------------------------------------------------------------
alter table support_units enable row level security;
alter table support_unit_members enable row level security;
alter table support_tickets enable row level security;
alter table support_ticket_messages enable row level security;
alter table support_ticket_events enable row level security;
alter table support_ticket_attachments enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table support_units, support_unit_members, support_tickets,
      support_ticket_messages, support_ticket_events, support_ticket_attachments from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table support_units, support_unit_members, support_tickets,
      support_ticket_messages, support_ticket_events, support_ticket_attachments from authenticated;
  end if;
end $$;
