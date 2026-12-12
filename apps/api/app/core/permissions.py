"""What each system role may do, as enforced by the API's RBAC dependencies.

This is a read-only description of the access rules wired in app/api/routes (require_roles,
get_current_user, get_optional_user); it is shown in /admin/users and returned by
GET /api/v1/admin/roles. Changing it does not change access: update the routes first.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.core.roles import RoleCode


@dataclass(frozen=True)
class Permission:
    code: str
    label: str


CHAT = Permission("chat:use", "Hỏi đáp với trợ lý AI học vụ")
CONVERSATIONS = Permission("conversations:read", "Xem lịch sử hội thoại")
HANDOVER_REQUEST = Permission("handovers:create", "Yêu cầu chuyển tiếp tới cán bộ")
HANDOVER_QUEUE = Permission("handovers:read", "Tiếp nhận và xử lý yêu cầu chuyển tiếp")
METRICS = Permission("metrics:read", "Xem số liệu vận hành hệ thống")
USERS = Permission("users:manage", "Quản lý người dùng, vai trò và trạng thái tài khoản")
TICKETS_CREATE = Permission("tickets:create", "Gửi và theo dõi ticket hỗ trợ của mình")
TICKETS_HANDLE = Permission("tickets:handle", "Tiếp nhận và xử lý ticket của bộ phận mình")

_STUDENT = (CHAT, CONVERSATIONS, HANDOVER_REQUEST, TICKETS_CREATE)
_STAFF = (CHAT, CONVERSATIONS, HANDOVER_REQUEST, HANDOVER_QUEUE, TICKETS_HANDLE)
_ADMIN = (*_STAFF, METRICS, USERS)
_IT_SUPPORT = (CHAT, CONVERSATIONS, TICKETS_HANDLE)

ROLE_PERMISSIONS: dict[RoleCode, tuple[Permission, ...]] = {
    RoleCode.STUDENT: _STUDENT,
    RoleCode.ACADEMIC_STAFF: _STAFF,
    RoleCode.STUDENT_AFFAIRS: _STAFF,
    RoleCode.IT_SUPPORT: _IT_SUPPORT,
    RoleCode.ADMIN: _ADMIN,
}
