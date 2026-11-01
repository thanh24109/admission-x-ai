"""JPG/PNG (architecture doc §3.3): only Gemini can read an infographic (Task 3).

Here the image is only opened with Pillow to check that it is a real, readable picture.
"""

from __future__ import annotations

import io

from PIL import Image, UnidentifiedImageError

from app.ai.ingestion.models import (
    WARN_NEEDS_VLM,
    WARN_VLM_NOT_SELECTED,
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
    if plan.uses_vlm(1, parser_can_read=False):
        return PageResult(
            1, PageKind.IMAGE, PageMethod.NONE, PageStatus.NEEDS_VLM, warnings=[WARN_NEEDS_VLM]
        )
    return PageResult(
        1, PageKind.IMAGE, PageMethod.NONE, PageStatus.SKIPPED, warnings=[WARN_VLM_NOT_SELECTED]
    )
