"""The signed-in user's own profile: /api/v1/me/profile (any role)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_auth_db, get_current_user
from app.db.models import User
from app.schemas.profile import ProfileOut, ProfileUpdate
from app.services import profile_service
from app.services.auth_service import ClientInfo

router = APIRouter(prefix="/me", tags=["profile"])


@router.get("/profile", response_model=ProfileOut)
async def get_profile(user: User = Depends(get_current_user)) -> ProfileOut:
    return profile_service.profile_out(user)


@router.patch("/profile", response_model=ProfileOut)
async def update_profile(
    payload: ProfileUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> ProfileOut:
    """Change the user's own contact and study fields (not name, email, code or role)."""
    ip = ClientInfo.from_raw(None, request.client.host if request.client else None).ip_address
    try:
        user = await profile_service.update_own_profile(db, user, payload, ip_address=ip)
    except profile_service.PersonalEmailTaken as exc:
        raise auth_error(status.HTTP_409_CONFLICT, exc.code, exc.message) from exc
    return profile_service.profile_out(user)
