from fastapi import APIRouter, Depends

from app.api.deps import require_roles
from app.core.roles import RoleCode
from app.db.models import User

router = APIRouter()


@router.get("/metrics")
def metrics(_: User = Depends(require_roles(RoleCode.ADMIN))) -> dict:
    return {
        "answer_rate": None,
        "accuracy": None,
        "handover_rate": None,
        "citation_accuracy": None,
    }
