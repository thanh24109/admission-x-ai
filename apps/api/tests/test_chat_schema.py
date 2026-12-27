"""Static checks for Alembic revision 0008_chat_and_faq and ORM parity (no DB)."""

import json
import re
from pathlib import Path

import pytest
from scripts.seed_faqs import load_entries

from app.db.models import (
    AnswerSource,
    ChatConversation,
    ChatMessage,
    ChatTurnTrace,
    Faq,
    MessageFeedback,
    MessageRole,
)
from app.services.faq_service import question_key

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0008_chat_and_faq.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()
SQL_0009 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0009_faq_metadata.sql"
).read_text(encoding="utf-8")
SQL_0011 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0011_agentic_chat.sql"
).read_text(encoding="utf-8")
LOWER_0011 = re.sub(r"--[^\n]*", "", SQL_0011).lower()
SQL_0020 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0020_chat_answer_details.sql"
).read_text(encoding="utf-8")
LOWER_0020 = re.sub(r"--[^\n]*", "", SQL_0020).lower()
SQL_0012 = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0012_intent_trace.sql"
).read_text(encoding="utf-8")


def _table_columns(table: str, sql: str = LOWER) -> set[str]:
    block = re.search(rf"create table if not exists {table} \((.*?)\n\);", sql, re.DOTALL)
    assert block, table
    return {
        match.group(1)
        for line in block.group(1).splitlines()
        if (
            match := re.match(
                r"\s+(\w+)\s+(?:uuid|int|integer|double precision|text|jsonb|boolean|timestamptz|extensions)\b",
                line,
            )
        )
    }


def _check_values(constraint: str, sql: str = LOWER) -> set[str]:
    block = re.search(rf"add constraint {constraint}\s+check \((.*?)\);", sql, re.DOTALL)
    assert block, constraint
    return set(re.findall(r"'(\w+)'", block.group(1)))


def test_tables_match_the_models() -> None:
    assert _table_columns(ChatConversation.__tablename__) == set(
        ChatConversation.__table__.columns.keys()
    )
    added = set(re.findall(r"alter table chat_messages add column if not exists (\w+)", LOWER_0020))
    assert added == {"details"}
    assert _table_columns(ChatMessage.__tablename__) | added == set(
        ChatMessage.__table__.columns.keys()
    )
    added = set(re.findall(r"alter table faqs add column if not exists (\w+)", SQL_0009))
    assert added == {"external_id", "category", "keywords", "source_url"}
    assert _table_columns("faqs") | added == set(Faq.__table__.columns.keys())
    added = set(
        re.findall(r"alter table chat_turn_traces add column if not exists (\w+)", SQL_0012)
    )
    assert added == {"intent", "intent_kind", "slots"}
    assert _table_columns(ChatTurnTrace.__tablename__, sql=LOWER_0011) | added == set(
        ChatTurnTrace.__table__.columns.keys()
    )


def test_the_seed_file_is_valid() -> None:
    entries = load_entries(Path(__file__).resolve().parents[3] / "data" / "faq" / "data.json")
    assert len(entries) >= 1
    assert all(entry.source_url.startswith("https://") for entry in entries)


def test_the_seed_check_refuses_bad_files(tmp_path) -> None:
    good = {
        "id": "A",
        "category": "C",
        "question": "Câu hỏi một?",
        "answer": "Trả lời",
        "keywords": [],
        "source_url": "https://epu.edu.vn/",
    }
    cases = {
        "repeated id": [good, {**good, "question": "Câu hỏi hai?"}],
        "repeated question": [good, {**good, "id": "B", "question": "CAU HOI MOT"}],
        "no answer": [{**good, "answer": ""}],
        "plain http": [{**good, "source_url": "http://epu.edu.vn/"}],
        "empty": [],
    }
    for name, data in cases.items():
        path = tmp_path / "faq.json"
        path.write_text(json.dumps(data), encoding="utf-8")
        with pytest.raises(ValueError):
            load_entries(path)
            pytest.fail(name)


def test_checks_match_the_enums() -> None:
    assert _check_values("chat_messages_role_chk") == {r.value for r in MessageRole}
    assert _check_values("chat_messages_source_chk", sql=LOWER_0020) == {
        s.value for s in AnswerSource
    }
    assert _check_values("chat_messages_source_chk", sql=LOWER_0011) < {
        s.value for s in AnswerSource
    }
    assert _check_values("chat_messages_feedback_chk") == {f.value for f in MessageFeedback}


def test_0011_is_additive_idempotent_and_closed_to_the_data_api() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER_0011), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER_0011):
        assert "if not exists" in stmt, stmt
    assert "alter table chat_turn_traces enable row level security" in LOWER_0011


def test_0008_is_additive_idempotent_and_closed_to_the_data_api() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    for table in ("chat_conversations", "chat_messages", "faqs"):
        assert f"alter table {table} enable row level security" in LOWER


def test_question_key_ignores_case_accents_and_punctuation() -> None:
    assert question_key("Điều kiện TỐT NGHIỆP là gì?") == "dieu kien tot nghiep la gi"
    assert question_key("  dieu   kien, tot nghiep la gi ") == "dieu kien tot nghiep la gi"
    assert question_key("???") == ""
