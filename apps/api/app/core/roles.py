"""Canonical system roles and legacy role-code compatibility.

The database (Alembic revision 0001_auth, migrations/sql/0001_auth_users_roles_sessions.sql)
seeds STUDENT, ACADEMIC_STAFF and ADMIN; revision 0013_student_affairs_role adds
STUDENT_AFFAIRS. Together they seed exactly the roles defined in SYSTEM_ROLES. The frontend still uses several legacy vocabularies
(see docs/auth/01-auth-audit.md §8.1); normalize_role_code maps them onto the canonical codes.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum


class RoleCode(StrEnum):
    STUDENT = "STUDENT"
    ACADEMIC_STAFF = "ACADEMIC_STAFF"
    STUDENT_AFFAIRS = "STUDENT_AFFAIRS"
    ADMIN = "ADMIN"


@dataclass(frozen=True)
class RoleDefinition:
    code: RoleCode
    name: str
    description: str


SYSTEM_ROLES: tuple[RoleDefinition, ...] = (
    RoleDefinition(
        RoleCode.STUDENT,
        "Sinh viên",
        "Tra cứu tài liệu và hỏi đáp học vụ.",
    ),
    RoleDefinition(
        RoleCode.ACADEMIC_STAFF,
        "Cán bộ học vụ",
        "Tiếp nhận bàn giao, kiểm duyệt tài liệu và hỗ trợ sinh viên.",
    ),
    RoleDefinition(
        RoleCode.STUDENT_AFFAIRS,
        "Công tác sinh viên",
        "Cán bộ công tác sinh viên: cùng quyền và giao diện với cán bộ học vụ.",
    ),
    RoleDefinition(
        RoleCode.ADMIN,
        "Quản trị viên",
        "Quản trị hệ thống, người dùng, vai trò và cấu hình.",
    ),
)

# Staff roles that share the academic staff area (/staff/*) and its API access.
STAFF_ROLES: tuple[RoleCode, ...] = (RoleCode.ACADEMIC_STAFF, RoleCode.STUDENT_AFFAIRS)

# Legacy codes found in apps/web (lib/auth.ts, types/mockAuth.ts, types/user.ts, types/role.ts).
# Keys are compared case-insensitively. "lecturer" and "guest" have no canonical equivalent yet.
LEGACY_ROLE_ALIASES: dict[str, RoleCode] = {
    "student": RoleCode.STUDENT,
    "candidate": RoleCode.STUDENT,
    "academic_staff": RoleCode.ACADEMIC_STAFF,
    "academic_officer": RoleCode.ACADEMIC_STAFF,
    "officer": RoleCode.ACADEMIC_STAFF,
    "staff": RoleCode.ACADEMIC_STAFF,
    "student_affairs": RoleCode.STUDENT_AFFAIRS,
    "admin": RoleCode.ADMIN,
}


def normalize_role_code(raw: str | None) -> RoleCode | None:
    """Map a canonical or legacy role code to RoleCode; return None when unsupported."""
    if not raw:
        return None
    return LEGACY_ROLE_ALIASES.get(raw.strip().lower())
