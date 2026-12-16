-- Alembic revision 0016_personal_email_unique — one live account per personal email.
-- Executed statement by statement by migrations/versions/0016_personal_email_unique.py.
--
-- Google login finds the student by personal_email, so two accounts must not share one.
-- Deleted accounts free their address. Fails if duplicates already exist: resolve them first.
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

create unique index if not exists users_personal_email_lower_key
    on users (lower(personal_email))
    where personal_email is not null and deleted_at is null;
