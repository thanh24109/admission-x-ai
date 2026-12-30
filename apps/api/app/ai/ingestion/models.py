"""Results of the extraction router: one `PageResult` per page (a DOCX or an image is page 1).

The ADMIN picks how a document is extracted (`ExtractionPlan`), after a pre-check of its pages
(`PageCheck`) that only classifies them and suggests a mode.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum

from app.db.models import PageKind, PageMethod, PageStatus

# Warning codes stored on document_pages.warnings / document_versions.warnings and shown to the
# ADMIN during the extraction review (HITL 1). Codes only, never document text.
WARN_UNREADABLE_TEXT_LAYER = "unreadable_text_layer"  # text layer present but not Vietnamese
WARN_IMAGES_NOT_READ = "images_not_read"  # a text page also has pictures that were not read
WARN_TABLE_SHAPE = "table_shape_irregular"  # rows with different column counts
WARN_MERGED_CELLS = "merged_cells"  # DOCX table with merged cells: check the Markdown table
WARN_EMBEDDED_IMAGES = "embedded_images"  # DOCX with pictures that were not read
WARN_NEEDS_VLM = "needs_vlm"  # Gemini reads this page (Task 3)
WARN_VLM_NOT_SELECTED = "vlm_not_selected"  # only Gemini could read it, but it was not chosen
WARN_VLM_UNCLEAR = "vlm_unclear_text"  # Gemini could not read some text ([?] in the draft)
WARN_VLM_NO_TEXT = "vlm_no_text"  # Gemini found no text on the page
WARN_VLM_FAILED = "vlm_failed"  # Gemini could not read the page (bad output, refused)
WARN_OCR_LOW_CONFIDENCE = "ocr_low_confidence"  # Tesseract was unsure: compare with the original
WARN_LITTLE_TEXT = "little_text"  # a page with almost no text (a picture, a stamp)


class ExtractionMode(StrEnum):
    """How the ADMIN asked to extract a document (docs/ingestion/01-audit.md §6)."""

    # On this machine: the text layer when it is good, Tesseract OCR otherwise (no Gemini).
    AUTO = "auto"
    # Older jobs only (before Tesseract): runs as AUTO.
    PARSER_ONLY = "parser_only"
    # Gemini for the pages the ADMIN lists, AUTO for the others.
    BY_PAGE = "by_page"
    # JPG/PNG: Gemini (VLM) reads the whole image instead of Tesseract.
    VLM = "vlm"


@dataclass(frozen=True)
class ExtractionPlan:
    mode: ExtractionMode = ExtractionMode.AUTO
    vlm_pages: frozenset[int] = frozenset()

    def uses_vlm(self, page_no: int) -> bool:
        """Whether Gemini reads this page under the plan (otherwise text layer or Tesseract)."""
        if self.mode == ExtractionMode.VLM:
            return True
        if self.mode == ExtractionMode.BY_PAGE:
            return page_no in self.vlm_pages
        return False


class PageCategory(StrEnum):
    """Outcome of the pre-check of a page (no extraction yet)."""

    TEXT = "text"  # readable Vietnamese text layer
    TEXT_WITH_IMAGES = "text_with_images"  # readable text, but pictures cover a large part
    UNREADABLE = "unreadable"  # a text layer that is broken (old OCR, bad encoding)
    SCAN = "scan"  # no text layer, only pictures
    EMPTY = "empty"
    IMAGE = "image"  # a JPG/PNG file
    DOCUMENT = "document"  # a DOCX file (no pages)

    @property
    def parser_can_read(self) -> bool:
        return self in (PageCategory.TEXT, PageCategory.TEXT_WITH_IMAGES, PageCategory.DOCUMENT)

    @property
    def needs_vlm(self) -> bool:
        """Only Gemini can read it (empty pages need nothing)."""
        return self in (PageCategory.UNREADABLE, PageCategory.SCAN, PageCategory.IMAGE)


@dataclass(frozen=True)
class PageCheck:
    page_no: int
    category: PageCategory


@dataclass
class PageResult:
    page_no: int
    kind: PageKind
    method: PageMethod
    status: PageStatus
    markdown: str = ""
    model: str | None = None
    warnings: list[str] = field(default_factory=list)
    # Tesseract pages: mean confidence, and the OCR text before correction when it changed.
    confidence: int | None = None
    original_text: str | None = None
    dropped_lines: int = 0  # stamp/signature lines removed from a scan

    @property
    def char_count(self) -> int:
        return len(self.markdown)
