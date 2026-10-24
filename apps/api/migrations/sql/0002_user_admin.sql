-- Alembic revision 0002_user_admin — admin user management (docs/admin-users/01-audit.md §3.1).
-- Executed statement by statement by migrations/versions/0002_user_admin.py.
--
-- Additive and idempotent, same conventions as 0001: columns are added nullable / with
-- defaults, CHECK constraints on legacy columns are NOT VALID, every object is guarded.
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

-- ---------------------------------------------------------------------------
-- 1. users: profile fields shown in /admin/users, temporary-password flag, creator.
-- ---------------------------------------------------------------------------
alter table users add column if not exists date_of_birth        date;
alter table users add column if not exists gender               text;
alter table users add column if not exists must_change_password boolean not null default false;

do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = current_schema()
                    and table_name = 'users' and column_name = 'created_by') then
    alter table users add column created_by uuid references users(id) on delete set null;
  end if;
end $$;

create index if not exists users_created_at_idx on users (created_at);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'users_gender_chk' and conrelid = 'users'::regclass) then
    alter table users add constraint users_gender_chk
      check (gender is null or gender in ('male', 'female', 'other')) not valid;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. user_activity_logs — one row per account event (admin actions and logins).
--    user_id is the account the event is about; actor_id who did it (null = system).
-- ---------------------------------------------------------------------------
create table if not exists user_activity_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  actor_id    uuid references users(id) on delete set null,
  action      text not null,
  details     jsonb not null default '{}'::jsonb,
  ip_address  inet,
  created_at  timestamptz not null default now()
);

create index if not exists user_activity_logs_user_created_idx
  on user_activity_logs (user_id, created_at desc);
create index if not exists user_activity_logs_actor_id_idx on user_activity_logs (actor_id);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'user_activity_logs_action_chk'
                    and conrelid = 'user_activity_logs'::regclass) then
    alter table user_activity_logs add constraint user_activity_logs_action_chk
      check (action in (
        'user_created', 'user_updated', 'role_changed', 'user_locked', 'user_unlocked',
        'user_deleted', 'password_reset', 'password_changed', 'login'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Supabase Data API exposure: same policy as the auth tables.
-- ---------------------------------------------------------------------------
alter table user_activity_logs enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table user_activity_logs from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table user_activity_logs from authenticated;
  end if;
end $$;
