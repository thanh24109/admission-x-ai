"""ORM models for roles, users and auth_sessions.

Mirrors Alembic revisions 0001_auth (migrations/sql/0001_auth_users_roles_sessions.sql) and
0002_user_admin (users profile columns). The migrations are the source of truth;
tests/test_auth_schema.py checks that both declare the same columns and indexes, so
`alembic revision --autogenerate` stays quiet for these tables.
CHECK constraints, triggers and RLS live only in the migration.
"""

from __future__ import annotations

import hashlib
import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Index, Integer, Text, func, text
from sqlalchemy.dialects.postgresql import INET, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class UserStatus(StrEnum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    LOCKED = "locked"


class Gender(StrEnum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class SessionRevokeReason(StrEnum):
    LOGOUT = "logout"
    LOGOUT_ALL = "logout_all"
    ROTATED = "rotated"
    REUSE_DETECTED = "reuse_detected"
    PASSWORD_CHANGED = "password_changed"
    ACCOUNT_LOCKED = "account_locked"
    ADMIN = "admin"


def hash_refresh_token(token: str) -> str:
    """Storage form of a refresh token: lowercase SHA-256 hex (auth_sessions_token_hash_chk)."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )


def _timestamp(*, nullable: bool = True, default_now: bool = False) -> Mapped:
    return mapped_column(
        DateTime(timezone=True),
        nullable=nullable,
        server_default=func.now() if default_now else None,
    )


class Role(Base):
    __tablename__ = "roles"
    __table_args__ = (Index("roles_code_key", "code", unique=True),)

    id: Mapped[uuid.UUID] = _uuid_pk()
    code: Mapped[str] = mapped_column(Text, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    is_system: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    created_at: Mapped[datetime] = _timestamp(nullable=False, default_now=True)
    updated_at: Mapped[datetime] = _timestamp(nullable=False, default_now=True)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("users_email_lower_key", func.lower(text("email")), unique=True),
        Index("users_code_key", "code", unique=True, postgresql_where=text("code is not null")),
        Index(
            "users_personal_email_lower_key",
            func.lower(text("personal_email")),
            unique=True,
            postgresql_where=text("personal_email is not null and deleted_at is null"),
        ),
        Index("users_role_id_idx", "role_id"),
        Index("users_created_at_idx", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    email: Mapped[str] = mapped_column(Text, nullable=False)
    password_hash: Mapped[str | None] = mapped_column(Text)
    full_name: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    role_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False
    )
    code: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    department: Mapped[str | None] = mapped_column(Text)
    class_name: Mapped[str | None] = mapped_column(Text)
    academic_year: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text(f"'{UserStatus.ACTIVE.value}'")
    )
    email_verified_at: Mapped[datetime | None] = _timestamp()
    failed_login_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    locked_until: Mapped[datetime | None] = _timestamp()
    token_version: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    password_changed_at: Mapped[datetime | None] = _timestamp()
    last_login_at: Mapped[datetime | None] = _timestamp()
    created_at: Mapped[datetime] = _timestamp(nullable=False, default_now=True)
    updated_at: Mapped[datetime] = _timestamp(nullable=False, default_now=True)
    deleted_at: Mapped[datetime | None] = _timestamp()
    # 0002_user_admin
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(Text)
    # Alembic 0015_student_profile: fixed study fields and the student's own email.
    education_level: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'Đại học'")
    )
    training_type: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'Chính quy'")
    )
    personal_email: Mapped[str | None] = mapped_column(Text)
    must_change_password: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )

    role: Mapped[Role] = relationship(lazy="joined")

    @property
    def is_active(self) -> bool:
        return self.status == UserStatus.ACTIVE and self.deleted_at is None


class AuthSession(Base):
    """One row per issued refresh token; rows of one login share family_id and expires_at."""

    __tablename__ = "auth_sessions"
    __table_args__ = (
        Index("auth_sessions_refresh_token_hash_key", "refresh_token_hash", unique=True),
        Index(
            "auth_sessions_user_active_idx",
            "user_id",
            postgresql_where=text("revoked_at is null"),
        ),
        Index("auth_sessions_family_id_idx", "family_id"),
        Index("auth_sessions_expires_at_idx", "expires_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    family_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    refresh_token_hash: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = _timestamp(nullable=False, default_now=True)
    last_used_at: Mapped[datetime | None] = _timestamp()
    expires_at: Mapped[datetime] = _timestamp(nullable=False)
    revoked_at: Mapped[datetime | None] = _timestamp()
    revoked_reason: Mapped[str | None] = mapped_column(Text)
    replaced_by_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("auth_sessions.id", ondelete="SET NULL")
    )
    is_persistent: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )
    user_agent: Mapped[str | None] = mapped_column(Text)
    ip_address: Mapped[str | None] = mapped_column(INET)

    @property
    def is_revoked(self) -> bool:
        return self.revoked_at is not None

    def is_expired(self, now: datetime) -> bool:
        return now >= self.expires_at

    def is_usable(self, now: datetime) -> bool:
        return not self.is_revoked and not self.is_expired(now)
