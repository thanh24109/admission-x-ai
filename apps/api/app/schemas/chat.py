from pydantic import BaseModel, Field


class Citation(BaseModel):
    title: str
    source: str
    # RAG answers only: the retrieved passage, its pages and its similarity (percent).
    excerpt: str | None = None
    page: str | None = None
    relevance: int | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    # Deprecated: accepted for backward compatibility but ignored; identity comes from the
    # access token.
    candidate_id: str | None = None


class ChatResponse(BaseModel):
    answer: str
    intent: str
    confidence: float
    handover: bool
    citations: list[Citation] = []
