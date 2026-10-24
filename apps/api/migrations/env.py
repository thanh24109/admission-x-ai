"""Alembic environment: async (asyncpg) migrations driven by app settings.

- URL: settings.async_database_url (DATABASE_URL), never alembic.ini.
- Scope: only tables declared on Base.metadata are compared/managed; tables created by
  supabase/migrations/0001_init.sql (admission_documents, ...) are ignored by autogenerate.
- Safety: refuses to run online when APP_ENV=production unless `-x allow_production=true`.
- Tests can pass an existing sync connection via config.attributes["connection"].
"""

from __future__ import annotations

import asyncio
import logging
from logging.config import fileConfig

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine

import app.db.models  # noqa: F401  (registers models on Base.metadata)
from app.core.config import settings
from app.db.base import Base

config = context.config
if config.config_file_name is not None and config.attributes.get("configure_logger", True):
    fileConfig(config.config_file_name)

logger = logging.getLogger("alembic.env")
target_metadata = Base.metadata


def _include_object(obj, name, type_, reflected, compare_to) -> bool:
    # Reflected tables with no ORM counterpart are not ours to manage (or drop).
    return not (type_ == "table" and reflected and compare_to is None)


def _configure_kwargs() -> dict:
    return {
        "target_metadata": target_metadata,
        "include_object": _include_object,
        "compare_type": True,
    }


def run_migrations_offline() -> None:
    """Emit SQL to stdout (`alembic upgrade head --sql`) without connecting."""
    # dialect_name instead of a URL: offline mode must not resolve or touch any database.
    context.configure(
        dialect_name="postgresql",
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        **_configure_kwargs(),
    )
    with context.begin_transaction():
        context.run_migrations()


def _do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, **_configure_kwargs())
    with context.begin_transaction():
        context.run_migrations()


def _guard_production() -> None:
    x_args = context.get_x_argument(as_dictionary=True)
    if settings.app_env.strip().lower() == "production" and x_args.get("allow_production") != (
        "true"
    ):
        raise RuntimeError(
            "APP_ENV=production: refusing to migrate. Pass `-x allow_production=true` "
            "only after the change has been approved."
        )


async def _run_async_migrations() -> None:
    db_url = settings.async_database_url
    if not db_url:
        raise RuntimeError("DATABASE_URL is not configured.")
    logger.info("Migrating %s", settings.masked_database_url)
    engine = create_async_engine(db_url, poolclass=pool.NullPool)
    try:
        async with engine.connect() as connection:
            await connection.run_sync(_do_run_migrations)
    finally:
        await engine.dispose()


def run_migrations_online() -> None:
    connection = config.attributes.get("connection")
    if connection is not None:
        _do_run_migrations(connection)
        return
    _guard_production()
    asyncio.run(_run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
