"""Request/response models for /api/v1/knowledge-documents (docs/knowledge-sources)."""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.models import DocumentFileType, ProcessingStatus

TITLE_MAX_LENGTH = 255
DESCRIPTION_MAX_LENGTH = 2000
KEYWORD_MAX_LENGTH = 60
MAX_KEYWORDS = 20
PAGE_SIZE_MAX = 100
BULK_MAX_IDS = 200


class DocumentSort(StrEnum):
    NEWEST = "newest"
    OLDEST = "oldest"
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"
    SIZE_ASC = "size_asc"
    SIZE_DESC = "size_desc"


class CategoryRef(BaseModel):
    id: uuid.UUID
    name: str


class UserRef(BaseModel):
    id: uuid.UUID
    full_name: str


class KnowledgeDocumentOut(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    keywords: list[str]
    category: CategoryRef
    file_name: str | None
    file_type: DocumentFileType | None
    mime_type: str | None
    size_bytes: int | None
    processing_status: ProcessingStatus
    processing_error: str | None
    uploaded_by: UserRef | None
    created_at: datetime
    updated_at: datetime


class KnowledgeDocumentPage(BaseModel):
    items: list[KnowledgeDocumentOut]
    total: int
    page: int
    page_size: int


class KnowledgeDocumentStats(BaseModel):
    total: int
    indexed: int
    processing: int
    pending: int
    failed: int
    added_last_7_days: int


def clean_title(value: str) -> str:
    return " ".join(value.split())


def clean_keywords(values: list[str]) -> list[str]:
    """Trimmed, de-duplicated (case-insensitively), order kept."""
    seen: set[str] = set()
    result: list[str] = []
    for value in values:
        keyword = " ".join(value.split())
        if keyword and keyword.lower() not in seen:
            seen.add(keyword.lower())
            result.append(keyword)
    return result


class KnowledgeDocumentUpdate(BaseModel):
    """Partial update: only fields present in the request are changed."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=TITLE_MAX_LENGTH)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX_LENGTH)
    keywords: list[str] | None = Field(default=None, max_length=MAX_KEYWORDS)
    category_id: uuid.UUID | None = None

    @field_validator("title", "description", "keywords", "category_id")
    @classmethod
    def _not_null(cls, value):
        if value is None:
            raise ValueError("Trường này không được để trống.")
        return value

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        return clean_title(value)

    @field_validator("keywords")
    @classmethod
    def _keywords(cls, value: list[str]) -> list[str]:
        cleaned = clean_keywords(value)
        if any(len(k) > KEYWORD_MAX_LENGTH for k in cleaned):
            raise ValueError(f"Mỗi từ khóa tối đa {KEYWORD_MAX_LENGTH} ký tự.")
        return cleaned


class BulkIds(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: list[uuid.UUID] = Field(min_length=1, max_length=BULK_MAX_IDS)


class BulkCategoryChange(BulkIds):
    category_id: uuid.UUID


class BulkResult(BaseModel):
    affected: int


class DownloadLink(BaseModel):
    url: str
    expires_in: int
    file_name: str
