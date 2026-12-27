"""Alembic wiring checks that run without a database (offline SQL generation)."""

import io
import re
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory

from app.db.base import Base
from app.db.models import (
    AuthSession,
    ChatConversation,
    ChatMessage,
    ChatTurnTrace,
    DocumentCategory,
    DocumentChunk,
    DocumentPage,
    DocumentReviewEvent,
    DocumentSection,
    DocumentVersion,
    Faq,
    IngestionJob,
    KnowledgeDocument,
    Role,
    User,
    UserActivityLog,
)
from app.db.sql_script import split_sql_statements

API_DIR = Path(__file__).resolve().parents[1]
ALEMBIC_INI = API_DIR / "alembic.ini"
UPGRADE_SQL = API_DIR / "migrations" / "sql" / "0001_auth_users_roles_sessions.sql"
UPGRADE_SQL_0002 = API_DIR / "migrations" / "sql" / "0002_user_admin.sql"
UPGRADE_SQL_0003 = API_DIR / "migrations" / "sql" / "0003_document_categories.sql"
UPGRADE_SQL_0004 = API_DIR / "migrations" / "sql" / "0004_knowledge_documents_files.sql"
UPGRADE_SQL_0005 = API_DIR / "migrations" / "sql" / "0005_document_ingestion.sql"
ALL_UPGRADE_SQL = (
    UPGRADE_SQL,
    UPGRADE_SQL_0002,
    UPGRADE_SQL_0003,
    UPGRADE_SQL_0004,
    UPGRADE_SQL_0005,
    API_DIR / "migrations" / "sql" / "0006_vlm_stage.sql",
    API_DIR / "migrations" / "sql" / "0007_review_and_index.sql",
    API_DIR / "migrations" / "sql" / "0008_chat_and_faq.sql",
    API_DIR / "migrations" / "sql" / "0009_faq_metadata.sql",
    API_DIR / "migrations" / "sql" / "0010_docling_page_method.sql",
    API_DIR / "migrations" / "sql" / "0011_agentic_chat.sql",
    API_DIR / "migrations" / "sql" / "0012_intent_trace.sql",
    API_DIR / "migrations" / "sql" / "0013_student_affairs_role.sql",
    API_DIR / "migrations" / "sql" / "0014_support_tickets.sql",
    API_DIR / "migrations" / "sql" / "0015_student_profile.sql",
    API_DIR / "migrations" / "sql" / "0016_personal_email_unique.sql",
    API_DIR / "migrations" / "sql" / "0017_document_metadata.sql",
    API_DIR / "migrations" / "sql" / "0018_keyword_index.sql",
    API_DIR / "migrations" / "sql" / "0019_bge_m3.sql",
    API_DIR / "migrations" / "sql" / "0020_chat_answer_details.sql",
    API_DIR / "migrations" / "sql" / "0021_page_provenance.sql",
)


def _config(stdout: io.StringIO | None = None) -> Config:
    cfg = Config(str(ALEMBIC_INI), stdout=stdout or io.StringIO())
    cfg.attributes["configure_logger"] = False
    return cfg


def test_single_linear_head() -> None:
    script = ScriptDirectory.from_config(_config())
    assert script.get_heads() == ["0021_page_provenance"]
    assert script.get_revision("0021_page_provenance").down_revision == "0020_chat_answer_details"
    assert script.get_revision("0019_bge_m3").down_revision == "0018_keyword_index"
    assert script.get_revision("0020_chat_answer_details").down_revision == "0019_bge_m3"
    assert script.get_revision("0018_keyword_index").down_revision == "0017_document_metadata"
    assert script.get_revision("0017_document_metadata").down_revision == (
        "0016_personal_email_unique"
    )
    assert script.get_revision("0016_personal_email_unique").down_revision == "0015_student_profile"
    assert script.get_revision("0015_student_profile").down_revision == "0014_support_tickets"
    assert script.get_revision("0014_support_tickets").down_revision == "0013_student_affairs_role"
    assert script.get_revision("0013_student_affairs_role").down_revision == "0012_intent_trace"
    assert script.get_revision("0012_intent_trace").down_revision == "0011_agentic_chat"
    assert script.get_revision("0011_agentic_chat").down_revision == "0010_docling_page_method"
    assert script.get_revision("0010_docling_page_method").down_revision == "0009_faq_metadata"
    assert script.get_revision("0009_faq_metadata").down_revision == "0008_chat_and_faq"
    assert script.get_revision("0008_chat_and_faq").down_revision == "0007_review_and_index"
    assert script.get_revision("0007_review_and_index").down_revision == "0006_vlm_stage"
    assert script.get_revision("0006_vlm_stage").down_revision == "0005_document_ingestion"
    assert (
        script.get_revision("0005_document_ingestion").down_revision
        == "0004_knowledge_documents_files"
    )
    assert (
        script.get_revision("0004_knowledge_documents_files").down_revision
        == "0003_document_categories"
    )
    assert script.get_revision("0003_document_categories").down_revision == "0002_user_admin"
    assert script.get_revision("0002_user_admin").down_revision == "0001_auth"
    base = script.get_revision("0001_auth")
    assert base.down_revision is None


def test_offline_upgrade_emits_auth_ddl_and_version_stamp(capsys) -> None:
    command.upgrade(_config(), "head", sql=True)
    out = capsys.readouterr().out
    for fragment in (
        "create table if not exists roles",
        "create table if not exists users",
        "create table if not exists auth_sessions",
        "enable row level security",
        "INSERT INTO alembic_version (version_num) VALUES ('0001_auth')",
        "create table if not exists user_activity_logs",
        "alter table users add column if not exists must_change_password",
        "SET version_num='0002_user_admin'",
        "create table if not exists document_categories",
        "references document_categories(id) on delete restrict",
        "SET version_num='0003_document_categories'",
        "alter table knowledge_documents add column if not exists storage_key",
        "SET version_num='0004_knowledge_documents_files'",
    ):
        assert fragment in out, fragment
    # numeric_dollar/named paramstyles must not escape '%' in RAISE messages.
    assert "%%" not in out


def test_downgrade_requires_explicit_confirmation(monkeypatch) -> None:
    monkeypatch.delenv("ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE", raising=False)
    with pytest.raises(RuntimeError, match="ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE"):
        command.downgrade(_config(), "0001_auth:base", sql=True)
    with pytest.raises(RuntimeError, match="ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE"):
        command.downgrade(_config(), "0002_user_admin:0001_auth", sql=True)
    with pytest.raises(RuntimeError, match="ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE"):
        command.downgrade(_config(), "0003_document_categories:0002_user_admin", sql=True)
    with pytest.raises(RuntimeError, match="ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE"):
        command.downgrade(
            _config(), "0004_knowledge_documents_files:0003_document_categories", sql=True
        )


def test_metadata_contains_only_auth_tables() -> None:
    # env.py ignores reflected tables without an ORM model (0001_init.sql tables).
    assert set(Base.metadata.tables) == {
        "roles",
        "users",
        "auth_sessions",
        "user_activity_logs",
        "document_categories",
        "knowledge_documents",
        "document_versions",
        "document_pages",
        "document_review_events",
        "document_sections",
        "document_chunks",
        "chunk_terms",
        "chat_conversations",
        "chat_messages",
        "faqs",
        "ingestion_jobs",
        "chat_turn_traces",
        "support_units",
        "support_unit_members",
        "support_tickets",
        "support_ticket_messages",
        "support_ticket_events",
        "support_ticket_attachments",
    }


def test_model_index_names_exist_in_migration() -> None:
    sql = "\n".join(path.read_text(encoding="utf-8") for path in ALL_UPGRADE_SQL).lower()
    models = (Role, User, AuthSession, UserActivityLog, DocumentCategory, KnowledgeDocument)
    pipeline = (DocumentVersion, DocumentPage, IngestionJob, DocumentReviewEvent, DocumentSection)
    for model in (
        *models,
        *pipeline,
        DocumentChunk,
        ChatConversation,
        ChatMessage,
        Faq,
        ChatTurnTrace,
        *(
            Base.metadata.tables[name]
            for name in (
                "support_tickets",
                "support_ticket_messages",
                "support_ticket_events",
                "support_ticket_attachments",
            )
        ),
    ):
        table = getattr(model, "__table__", model)
        for index in table.indexes:
            assert re.search(rf"create (unique )?index if not exists {index.name}\b", sql), (
                index.name
            )
            unique_in_sql = f"create unique index if not exists {index.name}" in sql
            assert unique_in_sql == bool(index.unique), index.name


def test_upgrade_sql_has_no_bind_like_tokens() -> None:
    """Alembic wraps statements in text(); a stray ':name' would become a bind parameter."""
    for path in ALL_UPGRADE_SQL:
        for statement in split_sql_statements(path.read_text(encoding="utf-8")):
            assert not re.search(r"(?<![:\w]):[A-Za-z_]\w*", statement), statement[:80]


# --- split_sql_statements -----------------------------------------------------------


def test_split_handles_comments_and_dollar_blocks() -> None:
    sql = """
    -- leading comment
    create table a (id int); -- trailing comment
    do $$
    begin
      raise notice 'semi; inside';
    end $$;

    insert into a values (1);
    """
    statements = split_sql_statements(sql)
    assert len(statements) == 3
    assert statements[0] == "create table a (id int)"
    assert statements[1].startswith("do $$") and statements[1].endswith("end $$")
    assert statements[2] == "insert into a values (1)"


def test_split_keeps_double_dash_inside_string_literal() -> None:
    assert split_sql_statements("select '--not a comment';") == ["select '--not a comment'"]


@pytest.mark.parametrize("sql", ["select 1", "do $$ begin\nselect 1;\n"])
def test_split_rejects_unterminated_scripts(sql: str) -> None:
    with pytest.raises(ValueError):
        split_sql_statements(sql)


def test_upgrade_sql_splits_into_expected_statement_kinds() -> None:
    statements = split_sql_statements(UPGRADE_SQL.read_text(encoding="utf-8"))
    assert len(statements) > 40
    assert all(not s.endswith(";") for s in statements)
    assert sum(s.lower().startswith("create table if not exists") for s in statements) == 3
