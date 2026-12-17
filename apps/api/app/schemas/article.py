"""Schemas of the article editor (Quản lý nội dung → Hoạt động sinh viên)."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

MAX_ARTICLE_CHARS = 60_000
MIN_ARTICLE_CHARS = 80  # below this there is nothing to summarise


class ArticleSummaryRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str = Field(default="", max_length=500)
    # Plain text of the editor, without formatting.
    content: str = Field(min_length=MIN_ARTICLE_CHARS, max_length=MAX_ARTICLE_CHARS)


class ArticleSummaryOut(BaseModel):
    summary: str
    model: str
