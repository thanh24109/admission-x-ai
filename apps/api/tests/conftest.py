"""Shared fixtures for DB-backed tests.

`pg_schema` needs AUTH_TEST_DATABASE_URL (a database the suite may write to). Each test gets
a throwaway schema that is dropped afterwards; DATABASE_URL is never used here.
"""

import io
import os
import uuid
from dataclasses import dataclass
from pathlib import Path

import pytest

TEST_DB_URL = os.environ.get("AUTH_TEST_DATABASE_URL")
ALEMBIC_INI = Path(__file__).resolve().parents[1] / "alembic.ini"

requires_test_db = pytest.mark.skipif(not TEST_DB_URL, reason="AUTH_TEST_DATABASE_URL not set.")


def _url(driver: str) -> str:
    rest = TEST_DB_URL.split("://", 1)[1]
    return f"{driver}://{rest}"


@dataclass
class PgSchema:
    name: str
    conn: object  # asyncpg.Connection with search_path set to the schema
    engine: object  # SQLAlchemy AsyncEngine with search_path set to the schema

    async def alembic(self, fn, *args) -> None:
        from alembic.config import Config

        def run(sync_conn) -> None:
            cfg = Config(str(ALEMBIC_INI), stdout=io.StringIO())
            cfg.attributes["configure_logger"] = False
            cfg.attributes["connection"] = sync_conn
            fn(cfg, *args)

        async with self.engine.begin() as sa_conn:
            await sa_conn.run_sync(run)


@pytest.fixture
async def pg_schema():
    import asyncpg
    from sqlalchemy.ext.asyncio import create_async_engine

    name = f"auth_mig_{uuid.uuid4().hex[:12]}"
    conn = await asyncpg.connect(_url("postgresql"))
    await conn.execute(f"create schema {name}")
    # search_path must NOT include public: if public already holds alembic_version/users
    # (a migrated database), unqualified names would resolve there and the test would
    # silently skip the upgrade and write to the real tables. pg_catalog is always searched.
    await conn.execute(f"set search_path to {name}")
    engine = create_async_engine(
        _url("postgresql+asyncpg"),
        connect_args={"server_settings": {"search_path": name}},
    )
    try:
        schema = PgSchema(name, conn, engine)
        async with engine.connect() as sa_conn:
            from sqlalchemy import text

            assert (await sa_conn.execute(text("select current_schema()"))).scalar() == name
        yield schema
    finally:
        await engine.dispose()
        await conn.execute(f"drop schema {name} cascade")
        await conn.close()


# --- HTTP client against the real app on a migrated throwaway schema -------------------------

PASSWORDS = {
    "ADMIN": "admin-pass-123",
    "ACADEMIC_STAFF": "staff-pass-123",
    "STUDENT_AFFAIRS": "ctsv-pass-123",
    "IT_SUPPORT": "cntt-pass-123",
    "STUDENT": "student-pass-123",
}
EMAILS = {
    "ADMIN": "admin@test.epu.local",
    "ACADEMIC_STAFF": "staff@test.epu.local",
    "STUDENT_AFFAIRS": "ctsv@test.epu.local",
    "IT_SUPPORT": "cntt@test.epu.local",
    "STUDENT": "student@test.epu.local",
}


@pytest.fixture
async def api(pg_schema, monkeypatch):
    """(httpx client, PgSchema): migrated schema with one account per role (above) seeded."""
    import httpx
    from alembic import command
    from pydantic import SecretStr
    from scripts.seed_dev_accounts import DevAccount, seed_accounts
    from sqlalchemy.ext.asyncio import async_sessionmaker

    from app.api import deps
    from app.core.config import settings
    from app.core.roles import RoleCode
    from app.main import app

    monkeypatch.setattr(settings, "jwt_secret", SecretStr("flow-test-secret-" + "z" * 32))
    monkeypatch.setattr(settings, "refresh_cookie_secure", False)

    await pg_schema.alembic(command.upgrade, "head")
    # Guard against writing to a real schema: the tables must live in the throwaway one.
    assert await pg_schema.conn.fetchval("select to_regclass($1)", f"{pg_schema.name}.users")
    factory = async_sessionmaker(pg_schema.engine, expire_on_commit=False)
    accounts = [
        DevAccount(EMAILS[role], SecretStr(PASSWORDS[role]), role.value, role) for role in RoleCode
    ]
    async with factory() as session, session.begin():
        await seed_accounts(session, accounts)

    async def test_factory():
        return factory

    app.dependency_overrides[deps.get_session_factory] = test_factory
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client, pg_schema
    app.dependency_overrides.clear()
