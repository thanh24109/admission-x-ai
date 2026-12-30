"""JPG/PNG: Tesseract reads the picture on this machine (AUTO), or Gemini does (VLM).

Gemini reads infographics and photographed tables better; Tesseract costs nothing. The image is
first opened with Pillow to check that it is a real, readable picture.
"""

from __future__ import annotations

import io

from PIL import Image, UnidentifiedImageError

from app.ai.ingestion import ocr
from app.ai.ingestion.epu_chunks import clean_page
from app.ai.ingestion.models import (
    WARN_NEEDS_VLM,
    WARN_OCR_LOW_CONFIDENCE,
    ExtractionPlan,
    PageResult,
)
from app.db.models import PageKind, PageMethod, PageStatus


class UnreadableImage(ValueError):
    pass


def inspect_image(data: bytes) -> tuple[int, int]:
    """(width, height) of the picture; UnreadableImage when Pillow cannot decode it."""
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.verify()
        with Image.open(io.BytesIO(data)) as image:
            return image.size
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise UnreadableImage(str(type(exc).__name__)) from exc


def extract_image(data: bytes, plan: ExtractionPlan) -> PageResult:
    inspect_image(data)
    if plan.uses_vlm(1):
        return PageResult(
            1, PageKind.IMAGE, PageMethod.NONE, PageStatus.NEEDS_VLM, warnings=[WARN_NEEDS_VLM]
        )
    from app.ai.ingestion.pdf import lines_text

    with Image.open(io.BytesIO(data)) as image:
        read = ocr.read_image(image.convert("RGB"))
    cleaned = clean_page(read.text, ocr=True)
    body = lines_text(cleaned.text)
    original = read.text.strip()
    return PageResult(
        1,
        PageKind.IMAGE,
        PageMethod.TESSERACT,
        PageStatus.EXTRACTED if body else PageStatus.SKIPPED,
        markdown=body,
        warnings=[WARN_OCR_LOW_CONFIDENCE] if read.confidence < ocr.LOW_CONFIDENCE else [],
        confidence=read.confidence,
        original_text=original if original and original != body else None,
        dropped_lines=len(cleaned.dropped),
    )
