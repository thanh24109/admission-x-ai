-- Alembic revision 0020_chat_answer_details — answers of the R3 pipeline (docs/rag-epu/PLAN.md).
-- Executed statement by statement by migrations/versions/0020_chat_answer_details.py.
--
-- chat_messages.details keeps what an answer has besides its text and citations: its status
-- (answered, not_found, personal, document_request, out_of_scope…), its checked points with
-- their citation numbers, the document cards and the notices (cohort, validity). Earlier
-- messages get '{}' and read as before.
-- chat_messages.source also allows 'personal' (the asker's own data) and 'documents' (only a
-- document was asked for).
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

alter table chat_messages add column if not exists details jsonb not null default '{}'::jsonb;

alter table chat_messages drop constraint if exists chat_messages_source_chk;

alter table chat_messages add constraint chat_messages_source_chk
    check (source is null or source in ('faq', 'rag', 'handover', 'unavailable', 'agent',
                                        'out_of_scope', 'clarify', 'personal', 'documents'));
