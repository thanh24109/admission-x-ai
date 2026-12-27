"""Student document library (/api/v1/library): read-only views of the served documents."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from pydantic import BaseModel


class LibraryCategory(BaseModel):
    id: uuid.UUID
    name: str
    slug: str


class LibraryDocumentOut(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    category: LibraryCategory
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


class LibraryOutlineItem(BaseModel):
    title: str
    level: int
    page: int | None


class LibraryDocumentDetail(LibraryDocumentOut):
    outline: list[LibraryOutlineItem]
    # Markdown of the current version with `<!-- page: N -->` markers; None when unavailable.
    content: str | None
    related: list[LibraryDocumentOut]
