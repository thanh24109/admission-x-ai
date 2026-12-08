-- Alembic revision 0013_student_affairs_role — adds the STUDENT_AFFAIRS system role
-- (Công tác sinh viên). It shares the academic staff area and API access (app/core/roles.py
-- STAFF_ROLES). Idempotent; keeps an admin-edited name/description, like 0001_auth.
-- Must match app/core/roles.py SYSTEM_ROLES (enforced by tests/test_auth_schema.py).

insert into roles (code, name, description, is_system) values
  ('STUDENT_AFFAIRS', 'Công tác sinh viên', 'Cán bộ công tác sinh viên: cùng quyền và giao diện với cán bộ học vụ.', true)
on conflict (code) do update set is_system = true;
