"""Document category use cases (docs/document-categories/01-audit.md).

Documents reference categories by uuid. The slug is generated here from the name and is never
accepted from clients. A category that still has documents is only deleted together with
moving those documents to another category, in one transaction.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.slug import SLUG_MAX_LENGTH, remove_accents, slugify
from app.db.models import DocumentCategory, KnowledgeDocument
from app.schemas.document_categories import DocumentCategoryCreate, DocumentCategoryUpdate


class CategoryError(Exception):
    status_code = 400
    code = "bad_request"
    message = "Yêu cầu không hợp lệ."

    def __init__(self, message: str | None = None, **extra) -> None:
        super().__init__(message or self.message)
        self.message = message or self.message
        self.extra = extra


class CategoryNotFound(CategoryError):
    status_code = 404
    code = "category_not_found"
    message = "Không tìm thấy danh mục tài liệu."


class NameTaken(CategoryError):
    status_code = 409
    code = "name_taken"
    message = "Đã có danh mục với tên này."


class SlugTaken(CategoryError):
    """Only raised when two requests race for the same slug; normally a suffix is added."""

    status_code = 409
    code = "slug_taken"
    message = "Mã slug vừa được dùng cho danh mục khác. Vui lòng thử lại."


class InvalidName(CategoryError):
    status_code = 422
    code = "invalid_name"
    message = "Tên danh mục phải chứa ít nhất một chữ cái hoặc chữ số."


class CategoryInUse(CategoryError):
    status_code = 409
    code = "category_in_use"
    message = (
        "Danh mục đang có tài liệu. Hãy chọn danh mục khác để chuyển tài liệu sang trước khi xóa."
    )


class InvalidMoveTarget(CategoryError):
    status_code = 422
    code = "invalid_move_target"
    message = "Danh mục đích không hợp lệ."


@dataclass(frozen=True)
class CategoryWithCount:
    category: DocumentCategory
    document_count: int


async def _get(db: AsyncSession, category_id: uuid.UUID, *, lock: bool = False) -> DocumentCategory:
    stmt = select(DocumentCategory).where(DocumentCategory.id == category_id)
    if lock:
        stmt = stmt.with_for_update()
    category = await db.scalar(stmt)
    if category is None:
        raise CategoryNotFound()
    return category


async def document_count(db: AsyncSession, category_id: uuid.UUID) -> int:
    return (
        await db.scalar(
            select(func.count())
            .select_from(KnowledgeDocument)
            .where(KnowledgeDocument.category_id == category_id)
        )
        or 0
    )


async def _with_count(db: AsyncSession, category: DocumentCategory) -> CategoryWithCount:
    return CategoryWithCount(category, await document_count(db, category.id))


def search_key(value: str) -> str:
    """Accent- and case-insensitive form used for searching and sorting."""
    return " ".join(remove_accents(value).lower().split())


def matches(category: DocumentCategory, query: str) -> bool:
    """`query` matches name, slug or description, ignoring accents, case and extra spaces."""
    needle = search_key(query)
    if not needle:
        return True
    haystacks = (category.name, category.description, category.slug.replace("-", " "))
    return any(needle in search_key(h) for h in haystacks) or needle in category.slug


async def list_categories(db: AsyncSession, *, q: str | None = None) -> list[CategoryWithCount]:
    """All categories with their document counts, sorted by name as Vietnamese readers expect.

    Filtering happens here rather than in SQL: there are only a few dozen categories and
    PostgreSQL has no accent-insensitive comparison without the unaccent extension.
    """
    rows = await db.execute(
        select(DocumentCategory, func.count(KnowledgeDocument.id))
        .outerjoin(KnowledgeDocument, KnowledgeDocument.category_id == DocumentCategory.id)
        .group_by(DocumentCategory.id)
    )
    items = [CategoryWithCount(category, count) for category, count in rows]
    if q:
        items = [item for item in items if matches(item.category, q)]
    return sorted(items, key=lambda item: (search_key(item.category.name), item.category.name))


async def get_category(db: AsyncSession, category_id: uuid.UUID) -> CategoryWithCount:
    return await _with_count(db, await _get(db, category_id))


async def _ensure_name_free(
    db: AsyncSession, name: str, *, exclude: uuid.UUID | None = None
) -> None:
    stmt = select(DocumentCategory.id).where(func.lower(DocumentCategory.name) == name.lower())
    if exclude is not None:
        stmt = stmt.where(DocumentCategory.id != exclude)
    if await db.scalar(stmt.limit(1)) is not None:
        raise NameTaken()


async def unique_slug(db: AsyncSession, name: str, *, exclude: uuid.UUID | None = None) -> str:
    """Slug of `name`, suffixed -2, -3, ... when another category already uses it.

    Two names can share a slug ("Học phí & học bổng" / "Học phí học bổng"); names themselves
    are unique, so the suffix only tells such categories apart.
    """
    base = slugify(name)
    if not base:
        raise InvalidName()
    stmt = select(DocumentCategory.slug).where(
        (DocumentCategory.slug == base) | DocumentCategory.slug.like(f"{base}-%")
    )
    if exclude is not None:
        stmt = stmt.where(DocumentCategory.id != exclude)
    taken = set(await db.scalars(stmt))
    if base not in taken:
        return base
    n = 2
    while True:
        suffix = f"-{n}"
        candidate = base[: SLUG_MAX_LENGTH - len(suffix)].rstrip("-") + suffix
        if candidate not in taken:
            return candidate
        n += 1


async def _commit(db: AsyncSession) -> None:
    """Commit, translating a lost uniqueness race into the matching 409."""
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        message = str(exc.orig)
        if "document_categories_name_lower_key" in message:
            raise NameTaken() from exc
        if "document_categories_slug_key" in message:
            raise SlugTaken() from exc
        raise


async def create_category(db: AsyncSession, data: DocumentCategoryCreate) -> CategoryWithCount:
    await _ensure_name_free(db, data.name)
    category = DocumentCategory(
        id=uuid.uuid4(),
        name=data.name,
        slug=await unique_slug(db, data.name),
        description=data.description,
    )
    db.add(category)
    await _commit(db)
    await db.refresh(category)
    return CategoryWithCount(category, 0)


async def update_category(
    db: AsyncSession, category_id: uuid.UUID, data: DocumentCategoryUpdate
) -> CategoryWithCount:
    category = await _get(db, category_id)
    changed = False
    if "name" in data.model_fields_set and data.name != category.name:
        await _ensure_name_free(db, data.name, exclude=category.id)
        category.slug = await unique_slug(db, data.name, exclude=category.id)
        category.name = data.name
        changed = True
    if "description" in data.model_fields_set and data.description != category.description:
        category.description = data.description
        changed = True
    if changed:
        category.updated_at = datetime.now(UTC)
        await _commit(db)
        await db.refresh(category)
    return await _with_count(db, category)


async def delete_category(
    db: AsyncSession, category_id: uuid.UUID, *, move_to: uuid.UUID | None = None
) -> int:
    """Delete a category; returns how many documents were moved.

    With documents and no `move_to` the delete is refused (CategoryInUse). With `move_to`, the
    documents are reassigned and the category deleted in the same transaction. The row is
    locked so a document added concurrently cannot slip through; the foreign key
    (ON DELETE RESTRICT) is the last line of defence.
    """
    category = await _get(db, category_id, lock=True)
    count = await document_count(db, category.id)
    if count and move_to is None:
        raise CategoryInUse(document_count=count)
    moved = 0
    if move_to is not None:
        if move_to == category.id:
            raise InvalidMoveTarget("Không thể chuyển tài liệu sang chính danh mục đang xóa.")
        try:
            await _get(db, move_to, lock=True)
        except CategoryNotFound as exc:
            raise InvalidMoveTarget("Danh mục đích không tồn tại.") from exc
        result = await db.execute(
            update(KnowledgeDocument)
            .where(KnowledgeDocument.category_id == category.id)
            .values(category_id=move_to, updated_at=datetime.now(UTC))
        )
        moved = result.rowcount or 0
    await db.delete(category)
    try:
        await db.commit()
    except IntegrityError as exc:  # a document was attached in between
        await db.rollback()
        raise CategoryInUse() from exc
    return moved
