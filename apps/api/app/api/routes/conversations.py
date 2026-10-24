from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.db.models import User

router = APIRouter()


@router.get("/conversations")
def list_conversations(_: User = Depends(get_current_user)) -> dict:
    return {"items": [], "next_cursor": None}
