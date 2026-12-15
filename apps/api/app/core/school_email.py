"""School addresses from Vietnamese names: "Nguyễn Văn An" -> annv@epu.edu.vn.

Given name (last word) followed by the initials of the other words. When the address is taken the
next one gets a number: annv2, annv3...
"""

from __future__ import annotations

import re
from collections.abc import Collection

from app.core.slug import remove_accents

SCHOOL_EMAIL_DOMAIN = "epu.edu.vn"


def email_local_part(full_name: str) -> str:
    """ "Nguyễn Văn An" -> "annv"; empty when the name has no usable letters."""
    words = re.sub(r"[^a-z0-9\s]", "", remove_accents(full_name).lower()).split()
    if not words:
        return ""
    return words[-1] + "".join(word[0] for word in words[:-1])


def next_free_email(local_part: str, taken: Collection[str]) -> str:
    """First of annv@, annv2@, annv3@... not in `taken` (lowercase addresses)."""
    number = 1
    while True:
        suffix = "" if number == 1 else str(number)
        email = f"{local_part}{suffix}@{SCHOOL_EMAIL_DOMAIN}"
        if email not in taken:
            return email
        number += 1
