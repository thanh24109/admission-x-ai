"""Run the Alembic migrations against a real PostgreSQL, inside throwaway schemas.

Runs only when AUTH_TEST_DATABASE_URL points at a database the suite may write to (see
conftest.py). DATABASE_URL is deliberately NOT used.
"""

import pytest
from alembic import command
from conftest import requires_test_db

from app.core.roles import SYSTEM_ROLES

pytestmark = [pytest.mark.anyio, requires_test_db]


async def test_upgrade_creates_schema_and_is_rerunnable(pg_schema) -> None:
    await pg_schema.alembic(command.upgrade, "head")
    conn = pg_schema.conn
    assert await conn.fetchval("select version_num from alembic_version") == (
        "0004_knowledge_documents_files"
    )

    # Re-executing the revision SQL on existing tables must be a no-op.
    await pg_schema.alembic(command.stamp, "base")
    await pg_schema.alembic(command.upgrade, "head")

    codes = await conn.fetch("select code, is_system from roles order by code")
    assert sorted(r["code"] for r in codes) == sorted(r.code.value for r in SYSTEM_ROLES)
    assert all(r["is_system"] for r in codes)
    tables = {
        r["table_name"]
        for r in await conn.fetch(
            "select table_name from information_schema.tables where table_schema = $1",
            pg_schema.name,
        )
    }
    assert {"roles", "users", "auth_sessions", "alembic_version"} <= tables


async def test_autogenerate_reports_no_drift(pg_schema) -> None:
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext

    from app.db.base import Base

    await pg_schema.alembic(command.upgrade, "head")

    def diff(sync_conn):
        ctx = MigrationContext.configure(sync_conn, opts={"compare_type": True})
        return compare_metadata(ctx, Base.metadata)

    async with pg_schema.engine.connect() as sa_conn:
        changes = await sa_conn.run_sync(diff)
    assert changes == []


async def test_constraints_enforced(pg_schema) -> None:
    import asyncpg

    await pg_schema.alembic(command.upgrade, "head")
    conn = pg_schema.conn
    role_id = await conn.fetchval("select id from roles where code = 'STUDENT'")
    user_id = await conn.fetchval(
        "insert into users (email, full_name, role_id) values ('A@x.vn', 'A', $1) returning id",
        role_id,
    )

    with pytest.raises(asyncpg.UniqueViolationError):
        await conn.execute("insert into users (email, role_id) values ('a@X.VN', $1)", role_id)
    with pytest.raises(asyncpg.CheckViolationError):
        await conn.execute("update users set status = 'deleted' where id = $1", user_id)
    with pytest.raises(asyncpg.CheckViolationError):
        await conn.execute(
            "insert into auth_sessions (user_id, family_id, refresh_token_hash, expires_at) "
            "values ($1, gen_random_uuid(), 'plaintext-token', now() + interval '7 days')",
            user_id,
        )
    with pytest.raises(asyncpg.CheckViolationError):
        await conn.execute(
            "insert into auth_sessions (user_id, family_id, refresh_token_hash, expires_at, "
            "revoked_at) values ($1, gen_random_uuid(), repeat('a', 64), "
            "now() + interval '7 days', now())",
            user_id,
        )


async def test_legacy_tables_are_extended_not_replaced(pg_schema) -> None:
    conn = pg_schema.conn
    await conn.execute(
        """
        create table roles (id uuid primary key default gen_random_uuid(), code text);
        insert into roles (code) values ('admin');
        create table users (id uuid primary key default gen_random_uuid(), email text);
        insert into users (email) values ('legacy@epu.edu.vn');
        """
    )
    await pg_schema.alembic(command.upgrade, "head")

    assert await conn.fetchval("select count(*) from roles where code = 'admin'") == 1
    assert await conn.fetchval("select count(*) from roles") == 1 + len(SYSTEM_ROLES)
    legacy = await conn.fetchrow("select * from users where email = 'legacy@epu.edu.vn'")
    assert legacy["status"] == "active"
    assert legacy["token_version"] == 0
    assert legacy["role_id"] is None  # left for a manual backfill


async def test_legacy_non_uuid_pk_aborts(pg_schema) -> None:
    from sqlalchemy.exc import DBAPIError

    conn = pg_schema.conn
    await conn.execute("create table roles (id serial primary key, code text)")
    with pytest.raises(DBAPIError, match="expected uuid"):
        await pg_schema.alembic(command.upgrade, "head")
    # The failed revision rolled back: no version stamp, legacy table untouched.
    assert await conn.fetchval("select to_regclass('alembic_version')") is None


async def test_downgrade_needs_confirmation(pg_schema, monkeypatch) -> None:
    conn = pg_schema.conn
    await pg_schema.alembic(command.upgrade, "head")

    monkeypatch.delenv("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE", raising=False)
    with pytest.raises(RuntimeError):
        await pg_schema.alembic(command.downgrade, "base")
    assert await conn.fetchval("select to_regclass('users')") is not None

    monkeypatch.setenv("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE", "1")
    await pg_schema.alembic(command.downgrade, "base")
    assert await conn.fetchval("select to_regclass('users')") is None


async def test_dev_seed_with_orm_is_idempotent(pg_schema) -> None:
    from pydantic import SecretStr
    from scripts.seed_dev_accounts import DevAccount, seed_accounts
    from sqlalchemy.ext.asyncio import async_sessionmaker

    from app.core.roles import RoleCode

    conn = pg_schema.conn
    await pg_schema.alembic(command.upgrade, "head")
    admin = DevAccount("Admin@dev.epu.local", SecretStr("admin-pass-123"), "A", RoleCode.ADMIN)
    sessions = async_sessionmaker(pg_schema.engine, expire_on_commit=False)

    async with sessions() as session, session.begin():
        first = await seed_accounts(session, [admin])
    await conn.execute(
        "insert into auth_sessions (user_id, family_id, refresh_token_hash, expires_at) "
        "select id, gen_random_uuid(), repeat('b', 64), now() + interval '7 days' from users"
    )
    async with sessions() as session, session.begin():
        second = await seed_accounts(session, [admin])

    assert first[0].startswith("created")
    assert second[0].startswith("updated")
    row = await conn.fetchrow(
        "select u.token_version, u.password_hash, r.code "
        "from users u join roles r on r.id = u.role_id"
    )
    assert row["code"] == "ADMIN"
    assert row["token_version"] == 1
    assert row["password_hash"].startswith("$argon2id$")
    assert await conn.fetchval("select count(*) from users") == 1
    assert await conn.fetchval("select count(*) from roles") == len(SYSTEM_ROLES)
    assert (
        await conn.fetchval("select revoked_reason from auth_sessions where revoked_at is not null")
        == "password_changed"
    )
