"""/api/v1/document-categories — categories of academic documents.

Reading is open to every signed-in user (students filter the library by category); creating,
editing and deleting require ADMIN. Rules: docs/document-categories/01-audit.md §3.1.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_auth_db, get_current_user, require_roles
from app.core.roles import RoleCode
from app.db.models import User
from app.schemas.document_categories import (
    NAME_MAX_LENGTH,
    DocumentCategoryCreate,
    DocumentCategoryOut,
    DocumentCategoryUpdate,
    SlugPreviewOut,
)
from app.services import document_category_service as service
from app.services.document_category_service import CategoryError, CategoryWithCount

router = APIRouter(prefix="/document-categories", tags=["document-categories"])

require_admin = require_roles(RoleCode.ADMIN)


def _out(item: CategoryWithCount) -> DocumentCategoryOut:
    category = item.category
    return DocumentCategoryOut(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        document_count=item.document_count,
        created_at=category.created_at,
        updated_at=category.updated_at,
    )


def _http_error(exc: CategoryError) -> HTTPException:
    error = auth_error(exc.status_code, exc.code, exc.message)
    error.detail.update(exc.extra)
    return error


@router.get("", response_model=list[DocumentCategoryOut])
async def list_categories(
    q: str | None = Query(
        default=None,
        max_length=200,
        description="Search name, slug and description (accents and case ignored).",
    ),
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> list[DocumentCategoryOut]:
    """Categories sorted by name, each with the number of documents that reference it."""
    return [_out(item) for item in await service.list_categories(db, q=q)]


@router.get("/slug-preview", response_model=SlugPreviewOut)
async def slug_preview(
    name: str = Query(min_length=1, max_length=NAME_MAX_LENGTH),
    exclude: uuid.UUID | None = Query(
        default=None, description="Category being renamed (its own slug is not a conflict)."
    ),
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> SlugPreviewOut:
    """The slug the server would assign to `name` right now (shown read-only in the form)."""
    try:
        return SlugPreviewOut(slug=await service.unique_slug(db, name, exclude=exclude))
    except CategoryError as exc:
        raise _http_error(exc) from exc


@router.get("/{category_id}", response_model=DocumentCategoryOut)
async def get_category(
    category_id: uuid.UUID,
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> DocumentCategoryOut:
    try:
        return _out(await service.get_category(db, category_id))
    except CategoryError as exc:
        raise _http_error(exc) from exc


@router.post("", response_model=DocumentCategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: DocumentCategoryCreate,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> DocumentCategoryOut:
    """Create a category; the slug is generated from the name."""
    try:
        return _out(await service.create_category(db, payload))
    except CategoryError as exc:
        raise _http_error(exc) from exc


@router.patch("/{category_id}", response_model=DocumentCategoryOut)
async def update_category(
    category_id: uuid.UUID,
    payload: DocumentCategoryUpdate,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> DocumentCategoryOut:
    """Rename and/or describe; a new name regenerates the slug (documents keep their link)."""
    try:
        return _out(await service.update_category(db, category_id, payload))
    except CategoryError as exc:
        raise _http_error(exc) from exc


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: uuid.UUID,
    move_to: uuid.UUID | None = Query(
        default=None, description="Category that receives the documents before deletion."
    ),
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    """409 category_in_use when documents still reference the category and no move_to."""
    try:
        await service.delete_category(db, category_id, move_to=move_to)
    except CategoryError as exc:
        raise _http_error(exc) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
