-- Alembic revision 0001_auth — upgrade SQL for roles, users, auth_sessions
-- (docs/auth/02-database.md). Executed statement by statement by
-- migrations/versions/0001_auth_users_roles_sessions.py inside Alembic's transaction.
--
-- Idempotent: safe to run more than once. If `roles` or `users` already exist (legacy data),
-- missing columns are added without touching existing rows, and new CHECK constraints are
-- created NOT VALID so legacy rows are not rejected.
-- Tables use unqualified names, so they are created in current_schema() (normally public).
-- Statements end with ";" at end of line; $$ blocks may span lines (see app/db/sql_script.py).
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

-- ---------------------------------------------------------------------------
-- 0. Guard: legacy primary keys must be uuid, otherwise stop instead of guessing.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  tbl text;
begin
  foreach tbl in array array['roles', 'users'] loop
    select data_type into t
      from information_schema.columns
     where table_schema = current_schema() and table_name = tbl and column_name = 'id';
    if t is not null and t <> 'uuid' then
      raise exception '%.id has type %, expected uuid. Migrate legacy data manually first.', tbl, t;
    end if;
  end loop;
end $$;

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 1. roles
-- ---------------------------------------------------------------------------
create table if not exists roles (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,
  name        text not null,
  description text,
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table roles add column if not exists code        text;
alter table roles add column if not exists name        text;
alter table roles add column if not exists description text;
alter table roles add column if not exists is_system   boolean not null default false;
alter table roles add column if not exists created_at  timestamptz not null default now();
alter table roles add column if not exists updated_at  timestamptz not null default now();

create unique index if not exists roles_code_key on roles (code);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'roles_code_format_chk' and conrelid = 'roles'::regclass) then
    alter table roles add constraint roles_code_format_chk
      check (code ~ '^[A-Z][A-Z0-9_]*$') not valid;
  end if;
end $$;

drop trigger if exists roles_set_updated_at on roles;
create trigger roles_set_updated_at before update on roles
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. users
-- ---------------------------------------------------------------------------
create table if not exists users (
  id                  uuid primary key default gen_random_uuid(),
  email               text not null,
  password_hash       text,
  full_name           text not null default '',
  role_id             uuid not null references roles(id) on delete restrict,
  code                text,
  phone               text,
  department          text,
  class_name          text,
  academic_year       text,
  status              text not null default 'active',
  email_verified_at   timestamptz,
  failed_login_count  integer not null default 0,
  locked_until        timestamptz,
  token_version       integer not null default 0,
  password_changed_at timestamptz,
  last_login_at       timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  deleted_at          timestamptz
);

-- Legacy tables: columns are added nullable / with defaults so existing rows stay valid.
alter table users add column if not exists email               text;
alter table users add column if not exists password_hash       text;
alter table users add column if not exists full_name           text not null default '';
alter table users add column if not exists code                text;
alter table users add column if not exists phone               text;
alter table users add column if not exists department          text;
alter table users add column if not exists class_name          text;
alter table users add column if not exists academic_year       text;
alter table users add column if not exists status              text not null default 'active';
alter table users add column if not exists email_verified_at   timestamptz;
alter table users add column if not exists failed_login_count  integer not null default 0;
alter table users add column if not exists locked_until        timestamptz;
alter table users add column if not exists token_version       integer not null default 0;
alter table users add column if not exists password_changed_at timestamptz;
alter table users add column if not exists last_login_at       timestamptz;
alter table users add column if not exists created_at          timestamptz not null default now();
alter table users add column if not exists updated_at          timestamptz not null default now();
alter table users add column if not exists deleted_at          timestamptz;

-- role_id is added in a guarded block: ADD COLUMN IF NOT EXISTS ... REFERENCES may still
-- attach a duplicate FK on some PostgreSQL versions when the column already exists.
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = current_schema()
                    and table_name = 'users' and column_name = 'role_id') then
    alter table users add column role_id uuid references roles(id) on delete restrict;
  end if;
end $$;

-- Case-insensitive unique email (also the ON CONFLICT target used by the dev seed script).
create unique index if not exists users_email_lower_key on users (lower(email));
create unique index if not exists users_code_key on users (code) where code is not null;
create index if not exists users_role_id_idx on users (role_id);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'users_status_chk' and conrelid = 'users'::regclass) then
    alter table users add constraint users_status_chk
      check (status in ('active', 'suspended', 'locked')) not valid;
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'users_failed_login_count_chk' and conrelid = 'users'::regclass) then
    alter table users add constraint users_failed_login_count_chk
      check (failed_login_count >= 0) not valid;
  end if;
end $$;

drop trigger if exists users_set_updated_at on users;
create trigger users_set_updated_at before update on users
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. auth_sessions — one row per issued refresh token.
--    Rotation: the old row gets revoked_reason = 'rotated' and replaced_by_id = new row;
--    all rows of one login share family_id and the original expires_at (absolute 7-day cap).
-- ---------------------------------------------------------------------------
create table if not exists auth_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references users(id) on delete cascade,
  family_id          uuid not null,
  refresh_token_hash text not null,
  created_at         timestamptz not null default now(),
  last_used_at       timestamptz,
  expires_at         timestamptz not null,
  revoked_at         timestamptz,
  revoked_reason     text,
  replaced_by_id     uuid references auth_sessions(id) on delete set null,
  is_persistent      boolean not null default true,  -- "remember me": cookie with Max-Age
  user_agent         text,
  ip_address         inet
);

create unique index if not exists auth_sessions_refresh_token_hash_key
  on auth_sessions (refresh_token_hash);
create index if not exists auth_sessions_user_active_idx
  on auth_sessions (user_id) where revoked_at is null;
create index if not exists auth_sessions_family_id_idx on auth_sessions (family_id);
create index if not exists auth_sessions_expires_at_idx on auth_sessions (expires_at);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'auth_sessions_token_hash_chk'
                    and conrelid = 'auth_sessions'::regclass) then
    alter table auth_sessions add constraint auth_sessions_token_hash_chk
      check (refresh_token_hash ~ '^[0-9a-f]{64}$');
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'auth_sessions_expiry_chk'
                    and conrelid = 'auth_sessions'::regclass) then
    alter table auth_sessions add constraint auth_sessions_expiry_chk
      check (expires_at > created_at);
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'auth_sessions_revoked_chk'
                    and conrelid = 'auth_sessions'::regclass) then
    alter table auth_sessions add constraint auth_sessions_revoked_chk
      check (
        (revoked_at is null and revoked_reason is null)
        -- "is not null" is required: NULL IN (...) yields NULL, and a NULL CHECK passes.
        or (revoked_at is not null and revoked_reason is not null and revoked_reason in (
          'logout', 'logout_all', 'rotated', 'reuse_detected',
          'password_changed', 'account_locked', 'admin'))
      );
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'auth_sessions_not_self_replaced_chk'
                    and conrelid = 'auth_sessions'::regclass) then
    alter table auth_sessions add constraint auth_sessions_not_self_replaced_chk
      check (replaced_by_id is null or replaced_by_id <> id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Supabase Data API exposure (docs/auth/01-auth-audit.md §8.6):
--    RLS on with no policies, and no grants for anon/authenticated. The backend connects
--    as the table owner via DATABASE_URL and is not affected.
-- ---------------------------------------------------------------------------
alter table roles         enable row level security;
alter table users         enable row level security;
alter table auth_sessions enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table roles, users, auth_sessions from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table roles, users, auth_sessions from authenticated;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Seed system roles (idempotent; keeps admin-edited names/descriptions).
--    Must match app/core/roles.py SYSTEM_ROLES (enforced by tests).
-- ---------------------------------------------------------------------------
insert into roles (code, name, description, is_system) values
  ('STUDENT',        'Sinh viên',     'Tra cứu tài liệu và hỏi đáp học vụ.',                          true),
  ('ACADEMIC_STAFF', 'Cán bộ học vụ', 'Tiếp nhận bàn giao, kiểm duyệt tài liệu và hỗ trợ sinh viên.', true),
  ('ADMIN',          'Quản trị viên', 'Quản trị hệ thống, người dùng, vai trò và cấu hình.',          true)
on conflict (code) do update set is_system = true;
