"""PDF, page by page (architecture doc §3.1).

`check_page` classifies a page without extracting it (readable text, text with large pictures,
broken text layer, scan, empty): the pre-check shown to the ADMIN before extraction.
`extract_page` follows the plan the ADMIN chose: a page goes to Gemini (`needs_vlm`, read in
Task 3) when the plan says so, otherwise a readable page is converted here with PyMuPDF (tables
with `find_tables` as Markdown tables, the rest as paragraphs in reading order, "Chương"/"Điều"
lines as headings) and a page only Gemini could read is skipped with a warning. A broken text
layer is never kept. There is no OCR engine.
"""

from __future__ import annotations

import re

import pymupdf

from app.ai.ingestion.models import (
    WARN_IMAGES_NOT_READ,
    WARN_NEEDS_VLM,
    WARN_TABLE_SHAPE,
    WARN_UNREADABLE_TEXT_LAYER,
    WARN_VLM_NOT_SELECTED,
    ExtractionPlan,
    PageCategory,
    PageCheck,
    PageResult,
)
from app.ai.ingestion.text_quality import is_readable_vietnamese
from app.ai.rag.extraction.layout import is_box_overlapping, normalize_whitespace
from app.db.models import PageKind, PageMethod, PageStatus

MIN_TEXT_CHARS = 50
# Share of the page covered by pictures above which a text page is flagged for the reviewer.
IMAGE_COVERAGE_WARNING = 0.25

_CHAPTER = re.compile(r"^(chương|phần)\s+[\divxlc]+\b", re.IGNORECASE)
_ARTICLE = re.compile(r"^(điều\s+\d+[a-zđ]?\s*[.:])\s*", re.IGNORECASE)
# An "Điều N. …" block longer than this is the article's body, not its title.
MAX_HEADING_CHARS = 160


class PdfSource:
    """An opened PDF; the worker calls `extract_page` once per page."""

    def __init__(self, data: bytes) -> None:
        self._doc = pymupdf.open(stream=data, filetype="pdf")
        self.page_count = self._doc.page_count

    def close(self) -> None:
        self._doc.close()

    def check_page(self, page_no: int) -> PageCheck:
        page = self._doc[page_no - 1]
        text = page.get_text().strip()
        if len(text) < MIN_TEXT_CHARS:
            category = PageCategory.SCAN if page.get_images() else PageCategory.EMPTY
        elif not is_readable_vietnamese(text):
            category = PageCategory.UNREADABLE
        elif _image_coverage(page) > IMAGE_COVERAGE_WARNING:
            category = PageCategory.TEXT_WITH_IMAGES
        else:
            category = PageCategory.TEXT
        return PageCheck(page_no, category)

    def extract_page(self, page_no: int, plan: ExtractionPlan) -> PageResult:
        category = self.check_page(page_no).category
        if category == PageCategory.EMPTY:
            return PageResult(page_no, PageKind.EMPTY, PageMethod.NONE, PageStatus.SKIPPED)
        kind = PageKind.TEXT if category.parser_can_read else PageKind.SCAN
        warnings = [WARN_UNREADABLE_TEXT_LAYER] if category == PageCategory.UNREADABLE else []
        if plan.uses_vlm(page_no, parser_can_read=category.parser_can_read):
            return PageResult(
                page_no,
                kind,
                PageMethod.NONE,
                PageStatus.NEEDS_VLM,
                warnings=[*warnings, WARN_NEEDS_VLM],
            )
        if not category.parser_can_read:
            # Only Gemini could read it and the plan does not send it there.
            return PageResult(
                page_no,
                kind,
                PageMethod.NONE,
                PageStatus.SKIPPED,
                warnings=[*warnings, WARN_VLM_NOT_SELECTED],
            )
        markdown = _page_markdown(self._doc[page_no - 1], warnings)
        if category == PageCategory.TEXT_WITH_IMAGES:
            warnings.append(WARN_IMAGES_NOT_READ)
        return PageResult(
            page_no,
            PageKind.TEXT,
            PageMethod.PYMUPDF,
            PageStatus.EXTRACTED,
            markdown=markdown,
            warnings=warnings,
        )


def render_page(data: bytes, page_no: int, dpi: int) -> bytes:
    """PNG of one page, for Gemini (architecture doc §3: "render ảnh từng trang")."""
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        return doc[page_no - 1].get_pixmap(dpi=dpi).tobytes("png")


def page_count(data: bytes) -> int:
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        return doc.page_count


def _image_coverage(page: pymupdf.Page) -> float:
    area = page.rect.width * page.rect.height
    if not area:
        return 0.0
    covered = 0.0
    for info in page.get_image_info():
        rect = pymupdf.Rect(info["bbox"]) & page.rect
        covered += rect.width * rect.height
    return min(covered / area, 1.0)


def _paragraph(text: str) -> str:
    # Lines of a block are soft line wraps of one paragraph.
    paragraph = " ".join(line for line in normalize_whitespace(text).splitlines() if line)
    if _CHAPTER.match(paragraph):
        return f"## {paragraph}"
    article = _ARTICLE.match(paragraph)
    if article:
        if len(paragraph) <= MAX_HEADING_CHARS:
            return f"### {paragraph}"
        return f"**{article.group(1)}** {paragraph[article.end() :]}"
    return paragraph


def _page_markdown(page: pymupdf.Page, warnings: list[str]) -> str:
    items: list[tuple[float, float, str]] = []
    table_boxes: list[list[float]] = []
    for table in page.find_tables().tables:
        rows = table.extract()
        if not rows:
            continue
        if any(cell is None for row in rows for cell in row):
            warnings.append(WARN_TABLE_SHAPE)
        table_boxes.append(list(table.bbox))
        items.append((table.bbox[1], table.bbox[0], table.to_markdown(clean=False).strip()))
    for x0, y0, x1, y1, text, _no, block_type in page.get_text("blocks", sort=True):
        if block_type != 0 or not text.strip():
            continue
        if any(is_box_overlapping([x0, y0, x1, y1], box) for box in table_boxes):
            continue
        items.append((y0, x0, _paragraph(text)))
    items.sort(key=lambda item: (item[0], item[1]))
    return "\n\n".join(markdown for _y, _x, markdown in items if markdown)
