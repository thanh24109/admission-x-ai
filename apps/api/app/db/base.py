from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Declarative base for ORM models. Schema changes go through Alembic (apps/api/migrations)."""
