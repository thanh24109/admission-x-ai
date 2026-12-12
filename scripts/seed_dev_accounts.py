"""Seed demo accounts (one per system role) for local development.

Usage (from repo root):
    uv run python -m scripts.seed_dev_accounts            # dry run: validate config, no DB access
    uv run python -m scripts.seed_dev_accounts --apply    # write to DATABASE_URL

Safety:
- Refuses to run unless APP_ENV=development is set explicitly.
- Passwords come only from DEV_ADMIN_PASSWORD / DEV_STAFF_PASSWORD /
  DEV_STUDENT_AFFAIRS_PASSWORD / DEV_IT_SUPPORT_PASSWORD / DEV_STUDENT_PASSWORD;
  an account whose password variable is unset is skipped. Nothing is hard-coded.
- Requires the Alembic migrations to be applied first (`npm run db:migrate`).
- Uses the ORM models in app.db.models.
- Idempotent: re-running updates the same accounts (matched case-insensitively by email),
  re-hashes the password, bumps token_version and revokes their open sessions.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from app.core.config import settings as app_settings
from app.core.passwords import MIN_PASSWORD_LENGTH, hash_password
from app.core.roles import SYSTEM_ROLES, RoleCode
from app.db.models import AuthSession, Role, SessionRevokeReason, User, UserStatus
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

_REPO_ROOT = Path(__file__).resolve().parents[1]


class DevSeedSettings(BaseSettings):
    # No default on purpose: APP_ENV must be set explicitly (the app itself defaults to
    # "development", which is too permissive for a script that writes accounts).
    app_env: str | None = None

    dev_admin_email: str = "admin@dev.epu.local"
    dev_admin_password: SecretStr | None = None
    dev_staff_email: str = "staff@dev.epu.local"
    dev_staff_password: SecretStr | None = None
    dev_student_affairs_email: str = "ctsv@dev.epu.local"
    dev_student_affairs_password: SecretStr | None = None
    dev_it_support_email: str = "cntt@dev.epu.local"
    dev_it_support_password: SecretStr | None = None
    dev_student_email: str = "student@dev.epu.local"
    dev_student_password: SecretStr | None = None

    model_config = SettingsConfigDict(
        env_file=(".env", str(_REPO_ROOT / ".env")),
        extra="ignore",
    )


@dataclass(frozen=True)
class DevAccount:
    email: str
    password: SecretStr
    full_name: str
    role: RoleCode


class SeedConfigError(RuntimeError):
    """Raised when the environment does not allow or support seeding."""


def assert_seed_allowed(app_env: str | None) -> None:
    if app_env is None or app_env.strip().lower() != "development":
        raise SeedConfigError(
            f"APP_ENV={app_env!r}: dev accounts can only be seeded when APP_ENV=development."
        )


def build_dev_accounts(cfg: DevSeedSettings) -> tuple[list[DevAccount], list[str]]:
    """Return (accounts to seed, warnings). Accounts without a password variable are skipped."""
    specs = (
        (
            RoleCode.ADMIN,
            cfg.dev_admin_email,
            cfg.dev_admin_password,
            "DEV_ADMIN_PASSWORD",
            "Quản trị viên (dev)",
        ),
        (
            RoleCode.ACADEMIC_STAFF,
            cfg.dev_staff_email,
            cfg.dev_staff_password,
            "DEV_STAFF_PASSWORD",
            "Cán bộ học vụ (dev)",
        ),
        (
            RoleCode.STUDENT_AFFAIRS,
            cfg.dev_student_affairs_email,
            cfg.dev_student_affairs_password,
            "DEV_STUDENT_AFFAIRS_PASSWORD",
            "Công tác sinh viên (dev)",
        ),
        (
            RoleCode.IT_SUPPORT,
            cfg.dev_it_support_email,
            cfg.dev_it_support_password,
            "DEV_IT_SUPPORT_PASSWORD",
            "Trung tâm CNTT (dev)",
        ),
        (
            RoleCode.STUDENT,
            cfg.dev_student_email,
            cfg.dev_student_password,
            "DEV_STUDENT_PASSWORD",
            "Sinh viên (dev)",
        ),
    )
    accounts: list[DevAccount] = []
    warnings: list[str] = []
    for role, email, password, env_name, full_name in specs:
        if password is None or not password.get_secret_value():
            warnings.append(f"{env_name} is not set; skipping {role.value} account.")
            continue
        if len(password.get_secret_value()) < MIN_PASSWORD_LENGTH:
            raise SeedConfigError(
                f"{env_name} must be at least {MIN_PASSWORD_LENGTH} characters."
            )
        accounts.append(DevAccount(email.strip(), password, full_name, role))
    return accounts, warnings


async def seed_roles(session: AsyncSession) -> dict[RoleCode, Role]:
    """Ensure every system role exists (same rule as the migration: keep edited names)."""
    codes = [definition.code.value for definition in SYSTEM_ROLES]
    existing = {
        role.code: role
        for role in (
            await session.scalars(select(Role).where(Role.code.in_(codes)))
        ).all()
    }
    roles: dict[RoleCode, Role] = {}
    for definition in SYSTEM_ROLES:
        role = existing.get(definition.code.value)
        if role is None:
            role = Role(
                code=definition.code.value,
                name=definition.name,
                description=definition.description,
                is_system=True,
            )
            session.add(role)
        else:
            role.is_system = True
        roles[definition.code] = role
    await session.flush()
    return roles


async def seed_accounts(session: AsyncSession, accounts: list[DevAccount]) -> list[str]:
    """Seed system roles and the given accounts in the caller's transaction."""
    roles = await seed_roles(session)
    now = datetime.now(UTC)
    report: list[str] = []

    for account in accounts:
        password_hash = hash_password(account.password.get_secret_value())
        user = await session.scalar(
            select(User).where(func.lower(User.email) == account.email.lower())
        )
        if user is None:
            session.add(
                User(
                    email=account.email,
                    password_hash=password_hash,
                    full_name=account.full_name,
                    role=roles[account.role],
                    status=UserStatus.ACTIVE.value,
                    email_verified_at=now,
                    password_changed_at=now,
                )
            )
            action = "created"
        else:
            user.password_hash = password_hash
            user.full_name = account.full_name
            user.role = roles[account.role]
            user.status = UserStatus.ACTIVE.value
            user.password_changed_at = now
            user.failed_login_count = 0
            user.locked_until = None
            user.deleted_at = None
            user.token_version += 1
            await session.execute(
                update(AuthSession)
                .where(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None))
                .values(
                    revoked_at=now,
                    revoked_reason=SessionRevokeReason.PASSWORD_CHANGED.value,
                )
            )
            action = "updated"
        report.append(f"{action}: {account.email} ({account.role.value})")

    await session.flush()
    return report


async def _apply(accounts: list[DevAccount]) -> list[str]:
    db_url = app_settings.async_database_url
    if not db_url:
        raise SeedConfigError("DATABASE_URL is not configured.")
    print(f"Target database: {app_settings.masked_database_url}")
    engine = create_async_engine(db_url)
    try:
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        async with sessions() as session, session.begin():
            return await seed_accounts(session, accounts)
    finally:
        await engine.dispose()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apply", action="store_true", help="write to the database")
    args = parser.parse_args(argv)

    cfg = DevSeedSettings()
    try:
        assert_seed_allowed(cfg.app_env)
        accounts, warnings = build_dev_accounts(cfg)
    except SeedConfigError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    for warning in warnings:
        print(f"warning: {warning}", file=sys.stderr)
    if not accounts:
        print(
            "error: no DEV_*_PASSWORD variables set; nothing to seed.", file=sys.stderr
        )
        return 2

    if not args.apply:
        for account in accounts:
            print(f"would seed: {account.email} ({account.role.value})")
        print("Dry run only. Re-run with --apply to write to the database.")
        return 0

    try:
        report = asyncio.run(_apply(accounts))
    except SeedConfigError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    for line in report:
        print(line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
