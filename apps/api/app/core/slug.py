"""URL slugs from Vietnamese text: "Học phí & học bổng" -> "hoc-phi-hoc-bong".

Mirrors slugifyVietnamese in apps/web/src/lib/vietnameseText.ts so the slug previewed in the
form is the one the API stores.
"""

from __future__ import annotations

import re
import unicodedata

SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SLUG_MAX_LENGTH = 80


def remove_accents(value: str) -> str:
    """Strip Vietnamese diacritics; đ/Đ have no decomposition and are mapped by hand."""
    decomposed = unicodedata.normalize("NFD", value.replace("đ", "d").replace("Đ", "D"))
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def slugify(value: str) -> str:
    """Lowercase ASCII words joined by "-"; empty when nothing usable is left."""
    ascii_text = remove_accents(value).lower()
    words = re.sub(r"[^a-z0-9]+", " ", ascii_text).split()
    slug = "-".join(words)
    if len(slug) > SLUG_MAX_LENGTH:
        slug = slug[:SLUG_MAX_LENGTH].rsplit("-", 1)[0] or slug[:SLUG_MAX_LENGTH]
    return slug.strip("-")
