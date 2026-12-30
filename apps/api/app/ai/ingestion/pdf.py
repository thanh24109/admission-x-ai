"""PDF, page by page, the way crawldataepu read the EPU corpus (extract_pdf.py, xu_ly_file.py).

`check_page` classifies a page without extracting it (readable text, text with large pictures,
broken text layer, scan, empty): the pre-check shown to the ADMIN before extraction.

`extract_page` follows the plan the ADMIN chose. A page the plan sends to Gemini is left
`needs_vlm` (read by the vlm stage). Otherwise the text layer is used when it is good Vietnamese;
a scan or a broken layer is rendered at 300 dpi and read by Tesseract on this machine
(`app.ai.ingestion.ocr`). Either way the text is corrected by the corpus rules
(`epu_chunks.clean_page`: OCR errors with one reading, stamp and signature lines of a scan) and
kept as lines; the structure (Chương, Điều, steps, forms) is recognised when the reviewed text
is cut into chunks, not here.
"""

from __future__ import annotations

import re

import pymupdf

from app.ai.ingestion import ocr
from app.ai.ingestion.epu_chunks import clean_page
from app.ai.ingestion.models import (
    WARN_IMAGES_NOT_READ,
    WARN_LITTLE_TEXT,
    WARN_NEEDS_VLM,
    WARN_OCR_LOW_CONFIDENCE,
    WARN_UNREADABLE_TEXT_LAYER,
    ExtractionPlan,
    PageCategory,
    PageCheck,
    PageResult,
)
from app.ai.ingestion.text_quality import is_readable_vietnamese
from app.db.models import PageKind, PageMethod, PageStatus

MIN_TEXT_CHARS = 50
# Share of the page covered by pictures above which a text page is flagged for the reviewer.
IMAGE_COVERAGE_WARNING = 0.25
# A page with fewer letters than this is flagged (upstream: "Trang có rất ít chữ").
LITTLE_TEXT_LETTERS = 60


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
        page = self._doc[page_no - 1]
        if plan.uses_vlm(page_no):
            category = self.check_page(page_no).category
            kind = PageKind.TEXT if category.parser_can_read else PageKind.SCAN
            warnings = [WARN_UNREADABLE_TEXT_LAYER] if category == PageCategory.UNREADABLE else []
            return PageResult(
                page_no,
                kind,
                PageMethod.NONE,
                PageStatus.NEEDS_VLM,
                warnings=[*warnings, WARN_NEEDS_VLM],
            )
        text = page.get_text(sort=True)
        warnings: list[str] = []
        confidence: int | None = None
        if ocr.has_good_text(text):
            method, kind = PageMethod.PYMUPDF, PageKind.TEXT
            if _image_coverage(page) > IMAGE_COVERAGE_WARNING:
                warnings.append(WARN_IMAGES_NOT_READ)
        else:
            pix = page.get_pixmap(dpi=ocr.DPI)
            if _is_blank(pix):
                return PageResult(page_no, PageKind.EMPTY, PageMethod.NONE, PageStatus.SKIPPED)
            if not page.get_images() and text.strip() and ocr.vietnamese_ratio(text) > 0.08:
                method, kind = PageMethod.PYMUPDF, PageKind.TEXT  # a short page of good text
            else:
                from PIL import Image

                if text.strip() and not is_readable_vietnamese(text):
                    warnings.append(WARN_UNREADABLE_TEXT_LAYER)
                image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                read = ocr.read_image(image)
                text, confidence = read.text, read.confidence
                method, kind = PageMethod.TESSERACT, PageKind.SCAN
                if confidence < ocr.LOW_CONFIDENCE:
                    warnings.append(WARN_OCR_LOW_CONFIDENCE)
        return _result(page_no, kind, method, text, warnings, confidence)


def _result(
    page_no: int,
    kind: PageKind,
    method: PageMethod,
    text: str,
    warnings: list[str],
    confidence: int | None,
) -> PageResult:
    scanned = method == PageMethod.TESSERACT
    cleaned = clean_page(text, ocr=scanned)
    body = lines_text(cleaned.text)
    if len(re.sub(r"\W", "", body)) < LITTLE_TEXT_LETTERS:
        warnings.append(WARN_LITTLE_TEXT)
    original = text.strip() if scanned else None
    return PageResult(
        page_no,
        kind,
        method,
        PageStatus.EXTRACTED if body else PageStatus.SKIPPED,
        markdown=body,
        warnings=warnings,
        confidence=confidence,
        original_text=original if original and original != body else None,
        dropped_lines=len(cleaned.dropped),
    )


def lines_text(text: str) -> str:
    """Alignment spaces collapsed; line breaks (and blank lines) kept for the chunker."""
    return "\n".join(re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")).strip()


def render_page(data: bytes, page_no: int, dpi: int) -> bytes:
    """PNG of one page, for Gemini (architecture doc §3: "render ảnh từng trang")."""
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        return doc[page_no - 1].get_pixmap(dpi=dpi).tobytes("png")


def page_count(data: bytes) -> int:
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        return doc.page_count


def _is_blank(pix: pymupdf.Pixmap) -> bool:
    return min(pix.samples_mv[::97]) > 200


def _image_coverage(page: pymupdf.Page) -> float:
    area = page.rect.width * page.rect.height
    if not area:
        return 0.0
    covered = 0.0
    for info in page.get_image_info():
        rect = pymupdf.Rect(info["bbox"]) & page.rect
        covered += rect.width * rect.height
    return min(covered / area, 1.0)
