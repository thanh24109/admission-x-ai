"""Picks the extractor for a file type and assembles the draft Markdown with page markers.

Only PDF, DOCX, JPG and PNG are extracted (docs/ingestion/01-audit.md §6.1). Before extracting,
`preview` classifies the pages and suggests a mode; the ADMIN then picks the mode
(`ExtractionPlan`), and the worker extracts page by page under that plan. The draft keeps one
`<!-- page: N -->` marker per page so the review screen can show it next to the original page.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Protocol

from app.ai.ingestion import pdf
from app.ai.ingestion.docx import extract_docx
from app.ai.ingestion.image import extract_image, inspect_image
from app.ai.ingestion.models import (
    WARN_VLM_NOT_SELECTED,
    ExtractionMode,
    ExtractionPlan,
    PageCategory,
    PageCheck,
    PageResult,
)
from app.db.models import ExtractionStatus, PageStatus

EXTRACTABLE_FILE_TYPES = frozenset({"pdf", "docx", "jpg", "png"})

# Modes that make sense per file type. A DOCX has no pages Gemini could read separately; an
# image can only be read by Gemini: it has its own mode, Gemini VLM, and nothing else.
ALLOWED_MODES: dict[str, tuple[ExtractionMode, ...]] = {
    "pdf": (ExtractionMode.AUTO, ExtractionMode.PARSER_ONLY, ExtractionMode.BY_PAGE),
    "docx": (ExtractionMode.AUTO, ExtractionMode.PARSER_ONLY),
    "jpg": (ExtractionMode.VLM,),
    "png": (ExtractionMode.VLM,),
}


class UnsupportedForExtraction(ValueError):
    pass


class InvalidPlan(ValueError):
    """The mode does not fit the file type, or the page list is empty or out of range."""


class EmptyDocument(ValueError):
    """No page has any content (nothing to review)."""


class NothingReadableWithoutVlm(EmptyDocument):
    """There are pages with content, but only Gemini could read them and the plan skipped them."""


class SourceDocument(Protocol):
    page_count: int

    def check_page(self, page_no: int) -> PageCheck: ...

    def extract_page(self, page_no: int, plan: ExtractionPlan) -> PageResult: ...

    def close(self) -> None: ...


class _SinglePage:
    page_count = 1

    def __init__(
        self,
        category: PageCategory,
        extract: Callable[[ExtractionPlan], PageResult],
        check: Callable[[], object] | None = None,
    ) -> None:
        self._category = category
        self._extract = extract
        self._check = check

    def check_page(self, page_no: int) -> PageCheck:
        if self._check:
            self._check()
        return PageCheck(1, self._category)

    def extract_page(self, page_no: int, plan: ExtractionPlan) -> PageResult:
        return self._extract(plan)

    def close(self) -> None:
        pass


def open_source(file_type: str | None, data: bytes) -> SourceDocument:
    if file_type == "pdf":
        return pdf.PdfSource(data)
    if file_type == "docx":
        return _SinglePage(PageCategory.DOCUMENT, lambda _plan: extract_docx(data))
    if file_type in ("jpg", "png"):
        return _SinglePage(
            PageCategory.IMAGE, lambda plan: extract_image(data, plan), lambda: inspect_image(data)
        )
    raise UnsupportedForExtraction(file_type or "unknown")


def count_pages(file_type: str | None, data: bytes) -> int:
    if file_type not in EXTRACTABLE_FILE_TYPES:
        raise UnsupportedForExtraction(file_type or "unknown")
    return pdf.page_count(data) if file_type == "pdf" else 1


# --- pre-check and plan ------------------------------------------------------------------------


@dataclass(frozen=True)
class Preview:
    """Pre-check of a document: what each page is, and the suggested way to extract it."""

    page_count: int
    checks: list[PageCheck]
    allowed_modes: tuple[ExtractionMode, ...]
    suggested_mode: ExtractionMode
    # Pages the "by page" mode starts from: those only Gemini can read, and text pages with
    # large pictures the parser would not read.
    suggested_vlm_pages: list[int]

    def pages(self, category: PageCategory) -> list[int]:
        return [check.page_no for check in self.checks if check.category == category]


def preview(file_type: str | None, data: bytes) -> Preview:
    source = open_source(file_type, data)
    try:
        checks = [source.check_page(n) for n in range(1, source.page_count + 1)]
    finally:
        source.close()
    allowed = ALLOWED_MODES[file_type or ""]
    needs_vlm = [check.page_no for check in checks if check.category.needs_vlm]
    with_images = [c.page_no for c in checks if c.category == PageCategory.TEXT_WITH_IMAGES]
    if file_type in ("jpg", "png"):
        suggested = ExtractionMode.VLM
    elif needs_vlm:
        suggested = ExtractionMode.AUTO
    elif file_type == "pdf" and with_images:
        suggested = ExtractionMode.BY_PAGE
    else:
        suggested = ExtractionMode.PARSER_ONLY
    return Preview(len(checks), checks, allowed, suggested, sorted({*needs_vlm, *with_images}))


def default_mode(file_type: str | None) -> ExtractionMode:
    """Mode used when the request names none: Gemini VLM for images, auto otherwise."""
    return ExtractionMode.VLM if file_type in ("jpg", "png") else ExtractionMode.AUTO


def make_plan(
    file_type: str | None, mode: ExtractionMode, vlm_pages: Sequence[int], page_count: int
) -> ExtractionPlan:
    """Validate the ADMIN's choice against the file (InvalidPlan with a reason otherwise)."""
    if mode not in ALLOWED_MODES.get(file_type or "", ()):
        raise InvalidPlan("mode_not_allowed")
    if mode != ExtractionMode.BY_PAGE:
        return ExtractionPlan(mode)
    pages = frozenset(vlm_pages)
    if not pages:
        raise InvalidPlan("no_pages_selected")
    if min(pages) < 1 or max(pages) > page_count:
        raise InvalidPlan("page_out_of_range")
    return ExtractionPlan(mode, pages)


# --- assembling the draft ----------------------------------------------------------------------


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


_MARKER = re.compile(r"^<!-- page: (\d+)(?: \| [a-z_]+)? -->$", re.MULTILINE)


def split_draft(markdown: str) -> dict[int, str]:
    """Page number -> Markdown of that page, from a draft written by `build_markdown`."""
    pages: dict[int, str] = {}
    matches = list(_MARKER.finditer(markdown))
    for i, match in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(markdown)
        pages[int(match.group(1))] = markdown[match.end() : end].strip()
    return pages


def overall_status(pages: Sequence[PageResult]) -> ExtractionStatus:
    """`needs_vlm` while Gemini still has pages to read; EmptyDocument when nothing was found.

    Pages skipped because the ADMIN did not send them to Gemini keep a warning; the version is
    still `extracted` when the other pages have content.
    """
    if any(page.status == PageStatus.NEEDS_VLM for page in pages):
        return ExtractionStatus.NEEDS_VLM
    if not any(page.status == PageStatus.EXTRACTED for page in pages):
        if any(WARN_VLM_NOT_SELECTED in page.warnings for page in pages):
            raise NothingReadableWithoutVlm()
        raise EmptyDocument()
    return ExtractionStatus.EXTRACTED


def warning_counts(pages: Sequence[PageResult]) -> dict[str, int]:
    """How many pages carry each warning code (stored on the version)."""
    counts: dict[str, int] = {}
    for page in pages:
        for code in dict.fromkeys(page.warnings):
            counts[code] = counts.get(code, 0) + 1
    return counts
