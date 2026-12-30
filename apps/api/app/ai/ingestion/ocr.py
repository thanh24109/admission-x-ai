"""Tesseract OCR on this machine, the way crawldataepu read the scanned corpus (extract_pdf.py).

A PDF page is read from its text layer when that layer is good Vietnamese; otherwise it is
rendered at 300 dpi and read by Tesseract 5 with the Vietnamese model of tessdata_fast
(`tessdata/vie.traineddata`). Nothing leaves the machine and no key is needed. `tesserocr`
bundles Tesseract, so there is nothing else to install.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

TESSDATA = Path(__file__).with_name("tessdata")
LANGUAGE = "vie"
DPI = 300
# Mean confidence under which the reviewer is told to compare the page with the original.
LOW_CONFIDENCE = 80
# Upstream thresholds: good Vietnamese has 15–25 % letters with a Vietnamese mark, a text layer
# made by OCR in another language 0–5 %.
MIN_GOOD_CHARS = 100
MIN_VIETNAMESE_RATIO = 0.08

_VIETNAMESE = re.compile(r"[ăđơưĂĐƠƯ\u1EA0-\u1EF9]")


class OcrUnavailable(RuntimeError):
    """tesserocr is not installed or the Vietnamese model is missing."""


def vietnamese_ratio(text: str) -> float:
    letters = sum(char.isalpha() for char in text)
    return len(_VIETNAMESE.findall(text)) / letters if letters else 0.0


def has_good_text(text: str) -> bool:
    return len(text.strip()) > MIN_GOOD_CHARS and vietnamese_ratio(text) > MIN_VIETNAMESE_RATIO


@dataclass(frozen=True)
class OcrText:
    text: str
    confidence: int  # mean word confidence, 0–100


def read_image(image) -> OcrText:
    """OCR of a PIL image (a rendered page or an uploaded picture)."""
    try:
        import tesserocr
    except ImportError as exc:  # pragma: no cover - declared in pyproject
        raise OcrUnavailable("tesserocr is not installed") from exc
    if not (TESSDATA / f"{LANGUAGE}.traineddata").exists():
        raise OcrUnavailable(f"missing {LANGUAGE}.traineddata")
    with tesserocr.PyTessBaseAPI(path=str(TESSDATA), lang=LANGUAGE) as api:
        api.SetImage(image)
        api.SetSourceResolution(DPI)
        return OcrText(api.GetUTF8Text(), int(api.MeanTextConf()))
