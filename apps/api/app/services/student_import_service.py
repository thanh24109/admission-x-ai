"""Bulk creation of student accounts from an Excel list (ADMIN, /admin/users/import).

`plan_import` checks every row without writing, and is what the preview shows. `import_students`
plans again from the same file, creates the rows without errors in one transaction and skips the
others. The student code is required: it is what stops a file uploaded twice from creating every
account again.
"""

from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime

from pydantic import ValidationError
from sqlalchemy import func, insert, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, settings
from app.core.passwords import hash_password
from app.core.roles import RoleCode
from app.core.school_email import SCHOOL_EMAIL_DOMAIN, email_local_part, next_free_email
from app.core.slug import remove_accents
from app.db.models import ActivityAction, Gender, Role, User, UserActivityLog, UserStatus
from app.schemas.admin_users import AdminUserCreate
from app.services.admin_user_service import AdminUserError, uniqueness_conflicts
from app.services.student_import_file import (
    ImportFileProblem,
    SheetRow,
    build_accounts_file,
    read_students,
)

_GENDERS = {"nam": Gender.MALE, "nu": Gender.FEMALE, "khac": Gender.OTHER}
_FIELD_ERRORS = {
    "full_name": "Họ và tên bị trống hoặc dài quá 200 ký tự",
    "code": "Mã sinh viên dài quá 50 ký tự",
    "email": "Email không đúng định dạng",
    "phone": "Số điện thoại không hợp lệ",
    "department": "Tên khoa dài quá 200 ký tự",
    "class_name": "Tên lớp dài quá 50 ký tự",
    "academic_year": "Niên khóa dài quá 20 ký tự",
    "date_of_birth": "Ngày sinh không hợp lệ (dạng ngày/tháng/năm)",
    "gender": "Giới tính phải là Nam, Nữ hoặc Khác",
}


class InvalidImportFile(AdminUserError):
    status_code = 422
    code = "invalid_import_file"


class NothingToImport(AdminUserError):
    status_code = 422
    code = "nothing_to_import"
    message = "Không có dòng hợp lệ nào để tạo tài khoản."


@dataclass
class PlannedRow:
    number: int
    values: dict
    email: str = ""
    email_generated: bool = False
    errors: list[str] = field(default_factory=list)
    data: AdminUserCreate | None = None


@dataclass(frozen=True)
class ImportResult:
    rows: list[PlannedRow]
    temporary_password: str
    accounts_file: bytes


def check_rows(
    rows: list[SheetRow], *, taken_emails: set[str], taken_codes: set[str]
) -> list[PlannedRow]:
    """Validate the rows and give each valid one its address. Pure: no database."""
    planned: list[PlannedRow] = []
    first_code: dict[str, int] = {}
    first_email: dict[str, int] = {}
    for row in rows:
        values = row.values
        item = PlannedRow(number=row.number, values=values, email=values.get("email", ""))
        code, email = values.get("code", ""), item.email.lower()

        gender = values.get("gender") or None
        payload = {
            **values,
            "role": RoleCode.STUDENT,
            "email": item.email or f"pending@{SCHOOL_EMAIL_DOMAIN}",
            "date_of_birth": values.get("date_of_birth") or None,
            "gender": _GENDERS.get(remove_accents(gender).lower(), gender) if gender else None,
        }
        try:
            item.data = AdminUserCreate.model_validate(payload)
        except ValidationError as exc:
            fields = dict.fromkeys(str(error["loc"][0]) for error in exc.errors())
            item.errors += [_FIELD_ERRORS.get(name, "Dữ liệu không hợp lệ") for name in fields]

        if not code:
            item.errors.append("Thiếu mã sinh viên")
        elif code in first_code:
            item.errors.append(f"Mã sinh viên trùng với dòng {first_code[code]}")
        elif code in taken_codes:
            item.errors.append("Mã sinh viên đã có tài khoản")
        if code:
            first_code.setdefault(code, row.number)
        if email:
            if email in first_email:
                item.errors.append(f"Email trùng với dòng {first_email[email]}")
            elif email in taken_emails:
                item.errors.append("Email đã được sử dụng")
            first_email.setdefault(email, row.number)
        planned.append(item)

    # Addresses written in the file are reserved before any is generated.
    used = taken_emails | set(first_email)
    for item in planned:
        if item.email or item.errors or item.data is None:
            continue
        local_part = email_local_part(item.data.full_name)
        if not local_part:
            item.errors.append("Không tạo được email từ họ tên, hãy nhập email")
            continue
        item.email = next_free_email(local_part, used)
        item.email_generated = True
        item.data.email = item.email
        used.add(item.email)
    return planned


async def plan_import(db: AsyncSession, data: bytes) -> list[PlannedRow]:
    try:
        rows = await asyncio.to_thread(read_students, data)
    except ImportFileProblem as exc:
        raise InvalidImportFile(str(exc)) from exc
    # Soft-deleted rows keep their email and code: the unique indexes cover every row.
    email = func.lower(User.email)
    in_file = {row.values["email"].lower() for row in rows if row.values.get("email")}
    emails = await db.scalars(
        select(email).where(
            or_(email.in_(in_file), email.endswith(f"@{SCHOOL_EMAIL_DOMAIN}", autoescape=True))
        )
    )
    codes = await db.scalars(
        select(User.code).where(User.code.in_({row.values["code"] for row in rows}))
    )
    return check_rows(rows, taken_emails=set(emails), taken_codes=set(codes))


async def import_students(
    db: AsyncSession,
    data: bytes,
    *,
    actor: User,
    ip_address: str | None = None,
    now: datetime | None = None,
    cfg: Settings = settings,
) -> ImportResult:
    now = now or datetime.now(UTC)
    planned = await plan_import(db, data)
    valid = [item.data for item in planned if not item.errors and item.data is not None]
    if not valid:
        raise NothingToImport()
    role_id = await db.scalar(select(Role.id).where(Role.code == RoleCode.STUDENT.value))
    if role_id is None:
        raise AdminUserError("Vai trò sinh viên chưa được khởi tạo.")

    temporary_password = cfg.admin_temp_password.get_secret_value()
    # One hash for the batch: every account starts with the same known password anyway, and
    # hashing it separately would take minutes of CPU for a large list.
    password_hash = await asyncio.to_thread(hash_password, temporary_password)
    actor_id = actor.id
    # Bulk inserts: adding ORM objects would cost one round trip per account, because SQLAlchemy
    # reads the column defaults of every row back.
    users = [
        dict(
            id=uuid.uuid4(),
            **row.model_dump(exclude={"role", "gender"}),
            gender=row.gender.value if row.gender else None,
            role_id=role_id,
            status=UserStatus.ACTIVE.value,
            password_hash=password_hash,
            must_change_password=True,
            created_by=actor_id,
            created_at=now,
            updated_at=now,
        )
        for row in valid
    ]
    logs = [
        {
            "id": uuid.uuid4(),
            "user_id": user["id"],
            "actor_id": actor_id,
            "action": ActivityAction.USER_CREATED.value,
            "details": {"role": RoleCode.STUDENT.value, "email": user["email"], "source": "excel"},
            "ip_address": ip_address,
            "created_at": now,
        }
        for user in users
    ]
    async with uniqueness_conflicts(db):
        await db.execute(insert(User), users)
        await db.execute(insert(UserActivityLog), logs)
        await db.commit()
    accounts = [
        {
            "full_name": row.full_name,
            "code": row.code or "",
            "class_name": row.class_name or "",
            "email": row.email,
        }
        for row in valid
    ]
    accounts_file = await asyncio.to_thread(build_accounts_file, accounts, temporary_password)
    return ImportResult(planned, temporary_password, accounts_file)
