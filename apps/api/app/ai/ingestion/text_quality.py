"""Is a PDF text layer real Vietnamese text?

Some school PDFs carry an old OCR text layer with broken encoding ("TRUoNG BAI HOC BIEN LITe"
for "TRƯỜNG ĐẠI HỌC ĐIỆN LỰC"). On the sample corpus, readable pages have 18–33 % of letters
with a Vietnamese diacritic or letter (ă â đ ê ô ơ ư), broken ones 0 % (docs/ingestion/
01-audit.md). Such pages are read again by Gemini instead of trusting their text layer.
"""

from __future__ import annotations

import unicodedata

MIN_LETTERS = 40
MIN_VIETNAMESE_RATIO = 0.05

_VIETNAMESE_LETTERS = frozenset("ăâđêôơưĂÂĐÊÔƠƯ")


def vietnamese_ratio(text: str) -> float:
    """Share of letters that carry a Vietnamese diacritic or are a Vietnamese-only letter."""
    letters = [char for char in text if char.isalpha()]
    if not letters:
        return 0.0
    marked = 0
    for char in letters:
        if char in _VIETNAMESE_LETTERS:
            marked += 1
            continue
        decomposed = unicodedata.normalize("NFD", char)
        if any(unicodedata.category(part) == "Mn" for part in decomposed[1:]):
            marked += 1
    return marked / len(letters)


def is_readable_vietnamese(text: str) -> bool:
    """False for a text layer that is clearly broken. Short texts are given the benefit of doubt."""
    letters = sum(1 for char in text if char.isalpha())
    if letters < MIN_LETTERS:
        return True
    return vietnamese_ratio(text) >= MIN_VIETNAMESE_RATIO
