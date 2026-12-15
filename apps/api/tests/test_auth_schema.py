"""Static checks for Alembic revision 0001_auth and its parity with the ORM models (no DB)."""

import re
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

from app.core.roles import SYSTEM_ROLES
from app.db.models import AuthSession, Role, SessionRevokeReason, User, hash_refresh_token

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "migrations"
    / "sql"
    / "0001_auth_users_roles_sessions.sql"
)
SQL = MIGRATION.read_text(encoding="utf-8")
# Drop "--" comments so prose in comments does not affect the checks.
SQL_NO_COMMENTS = re.sub(r"--[^\n]*", "", SQL)

_NON_COLUMN_KEYWORDS = {"primary", "constraint", "unique", "check", "foreign"}


def _create_table_columns(table: str) -> set[str]:
    match = re.search(
        rf"create table if not exists {table} \((.*?)\n\);",
        SQL_NO_COMMENTS,
        re.DOTALL | re.IGNORECASE,
    )
    assert match, f"create table for {table} not found"
    columns = set()
    for line in match.group(1).splitlines():
        token = line.strip().split(" ", 1)[0].lower()
        if token and token not in _NON_COLUMN_KEYWORDS:
            columns.add(token)
    return columns


def _added_columns(table: str) -> set[str]:
    added = set(
        re.findall(
            rf"alter table {table} add column if not exists (\w+)", SQL_NO_COMMENTS, re.IGNORECASE
        )
    )
    added |= set(
        re.findall(rf"alter table {table} add column (\w+)", SQL_NO_COMMENTS, re.IGNORECASE)
    )
    return added - {"if"}


# users columns added later by 0002_user_admin (checked in test_user_admin_schema.py).
USERS_COLUMNS_FROM_0002 = {"date_of_birth", "gender", "must_change_password", "created_by"}
USERS_COLUMNS_FROM_0015 = {"education_level", "training_type", "personal_email"}


@pytest.mark.parametrize("model", [Role, User, AuthSession])
def test_model_columns_match_migration(model) -> None:
    columns = set(model.__table__.columns.keys())
    if model is User:
        columns -= USERS_COLUMNS_FROM_0002 | USERS_COLUMNS_FROM_0015
    assert columns == _create_table_columns(model.__tablename__)


@pytest.mark.parametrize("table", ["roles", "users"])
def test_legacy_tables_get_every_non_pk_column_added(table: str) -> None:
    """Pre-existing (legacy) roles/users tables must end up with the full column set."""
    assert _added_columns(table) == _create_table_columns(table) - {"id"}


def test_migration_is_idempotent_by_construction() -> None:
    sql = SQL_NO_COMMENTS.lower()
    for stmt in re.findall(r"create table [^\n]*", sql):
        assert "if not exists" in stmt, stmt
    for stmt in re.findall(r"create (?:unique )?index [^\n]*", sql):
        assert "if not exists" in stmt, stmt
    for trigger in re.findall(r"create trigger (\w+)", sql):
        assert f"drop trigger if exists {trigger}" in sql, trigger
    for constraint in re.findall(r"add constraint (\w+)", sql):
        assert f"conname = '{constraint}'" in sql, f"{constraint} is not guarded"
    assert "create or replace function set_updated_at" in sql


def test_migration_has_no_destructive_statements() -> None:
    sql = SQL_NO_COMMENTS.lower()
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, sql), pattern


def test_legacy_check_constraints_do_not_reject_existing_rows() -> None:
    sql = SQL_NO_COMMENTS.lower()
    for name in ("roles_code_format_chk", "users_status_chk", "users_failed_login_count_chk"):
        block = re.search(rf"add constraint {name}(.*?);", sql, re.DOTALL)
        assert block and "not valid" in block.group(1), name


def test_rls_enabled_and_data_api_grants_revoked() -> None:
    sql = SQL_NO_COMMENTS.lower()
    for table in ("roles", "users", "auth_sessions"):
        assert re.search(rf"alter table {table}\s+enable row level security", sql), table
    assert "revoke all on table roles, users, auth_sessions from anon" in sql
    assert "revoke all on table roles, users, auth_sessions from authenticated" in sql


_ROLE_ROW = r"\('([A-Z_]+)',\s*'([^']*)',\s*'([^']*)',\s*true\)"
STUDENT_AFFAIRS_SQL = re.sub(
    r"--[^\n]*", "", (MIGRATION.parent / "0013_student_affairs_role.sql").read_text("utf-8")
)
IT_SUPPORT_SQL = re.sub(
    r"--[^\n]*", "", (MIGRATION.parent / "0014_support_tickets.sql").read_text("utf-8")
)


def test_migrations_seed_exactly_the_system_roles() -> None:
    sources = (SQL_NO_COMMENTS, STUDENT_AFFAIRS_SQL, IT_SUPPORT_SQL)
    seeded = [row for sql in sources for row in re.findall(_ROLE_ROW, sql)]
    assert sorted(seeded) == sorted((r.code.value, r.name, r.description) for r in SYSTEM_ROLES)
    for sql in sources:
        assert "on conflict (code) do update set is_system = true" in sql


def test_revoke_reasons_match_check_constraint() -> None:
    block = re.search(r"revoked_reason in \((.*?)\)\)", SQL_NO_COMMENTS, re.DOTALL)
    assert block
    allowed = set(re.findall(r"'(\w+)'", block.group(1)))
    assert allowed == {reason.value for reason in SessionRevokeReason}


@pytest.mark.parametrize("model", [Role, User, AuthSession])
def test_models_compile_for_postgresql(model) -> None:
    ddl = str(CreateTable(model.__table__).compile(dialect=postgresql.dialect()))
    assert f"CREATE TABLE {model.__tablename__}" in ddl


def test_refresh_token_hash_format() -> None:
    digest = hash_refresh_token("opaque-refresh-token")
    assert re.fullmatch(r"[0-9a-f]{64}", digest)
    assert digest == hash_refresh_token("opaque-refresh-token")
    assert digest != hash_refresh_token("opaque-refresh-token-2")


def test_auth_session_state_helpers() -> None:
    now = datetime.now(UTC)
    session = AuthSession(
        user_id=uuid.uuid4(),
        family_id=uuid.uuid4(),
        refresh_token_hash=hash_refresh_token("t"),
        expires_at=now + timedelta(days=7),
    )
    assert session.is_usable(now)
    assert session.is_expired(now + timedelta(days=7))
    assert not session.is_usable(now + timedelta(days=8))

    session.revoked_at = now
    session.revoked_reason = SessionRevokeReason.ROTATED
    assert session.is_revoked
    assert not session.is_usable(now)


def test_user_is_active_requires_active_status_and_not_deleted() -> None:
    user = User(email="a@b.c", role_id=uuid.uuid4(), status="active")
    assert user.is_active
    user.status = "locked"
    assert not user.is_active
    user.status = "active"
    user.deleted_at = datetime.now(UTC)
    assert not user.is_active
