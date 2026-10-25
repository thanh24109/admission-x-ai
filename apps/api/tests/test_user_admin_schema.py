"""Static checks for Alembic revision 0002_user_admin and its parity with the ORM (no DB)."""

import re
from pathlib import Path

from test_auth_schema import USERS_COLUMNS_FROM_0002

from app.db.models import ActivityAction, Gender, User, UserActivityLog

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0002_user_admin.sql"
).read_text(encoding="utf-8")
SQL_NO_COMMENTS = re.sub(r"--[^\n]*", "", SQL).lower()


def test_users_columns_added_by_0002_match_model() -> None:
    added = set(re.findall(r"alter table users add column if not exists (\w+)", SQL_NO_COMMENTS))
    added |= set(re.findall(r"alter table users add column (\w+)", SQL_NO_COMMENTS)) - {"if"}
    assert added == USERS_COLUMNS_FROM_0002
    assert USERS_COLUMNS_FROM_0002 <= set(User.__table__.columns.keys())


def test_activity_log_columns_match_model() -> None:
    block = re.search(
        r"create table if not exists user_activity_logs \((.*?)\n\);", SQL_NO_COMMENTS, re.DOTALL
    )
    assert block
    columns = {
        line.strip().split(" ", 1)[0] for line in block.group(1).splitlines() if line.strip()
    }
    assert columns == set(UserActivityLog.__table__.columns.keys())


def test_action_check_matches_enum() -> None:
    block = re.search(r"check \(action in \((.*?)\)\)", SQL_NO_COMMENTS, re.DOTALL)
    assert block
    assert set(re.findall(r"'(\w+)'", block.group(1))) == {a.value for a in ActivityAction}


def test_gender_check_matches_enum_and_is_not_valid() -> None:
    block = re.search(r"add constraint users_gender_chk(.*?);", SQL_NO_COMMENTS, re.DOTALL)
    assert block and "not valid" in block.group(1)
    assert set(re.findall(r"'(\w+)'", block.group(1))) == {g.value for g in Gender}


def test_0002_is_additive_idempotent_and_locked_down() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, SQL_NO_COMMENTS), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", SQL_NO_COMMENTS):
        assert "if not exists" in stmt, stmt
    for constraint in re.findall(r"add constraint (\w+)", SQL_NO_COMMENTS):
        assert f"conname = '{constraint}'" in SQL_NO_COMMENTS, constraint
    assert re.search(r"alter table user_activity_logs\s+enable row level security", SQL_NO_COMMENTS)
    assert "revoke all on table user_activity_logs from anon" in SQL_NO_COMMENTS
