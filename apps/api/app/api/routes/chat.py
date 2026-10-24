from fastapi import APIRouter, Depends

from app.ai.graph.builder import run_admission_graph
from app.api.deps import get_optional_user
from app.db.models import User
from app.schemas.chat import ChatRequest, ChatResponse

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest, user: User | None = Depends(get_optional_user)
) -> ChatResponse:
    # Guests may chat. Identity comes only from the access token; a client-sent
    # candidate_id is ignored (docs/auth/01-auth-audit.md §8.4).
    result = run_admission_graph(payload.message, candidate_id=str(user.id) if user else None)
    return ChatResponse(**result)
