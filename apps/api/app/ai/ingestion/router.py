"""Picks the extractor for a file type and assembles the draft Markdown with page markers.

Only PDF, DOCX, JPG and PNG are extracted (docs/ingestion/01-audit.md §6.1). The draft keeps one
`<!-- page: N -->` marker per page so the review screen can show it next to the original page.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Protocol

from app.ai.ingestion import pdf
from app.ai.ingestion.docx import extract_docx
from app.ai.ingestion.image import extract_image
from app.ai.ingestion.models import PageResult
from app.db.models import ExtractionStatus, PageStatus

EXTRACTABLE_FILE_TYPES = frozenset({"pdf", "docx", "jpg", "png"})


class UnsupportedForExtraction(ValueError):
    pass


class EmptyDocument(ValueError):
    """No page has any content (nothing to review)."""


class SourceDocument(Protocol):
    page_count: int

    def extract_page(self, page_no: int) -> PageResult: ...

    def close(self) -> None: ...


class _SinglePage:
    page_count = 1

    def __init__(self, extract: Callable[[], PageResult]) -> None:
        self._extract = extract

    def extract_page(self, page_no: int) -> PageResult:
        return self._extract()

    def close(self) -> None:
        pass


def open_source(file_type: str | None, data: bytes) -> SourceDocument:
    if file_type == "pdf":
        return pdf.PdfSource(data)
    if file_type == "docx":
        return _SinglePage(lambda: extract_docx(data))
    if file_type in ("jpg", "png"):
        return _SinglePage(lambda: extract_image(data))
    raise UnsupportedForExtraction(file_type or "unknown")


def count_pages(file_type: str | None, data: bytes) -> int:
    if file_type not in EXTRACTABLE_FILE_TYPES:
        raise UnsupportedForExtraction(file_type or "unknown")
    return pdf.page_count(data) if file_type == "pdf" else 1


def page_marker(page: PageResult) -> str:
    if page.status == PageStatus.NEEDS_VLM:
        return f"<!-- page: {page.page_no} | needs_vlm -->"
    return f"<!-- page: {page.page_no} -->"


def build_markdown(title: str, pages: Sequence[PageResult]) -> str:
    parts = [f"# {title.strip()}"]
    for page in pages:
        parts.append(page_marker(page))
        if page.markdown:
            parts.append(page.markdown)
    return "\n\n".join(parts) + "\n"


def overall_status(pages: Sequence[PageResult]) -> ExtractionStatus:
    """`needs_vlm` while Gemini still has pages to read; EmptyDocument when nothing was found."""
    if any(page.status == PageStatus.NEEDS_VLM for page in pages):
        return ExtractionStatus.NEEDS_VLM
    if not any(page.status == PageStatus.EXTRACTED for page in pages):
        raise EmptyDocument()
    return ExtractionStatus.EXTRACTED


def warning_counts(pages: Sequence[PageResult]) -> dict[str, int]:
    """How many pages carry each warning code (stored on the version)."""
    counts: dict[str, int] = {}
    for page in pages:
        for code in dict.fromkeys(page.warnings):
            counts[code] = counts.get(code, 0) + 1
    return counts
