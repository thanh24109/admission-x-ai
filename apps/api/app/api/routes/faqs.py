"""/api/v1/faqs — questions with approved answers, matched before RAG.

ADMIN and ACADEMIC_STAFF read, create and edit; deleting needs ADMIN. `GET /faqs/suggestions`
is public: published questions shown next to the chat (docs/chat/01-chat-and-faq.md).
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.embeddings import (
    EmbeddingAuthError,
    EmbeddingProvider,
    embedding_provider_from_settings,
)
from app.api.deps import auth_error, get_auth_db, get_session_factory, require_roles
from app.core.config import settings
from app.core.roles import STAFF_ROLES, RoleCode
from app.db.models import Faq, User
from app.schemas.chat import FaqCreate, FaqOut, FaqSuggestion, FaqUpdate
from app.services import faq_service
from app.services.knowledge_document_service import DocumentError

router = APIRouter(prefix="/faqs", tags=["faqs"])

require_managers = require_roles(RoleCode.ADMIN, *STAFF_ROLES)
require_admin = require_roles(RoleCode.ADMIN)


def _http_error(exc: DocumentError) -> HTTPException:
    return auth_error(exc.status_code, exc.code, exc.message)


def _out(faq: Faq) -> FaqOut:
    return FaqOut(
        id=faq.id,
        question=faq.question,
        answer=faq.answer,
        is_published=faq.is_published,
        use_count=faq.use_count,
        category=faq.category,
        keywords=list(faq.keywords or []),
        source_url=faq.source_url,
        has_embedding=faq.embedding is not None,
        created_at=faq.created_at,
        updated_at=faq.updated_at,
    )


def _provider() -> EmbeddingProvider | None:
    try:
        return embedding_provider_from_settings(settings)
    except EmbeddingAuthError:
        return None


async def _close(provider: EmbeddingProvider | None) -> None:
    if provider is not None:
        await provider.aclose()


@router.get("/suggestions", response_model=list[FaqSuggestion])
async def suggestions(
    limit: int = Query(default=30, ge=1, le=100),
    factory: async_sessionmaker[AsyncSession] | None = Depends(get_session_factory),
) -> list[FaqSuggestion]:
    """Published questions, most used first (empty without a database)."""
    if factory is None:
        return []
    async with factory() as db:
        rows = await faq_service.published_questions(db, limit=limit)
    return [FaqSuggestion(id=row.id, question=row.question) for row in rows]


@router.get("", response_model=list[FaqOut])
async def list_faqs(
    q: str | None = Query(default=None, max_length=200, description="Accents are ignored."),
    _user: User = Depends(require_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> list[FaqOut]:
    return [_out(faq) for faq in await faq_service.list_faqs(db, q=q)]


@router.post("", response_model=FaqOut, status_code=status.HTTP_201_CREATED)
async def create_faq(
    payload: FaqCreate,
    user: User = Depends(require_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> FaqOut:
    """409 faq_duplicate when the same question exists (case and accents ignored)."""
    provider = _provider()
    try:
        faq = await faq_service.create_faq(
            db,
            provider,
            actor_id=user.id,
            question=payload.question,
            answer=payload.answer,
            is_published=payload.is_published,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    finally:
        await _close(provider)
    return _out(faq)


@router.patch("/{faq_id}", response_model=FaqOut)
async def update_faq(
    faq_id: uuid.UUID,
    payload: FaqUpdate,
    user: User = Depends(require_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> FaqOut:
    provider = _provider()
    try:
        faq = await faq_service.update_faq(
            db,
            provider,
            faq_id,
            actor_id=user.id,
            question=payload.question,
            answer=payload.answer,
            is_published=payload.is_published,
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    finally:
        await _close(provider)
    return _out(faq)


@router.post("/{faq_id}/embed", response_model=FaqOut)
async def embed_faq(
    faq_id: uuid.UUID,
    _user: User = Depends(require_managers),
    db: AsyncSession = Depends(get_auth_db),
) -> FaqOut:
    """Create the question's vector again (it failed when saving, or the model changed)."""
    provider = _provider()
    if provider is None:
        raise auth_error(503, "embedding_not_configured", "Chưa cấu hình OPENAI_API_KEY.")
    try:
        return _out(await faq_service.embed_faq(db, provider, faq_id))
    except DocumentError as exc:
        raise _http_error(exc) from exc
    finally:
        await _close(provider)


@router.delete("/{faq_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_faq(
    faq_id: uuid.UUID,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    try:
        await faq_service.delete_faq(db, faq_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
