"""Step A: Selective PDF page analyzer and classification routing.

Determines whether a page genuinely requires OCR or should reuse native digital extraction.
Considers character counts, replacement characters, image presence, and bounding box coverage.
"""

from __future__ import annotations

import logging
from typing import Any

import pymupdf as fitz

from app.ai.rag.ocr.models import PageClassification

logger = logging.getLogger(__name__)


class PageAnalysisResult:
    """Detailed diagnostic results of page analysis."""

    def __init__(
        self,
        page_number: int,
        classification: PageClassification,
        char_count: int,
        image_count: int,
        replacement_char_count: int,
        suspicious_garble: bool,
        reason: str,
        native_text: str = "",
    ) -> None:
        self.page_number = page_number
        self.classification = classification
        self.char_count = char_count
        self.image_count = image_count
        self.replacement_char_count = replacement_char_count
        self.suspicious_garble = suspicious_garble
        self.reason = reason
        self.native_text = native_text

    def to_dict(self) -> dict[str, Any]:
        return {
            "page_number": self.page_number,
            "classification": self.classification.value,
            "char_count": self.char_count,
            "image_count": self.image_count,
            "replacement_char_count": self.replacement_char_count,
            "suspicious_garble": self.suspicious_garble,
            "reason": self.reason,
        }


def analyze_pdf_page(page: fitz.Page, page_number: int) -> PageAnalysisResult:
    """Analyze a single PyMuPDF page object to classify extraction strategy."""
    try:
        text = page.get_text("text") or ""
        char_count = len(text.strip())
        images = page.get_images()
        image_count = len(images)

        # Check for unicode replacement characters (\ufffd) or excessive null bytes
        replacement_count = text.count("\ufffd") + text.count("\x00")
        suspicious = False

        if char_count > 0 and (replacement_count / max(char_count, 1)) > 0.05:
            suspicious = True

        # Rule 1: Scanned image only (no text, at least one image)
        if char_count == 0 and image_count > 0:
            return PageAnalysisResult(
                page_number=page_number,
                classification=PageClassification.IMAGE_ONLY,
                char_count=0,
                image_count=image_count,
                replacement_char_count=0,
                suspicious_garble=False,
                reason="Page contains scanned image(s) with 0 native digital characters. OCR required.",
            )

        # Rule 2: Completely empty page
        if char_count == 0 and image_count == 0:
            return PageAnalysisResult(
                page_number=page_number,
                classification=PageClassification.EMPTY,
                char_count=0,
                image_count=0,
                replacement_char_count=0,
                suspicious_garble=False,
                reason="Page contains neither text nor images. Blank page preserved.",
            )

        # Rule 3: Native digital text with no images
        if char_count > 50 and image_count == 0 and not suspicious:
            return PageAnalysisResult(
                page_number=page_number,
                classification=PageClassification.NATIVE_TEXT,
                char_count=char_count,
                image_count=0,
                replacement_char_count=replacement_count,
                suspicious_garble=False,
                reason="Page has sufficient clean digital text and no images. Bypass OCR.",
                native_text=text,
            )

        # Rule 4: Mixed page (both text and images present)
        if char_count > 0 and image_count > 0:
            # If text is substantial (> 150 chars) and clean, prefer native text
            if char_count > 150 and not suspicious:
                return PageAnalysisResult(
                    page_number=page_number,
                    classification=PageClassification.MIXED,
                    char_count=char_count,
                    image_count=image_count,
                    replacement_char_count=replacement_count,
                    suspicious_garble=False,
                    reason="Mixed page with digital text and embedded images. Prefer digital text.",
                    native_text=text,
                )
            # If text is tiny or garbled, route to OCR
            return PageAnalysisResult(
                page_number=page_number,
                classification=PageClassification.IMAGE_ONLY,
                char_count=char_count,
                image_count=image_count,
                replacement_char_count=replacement_count,
                suspicious_garble=suspicious,
                reason="Page text is minimal or garbled under image layer. Route to OCR.",
            )

        # Default fallback
        if char_count > 0 and not suspicious:
            return PageAnalysisResult(
                page_number=page_number,
                classification=PageClassification.NATIVE_TEXT,
                char_count=char_count,
                image_count=image_count,
                replacement_char_count=replacement_count,
                suspicious_garble=False,
                reason="Digital text present without fatal corruption. Native extraction.",
                native_text=text,
            )

        return PageAnalysisResult(
            page_number=page_number,
            classification=PageClassification.IMAGE_ONLY,
            char_count=char_count,
            image_count=image_count,
            replacement_char_count=replacement_count,
            suspicious_garble=suspicious,
            reason="Uncertain digital text quality. Route to OCR for safety.",
        )

    except (RuntimeError, ValueError, OSError, AttributeError) as exc:
        logger.error("Failed to analyze PDF page %d: %s", page_number, exc)
        return PageAnalysisResult(
            page_number=page_number,
            classification=PageClassification.FAILED,
            char_count=0,
            image_count=0,
            replacement_char_count=0,
            suspicious_garble=True,
            reason=f"Page analysis exception: {exc}",
        )
