"""/api/v1/admin/users — user management for administrators (ADMIN role only).

Design and safety rules: docs/admin-users/01-audit.md. Errors use the auth error shape
{"detail": {"code", "message"}}.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_auth_db, require_roles
from app.core.roles import RoleCode
from app.db.models import User, UserStatus
from app.schemas.admin_users import (
    AdminUserCreate,
    AdminUserCreated,
    AdminUserOut,
    AdminUserPage,
    AdminUserUpdate,
    SortField,
    SortOrder,
    UserStatsOut,
)
from app.services import admin_user_service
from app.services.admin_user_service import AdminUserError, UserListQuery
from app.services.auth_service import ClientInfo

router = APIRouter(prefix="/admin", tags=["admin-users"])

require_admin = require_roles(RoleCode.ADMIN)


def _client_ip(request: Request) -> str | None:
    return ClientInfo.from_raw(None, request.client.host if request.client else None).ip_address


def _http_error(exc: AdminUserError) -> HTTPException:
    return auth_error(exc.status_code, exc.code, exc.message)


def admin_user_out(user: User) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.code,
        role_name=user.role.name,
        status=user.status,
        code=user.code,
        phone=user.phone,
        department=user.department,
        class_name=user.class_name,
        academic_year=user.academic_year,
        date_of_birth=user.date_of_birth,
        gender=user.gender,
        must_change_password=user.must_change_password,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


@router.get("/users", response_model=AdminUserPage)
async def list_users(
    q: str | None = Query(default=None, max_length=200),
    role: RoleCode | None = None,
    status: UserStatus | None = None,
    department: str | None = Query(default=None, max_length=200),
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    sort_by: SortField = "created_at",
    sort_order: SortOrder = "desc",
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> AdminUserPage:
    result = await admin_user_service.list_users(
        db,
        UserListQuery(
            q=q,
            role=role,
            status=status,
            department=department,
            created_from=created_from,
            created_to=created_to,
            page=page,
            page_size=page_size,
            sort_by=sort_by,
            sort_order=sort_order,
        ),
    )
    return AdminUserPage(
        items=[admin_user_out(user) for user in result.items],
        total=result.total,
        page=result.page,
        page_size=result.page_size,
        total_pages=result.total_pages,
    )


@router.get("/users/stats", response_model=UserStatsOut)
async def user_stats(
    _admin: User = Depends(require_admin), db: AsyncSession = Depends(get_auth_db)
) -> UserStatsOut:
    return await admin_user_service.user_stats(db)


@router.get("/users/departments", response_model=list[str])
async def departments(
    _admin: User = Depends(require_admin), db: AsyncSession = Depends(get_auth_db)
) -> list[str]:
    return await admin_user_service.list_departments(db)


@router.post("/users", response_model=AdminUserCreated, status_code=status.HTTP_201_CREATED)
async def create_user(
    payload: AdminUserCreate,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> AdminUserCreated:
    """Create an account with the temporary password (ADMIN_TEMP_PASSWORD, default 123456789).

    The password is returned once so the administrator can hand it over; the user is flagged
    must_change_password.
    """
    try:
        user, temporary_password = await admin_user_service.create_user(
            db, payload, actor=admin, ip_address=_client_ip(request)
        )
    except AdminUserError as exc:
        raise _http_error(exc) from exc
    return AdminUserCreated(user=admin_user_out(user), temporary_password=temporary_password)


@router.get("/users/{user_id}", response_model=AdminUserOut)
async def get_user(
    user_id: uuid.UUID,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> AdminUserOut:
    try:
        return admin_user_out(await admin_user_service.get_user(db, user_id))
    except AdminUserError as exc:
        raise _http_error(exc) from exc


@router.patch("/users/{user_id}", response_model=AdminUserOut)
async def update_user(
    user_id: uuid.UUID,
    payload: AdminUserUpdate,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> AdminUserOut:
    """Edit profile fields. Role, status and password have their own endpoints."""
    try:
        user = await admin_user_service.update_user(
            db, user_id, payload, actor=admin, ip_address=_client_ip(request)
        )
    except AdminUserError as exc:
        raise _http_error(exc) from exc
    return admin_user_out(user)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    """Soft delete and sign the account out everywhere."""
    try:
        await admin_user_service.delete_user(
            db, user_id, actor=admin, ip_address=_client_ip(request)
        )
    except AdminUserError as exc:
        raise _http_error(exc) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
