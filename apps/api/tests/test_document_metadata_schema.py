"""Static checks for Alembic revision 0017_document_metadata and ORM parity (no DB)."""

import re
from pathlib import Path

from app.db.models import (
    DocumentChunk,
    DocumentOrigin,
    DocumentType,
    DocumentValidity,
    KnowledgeDocument,
    StructureKind,
)

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0017_document_metadata.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()


def _added(table: str) -> set[str]:
    return set(re.findall(rf"alter table {table} add column if not exists (\w+)", LOWER))


def _check_values(constraint: str) -> set[str]:
    block = re.search(rf"add constraint {constraint}\s+check \((.*?)\);", LOWER, re.DOTALL)
    assert block, constraint
    return set(re.findall(r"'(\w+)'", block.group(1)))


def test_added_columns_exist_on_the_models() -> None:
    assert _added("knowledge_documents") == {
        "origin",
        "doc_code",
        "doc_type",
        "issuing_number",
        "issued_on",
        "posted_on",
        "validity",
        "superseded_by",
        "validity_note",
        "source_url",
        "original_file_url",
        "structure_kind",
        "cohort_from",
        "cohort_to",
        "content_sha256",
    }
    assert _added("knowledge_documents") <= set(KnowledgeDocument.__table__.columns.keys())
    assert _added("document_chunks") == {"chunk_key", "section_label", "page_from", "page_to"}
    assert _added("document_chunks") <= set(DocumentChunk.__table__.columns.keys())


def test_checks_match_the_enums() -> None:
    assert _check_values("knowledge_documents_origin_chk") == {o.value for o in DocumentOrigin}
    assert _check_values("knowledge_documents_doc_type_chk") == {t.value for t in DocumentType}
    assert _check_values("knowledge_documents_validity_chk") == {v.value for v in DocumentValidity}
    assert _check_values("knowledge_documents_structure_kind_chk") == {
        k.value for k in StructureKind
    }


def test_defaults_and_nullability() -> None:
    columns = KnowledgeDocument.__table__.c
    assert not columns.origin.nullable and not columns.validity.nullable
    assert "default 'upload'" in LOWER and "default 'in_force'" in LOWER
    assert not DocumentChunk.__table__.c.section_label.nullable


def test_0017_is_additive_and_idempotent() -> None:
    for pattern in (r"\bdrop table\b", r"\btruncate\b", r"\bdelete from\b", r"\bdrop column\b"):
        assert not re.search(pattern, LOWER), pattern
    for stmt in re.findall(r"create (?:unique )?(?:table|index) [^\n]*", LOWER):
        assert "if not exists" in stmt, stmt
    for constraint in re.findall(r"add constraint (\w+)", LOWER):
        assert f"conname = '{constraint}'" in LOWER, constraint
    assert re.search(r"knowledge_documents_doc_code_key\s+on knowledge_documents", LOWER)
