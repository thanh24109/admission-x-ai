"""PDF, page by page (architecture doc §3.1).

A page with a readable Vietnamese text layer is converted here with PyMuPDF: tables with
`find_tables` (Markdown tables), the rest as paragraphs in reading order, "Chương"/"Điều" lines as
headings. A scanned page, or one whose text layer is broken, is marked `needs_vlm`: Gemini reads
it (Task 3). There is no OCR engine.
"""

from __future__ import annotations

import re

import pymupdf

from app.ai.ingestion.models import (
    WARN_IMAGES_NOT_READ,
    WARN_NEEDS_VLM,
    WARN_TABLE_SHAPE,
    WARN_UNREADABLE_TEXT_LAYER,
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
    """An opened PDF; `extract_page` is called once per page by the worker."""

    def __init__(self, data: bytes) -> None:
        self._doc = pymupdf.open(stream=data, filetype="pdf")
        self.page_count = self._doc.page_count

    def close(self) -> None:
        self._doc.close()

    def extract_page(self, page_no: int) -> PageResult:
        page = self._doc[page_no - 1]
        text = page.get_text().strip()
        has_images = bool(page.get_images())
        if len(text) < MIN_TEXT_CHARS:
            if has_images:
                return _needs_vlm(page_no, [])
            return PageResult(page_no, PageKind.EMPTY, PageMethod.NONE, PageStatus.SKIPPED)
        if not is_readable_vietnamese(text):
            return _needs_vlm(page_no, [WARN_UNREADABLE_TEXT_LAYER])

        warnings: list[str] = []
        markdown = _page_markdown(page, warnings)
        if _image_coverage(page) > IMAGE_COVERAGE_WARNING:
            warnings.append(WARN_IMAGES_NOT_READ)
        return PageResult(
            page_no,
            PageKind.TEXT,
            PageMethod.PYMUPDF,
            PageStatus.EXTRACTED,
            markdown=markdown,
            warnings=warnings,
        )


def page_count(data: bytes) -> int:
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        return doc.page_count


def _needs_vlm(page_no: int, warnings: list[str]) -> PageResult:
    return PageResult(
        page_no,
        PageKind.SCAN,
        PageMethod.NONE,
        PageStatus.NEEDS_VLM,
        warnings=[*warnings, WARN_NEEDS_VLM],
    )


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
