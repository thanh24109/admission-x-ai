-- Alembic revision 0015_student_profile — student profile fields (own profile page).
-- Executed statement by statement by migrations/versions/0015_student_profile.py.
--
-- Additive and idempotent. education_level and training_type are fixed for now
-- (every student is "Đại học", "Chính quy"): the column defaults fill existing rows and
-- no API writes them. personal_email starts empty; only the student sets it, from
-- PATCH /api/v1/me/profile (administrators never see it when creating an account).
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

alter table users add column if not exists education_level text not null default 'Đại học';
alter table users add column if not exists training_type   text not null default 'Chính quy';
alter table users add column if not exists personal_email  text;
