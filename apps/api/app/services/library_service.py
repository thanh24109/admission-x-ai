"""Student document library: the documents the chatbot answers from, read only.

A document is in the library when its current version is curation-approved and indexed, it is
not archived and not superseded (the same documents the chat may cite, minus superseded ones,
which retrieval no longer uses either). Every signed-in user may read it; originals open through
`GET /chat/documents/{id}/file` (short-lived signed URL).

`outline` (pure) turns the chunk labels of a version ("Chương I … > Điều 1. …" for the EPU
corpus, heading paths "A › B" for uploads) into a table of contents with the first page of each
entry. The Markdown of the version comes from the Markdown bucket (curated, else reviewed, else
extracted), with its `<!-- page: N -->` markers kept so the reader can show pages.
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.storage import StorageError, SupabaseStorage

RELATED_LIMIT = 6
OUTLINE_LIMIT = 400
_PATH_SEPARATOR = re.compile(r"\s+(?:>|›)\s+")

# Served documents: current version approved and indexed, not archived, not superseded.
_SERVED = """
    from knowledge_documents d
    join document_versions v on v.id = d.current_version_id
    join document_categories c on c.id = d.category_id
    where d.status != 'archived' and d.validity != 'superseded'
      and v.review_status = 'curation_approved' and v.index_status = 'indexed'
"""
_COLUMNS = """
    d.id, d.title, d.description, d.file_type, d.size_bytes, d.page_count, d.origin,
    d.doc_type, d.issuing_number, d.issued_on, d.posted_on, d.validity, d.validity_note,
    d.cohort_from, d.cohort_to, d.source_url, d.updated_at,
    c.id as category_id, c.name as category_name, c.slug as category_slug
"""
_LIST = text(
    f"select {_COLUMNS} {_SERVED} order by coalesce(d.posted_on, d.issued_on) desc nulls last, d.title"
)
_ONE = text(
    f"""select {_COLUMNS}, v.id as version_id, v.curated_md_key, v.reviewed_md_key,
           v.extracted_md_key {_SERVED} and d.id = :document_id"""
)
_RELATED = text(
    f"""select {_COLUMNS} {_SERVED} and d.category_id = :category_id and d.id != :document_id
        order by case d.validity when 'in_force' then 0 else 1 end,
                 coalesce(d.posted_on, d.issued_on) desc nulls last, d.title
        limit :limit"""
)
_CHUNKS = text(
    """
    select section_label, heading_path, page_from, source_pages
    from document_chunks where version_id = :version_id order by chunk_no
    """
)


@dataclass(frozen=True)
class LibraryDocument:
    id: uuid.UUID
    title: str
    description: str
    category_id: uuid.UUID
    category_name: str
    category_slug: str
    file_type: str | None
    size_bytes: int | None
    page_count: int | None
    origin: str
    doc_type: str | None
    issuing_number: str | None
    issued_on: date | None
    posted_on: date | None
    validity: str
    validity_note: str | None
    cohort_from: int | None
    cohort_to: int | None
    source_url: str | None
    updated_at: datetime


@dataclass(frozen=True)
class OutlineItem:
    title: str
    level: int
    page: int | None


@dataclass
class LibraryDetail:
    document: LibraryDocument
    outline: list[OutlineItem] = field(default_factory=list)
    content: str | None = None
    related: list[LibraryDocument] = field(default_factory=list)


def _document(row: Any) -> LibraryDocument:
    return LibraryDocument(
        id=row.id,
        title=row.title,
        description=row.description or "",
        category_id=row.category_id,
        category_name=row.category_name,
        category_slug=row.category_slug,
        file_type=(row.file_type or "").lower() or None,
        size_bytes=row.size_bytes,
        page_count=row.page_count,
        origin=row.origin,
        doc_type=row.doc_type,
        issuing_number=row.issuing_number,
        issued_on=row.issued_on,
        posted_on=row.posted_on,
        validity=row.validity,
        validity_note=row.validity_note,
        cohort_from=row.cohort_from,
        cohort_to=row.cohort_to,
        source_url=row.source_url,
        updated_at=row.updated_at,
    )


def outline(chunks: list[tuple[str, str, int | None, list[int] | None]]) -> list[OutlineItem]:
    """Table of contents from chunk labels, in reading order, each entry once.

    `chunks` are (section_label, heading_path, page_from, source_pages). A label is a path of
    headings; every heading of the path that was not listed yet becomes an entry, at the depth
    it has in the path, with the first page of the chunk that introduced it.
    """
    items: list[OutlineItem] = []
    seen: set[tuple[str, ...]] = set()
    for label, heading_path, page_from, source_pages in chunks:
        path = (label or heading_path or "").strip()
        if not path:
            continue
        page = page_from or (min(source_pages) if source_pages else None)
        parts = [part.strip() for part in _PATH_SEPARATOR.split(path) if part.strip()]
        for depth in range(1, len(parts) + 1):
            key = tuple(parts[:depth])
            if key in seen:
                continue
            seen.add(key)
            items.append(OutlineItem(parts[depth - 1], depth, page))
            if len(items) >= OUTLINE_LIMIT:
                return items
    return items


async def list_documents(db: AsyncSession) -> list[LibraryDocument]:
    return [_document(row) for row in (await db.execute(_LIST)).all()]


async def get_document(
    db: AsyncSession, document_id: uuid.UUID, markdown_storage: SupabaseStorage | None
) -> LibraryDetail | None:
    row = (await db.execute(_ONE, {"document_id": document_id})).first()
    if row is None:
        return None
    document = _document(row)
    chunks = (await db.execute(_CHUNKS, {"version_id": row.version_id})).all()
    related = (
        await db.execute(
            _RELATED,
            {
                "category_id": document.category_id,
                "document_id": document.id,
                "limit": RELATED_LIMIT,
            },
        )
    ).all()
    content = None
    key = row.curated_md_key or row.reviewed_md_key or row.extracted_md_key
    if key and markdown_storage is not None:
        try:
            content = (await markdown_storage.download(key)).decode("utf-8")
        except (StorageError, UnicodeDecodeError):
            content = None  # the page still shows the original file and the outline
    return LibraryDetail(
        document=document,
        outline=outline([tuple(chunk) for chunk in chunks]),
        content=content,
        related=[_document(item) for item in related],
    )
