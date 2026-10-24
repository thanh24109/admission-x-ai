from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, require_roles
from app.core.roles import RoleCode
from app.db.models import User
from app.schemas.handover import HandoverCreate

router = APIRouter()
_HANDOVERS: list[dict] = []


@router.post("/handovers")
def create_handover(payload: HandoverCreate, user: User = Depends(get_current_user)) -> dict:
    item = {
        "id": len(_HANDOVERS) + 1,
        **payload.model_dump(),
        "status": "pending",
        "requester_id": str(user.id),
    }
    _HANDOVERS.append(item)
    return item


@router.get("/handovers")
def list_handovers(
    _: User = Depends(require_roles(RoleCode.ACADEMIC_STAFF, RoleCode.ADMIN)),
) -> dict:
    return {"items": _HANDOVERS}
