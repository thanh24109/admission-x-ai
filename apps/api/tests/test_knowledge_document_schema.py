"""Static checks for Alembic revision 0004_knowledge_documents_files and ORM parity (no DB)."""

import re
from pathlib import Path

from app.db.models import DocumentFileType, KnowledgeDocument, ProcessingStatus
from app.services.storage import ALLOWED_FILE_TYPES

SQL = (
    Path(__file__).resolve().parents[1]
    / "migrations"
    / "sql"
    / "0004_knowledge_documents_files.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()

COLUMNS_FROM_0004 = set(
    re.findall(r"alter table knowledge_documents add column if not exists (\w+)", LOWER)
) | set(re.findall(r"alter table knowledge_documents add column (?!if\b)(\w+)", LOWER))


def _check_values(constraint: str) -> set[str]:
    block = re.search(rf"add constraint {constraint}\s+check \((.*?)\);", LOWER, re.DOTALL)
    assert block, constraint
    return set(re.findall(r"'(\w+)'", block.group(1)))


def test_added_columns_exist_on_the_model() -> None:
    assert "uploaded_by" in COLUMNS_FROM_0004 and "storage_key" in COLUMNS_FROM_0004
    assert COLUMNS_FROM_0004 <= set(KnowledgeDocument.__table__.columns.keys())


def test_model_column_types_and_nullability() -> None:
    columns = KnowledgeDocument.__table__.c
    for name in ("description", "keywords", "processing_status", "search_text", "title_key"):
        assert not columns[name].nullable, name
    for name in ("original_filename", "file_type", "storage_key", "size_bytes", "uploaded_by"):
        assert columns[name].nullable, name
    [fk] = columns.uploaded_by.foreign_keys
    assert fk.target_fullname == "users.id" and fk.ondelete == "SET NULL"


def test_checks_match_enums_and_the_storage_allow_list() -> None:
    assert _check_values("knowledge_documents_processing_status_chk") == {
        s.value for s in ProcessingStatus
    }
    file_types = _check_values("knowledge_documents_file_type_chk")
    assert file_types == {t.value for t in DocumentFileType}
    # jpeg is accepted on upload but stored as jpg.
    assert file_types == set(ALLOWED_FILE_TYPES) - {"jpeg"}


def test_storage_key_is_unique() -> None:
    assert "create unique index if not exists knowledge_documents_storage_key_key" in LOWER


def test_0004_is_additive_and_idempotent() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    for constraint in re.findall(r"add constraint (\w+)", LOWER):
        assert f"conname = '{constraint}'" in LOWER, constraint
    # The title check is NOT VALID so legacy rows cannot block the upgrade.
    assert re.search(
        r"knowledge_documents_title_not_blank_chk\s+check \(btrim\(title\) <> ''\) not valid", LOWER
    )
