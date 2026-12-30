"""Checks every point of an answer against the passages it quotes (docs/rag-epu/PLAN.md R3).

Same rules as crawldataepu chatbot/tra_loi.py (`tim_nguyen_van`, `tim_trich`, `cac_so`,
`so_duoc_phep`, `kiem_tra`), pure (no DB, no model):

- a quote must be found word for word in the passage it names (punctuation, case and Vietnamese
  accents ignored); "…" joins several pieces, and a quote may join a heading with its line or the
  cells of one table row, provided every piece is there and in order;
- a quote of five words or more that names the wrong passage is looked up in the others;
- every number of a point must be in its quotes, in the header of a quoted passage (title,
  validity note, label) or in the question; years of the passage, list numbering and numbers of
  names found in the passage ("Điều 5", "Tiếng Anh 1") are allowed, as are the percentages of a
  quoted "(a1×4 + a2×6)/10" formula;
- a point must say something itself: "… như sau:" with nothing after it is refused;
- a link of a point must be in a quoted passage.

`check_points` returns the points that pass, each with the real text of its quotes, and the
errors to send back to the model for its one correction.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any

from app.services.rag.keywords import strip_accents

_WORD = re.compile(r"\w+")
_ELLIPSIS = re.compile(r"\.{3}|…")
_PIECE = re.compile(r"([^:|\n]+)([:|\n]?)")
_NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
_THOUSANDS = re.compile(r"\d{1,3}(?:[.,]\d{3})+")
_COHORT_NAME = re.compile(r"\b[DK]\d{2}\b")
_LINK = re.compile(r"https?://\S+")
_LIST_NUMBER = re.compile(r"(?:(?<=^)|(?<=\s))(\d{1,2})[.)]\s+(?=[^\W\d]|[\"'“])")
_NAMED_NUMBER = re.compile(r"\b[A-ZÀ-ỸĐ]\w*(?: [A-ZÀ-ỸĐ]\w*)* \d+\b")
_FORMULA_DIVISOR = re.compile(r"/\s*10\b")
_FORMULA_FACTOR = re.compile(r"[×x*]\s*(\d)\b")

_NUMBER_WORDS = ("một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín", "mười")
NUMBER_WORDS = {word: float(n) for n, word in enumerate(_NUMBER_WORDS, 1)}
# A quote of this many words that names the wrong passage is looked for in the others.
MISNUMBERED_QUOTE_WORDS = 5
SHORTEST_QUOTE_WORDS = 3


@dataclass(frozen=True)
class Evidence:
    passage: int  # 1-based number of the passage in the prompt
    quote: str  # the text as it really is in the passage


@dataclass(frozen=True)
class CheckedPoint:
    text: str
    evidence: list[Evidence]


def _words(text: str) -> tuple[str, list[tuple[str, int, int]]]:
    text = unicodedata.normalize("NFC", text)
    return text, [(strip_accents(m[0]).lower(), m.start(), m.end()) for m in _WORD.finditer(text)]


def _find(needle: list[str], haystack: list[str]) -> int | None:
    size = len(needle)
    return next(
        (i for i in range(len(haystack) - size + 1) if haystack[i : i + size] == needle), None
    )


def find_exact(quote: str, passage: str) -> str | None:
    """The passage text matching the quote (accents, case and punctuation ignored), or None."""
    passage, words = _words(passage)
    plain = [w[0] for w in words]
    found: list[str] = []
    for piece in _ELLIPSIS.split(quote):
        needle = [w[0] for w in _words(piece)[1]]
        if not needle:
            continue
        i = _find(needle, plain)
        if i is None or len(needle) < SHORTEST_QUOTE_WORDS:
            return None
        found.append(passage[words[i][1] : words[i + len(needle) - 1][2]])
    return " … ".join(found) or None


def find_quote(quote: str, passage: str) -> str | None:
    """`find_exact`, or the pieces of a heading + line or one table row found in order."""
    exact = find_exact(quote, passage)
    if exact or len(_words(quote)[1]) < 4:
        return exact
    passage = unicodedata.normalize("NFC", passage)
    position, found = 0, []
    for match in _PIECE.finditer(quote):
        needle = [w[0] for w in _words(match[1])[1]]
        if not needle:
            continue
        words = _words(passage[position:])[1]
        i = _find(needle, [w[0] for w in words])
        # A short piece must sit on the same line as the piece before it.
        if i is None or (
            len(needle) < SHORTEST_QUOTE_WORDS
            and (not found or "\n" in passage[position : position + words[i][1]])
        ):
            return None
        found.append(passage[position + words[i][1] : position + words[i + len(needle) - 1][2]])
        position += words[i + len(needle) - 1][2]
    return " … ".join(found) or None


def numbers_in(text: str, *, with_words: bool = False) -> set[float]:
    """Numbers of a text ("1.500.000" is one number, "3,5" is 3.5); cohort names are not."""
    text = _COHORT_NAME.sub(" ", text)
    found: set[float] = set()
    for raw in _NUMBER.findall(text):
        if _THOUSANDS.fullmatch(raw):
            found.add(float(re.sub("[.,]", "", raw)))
        elif len(re.findall("[.,]", raw)) <= 1:
            found.add(float(raw.replace(",", ".")))
        else:
            found |= {float(part) for part in re.split("[.,]", raw)}
    if with_words:
        found |= {NUMBER_WORDS[w] for w in _WORD.findall(text.lower()) if w in NUMBER_WORDS}
    return found


def drop_list_numbers(text: str) -> str:
    """Removes "1. … 2. … 3. …" numbering (counted from 1): it is not data."""
    marks = list(_LIST_NUMBER.finditer(text))
    if len(marks) < 2 or [int(m[1]) for m in marks] != list(range(1, len(marks) + 1)):
        return text
    for mark in reversed(marks):
        text = text[: mark.start()] + text[mark.end() :]
    return text


def allowed_numbers(passage: str, quote: str) -> set[float]:
    """Numbers of the quote, of the passage header and its years, and formula percentages."""
    header = passage.split("\n\n", 1)[0]
    allowed = (
        numbers_in(quote, with_words=True)
        | numbers_in(header, with_words=True)
        | {n for n in numbers_in(passage) if 1990 <= n <= 2100}
    )
    if _FORMULA_DIVISOR.search(quote):
        allowed |= {10 * float(f) for f in _FORMULA_FACTOR.findall(quote)}
    return allowed


def _as_points(raw: Any) -> list[dict[str, Any]]:
    """The model's points, malformed parts dropped (strict JSON should not have any)."""
    points = []
    for point in raw if isinstance(raw, list) else []:
        if not isinstance(point, dict):
            continue
        quotes = [
            q
            for q in point.get("quotes") or []
            if isinstance(q, dict)
            and isinstance(q.get("passage"), int)
            and isinstance(q.get("quote"), str)
        ]
        points.append({"text": str(point.get("text") or ""), "quotes": quotes})
    return points


def check_points(
    raw_points: Any, passages: list[str], question: str
) -> tuple[list[CheckedPoint], list[str]]:
    """The points whose quotes are real and whose numbers match, and the errors found."""
    good: list[CheckedPoint] = []
    errors: list[str] = []
    for point in _as_points(raw_points):
        evidence: list[Evidence] = []
        for item in point["quotes"]:
            number, quote = item["passage"], item["quote"]
            real = find_quote(quote, passages[number - 1]) if 1 <= number <= len(passages) else None
            if not real and len(quote.split()) >= MISNUMBERED_QUOTE_WORDS:
                # Right quote, wrong passage number: take the passage that really holds it.
                for other, passage in enumerate(passages, 1):
                    if real := find_quote(quote, passage):
                        number = other
                        break
            if real:
                evidence.append(Evidence(number, real))
            else:
                errors.append(f'Không có nguyên văn "{quote[:150]}" trong ĐOẠN {item["passage"]}.')
        text = point["text"].strip()
        if not evidence:
            errors.append(f'Ý "{text[:100]}" không có trích dẫn hợp lệ.')
            continue
        if text.endswith(":"):
            errors.append(
                f'Ý "{text[:100]}" chỉ là câu dẫn. Bỏ câu dẫn và viết ngay nội dung cụ thể '
                "(từng mức, từng trường hợp, con số) thành các ý có trích dẫn."
            )
            continue
        quoted = " ".join(passages[e.passage - 1] for e in evidence)
        links = [link.rstrip(".,;)") for link in _LINK.findall(text)]
        if any(link not in quoted for link in links):
            errors.append(f'Ý "{text[:100]}" có đường link không nằm trong đoạn được trích.')
            continue
        plain = drop_list_numbers(_LINK.sub(" ", text))
        # Numbers belonging to a name ("Tiếng Anh 1", "Điều 5") are fine if the name is quoted.
        plain = _NAMED_NUMBER.sub(
            lambda m, quoted=quoted: " " if re.search(re.escape(m[0]) + r"\b", quoted) else m[0],
            plain,
        )
        allowed = set().union(
            *(allowed_numbers(passages[e.passage - 1], e.quote) for e in evidence)
        )
        strange = numbers_in(plain) - numbers_in(question, with_words=True) - allowed
        if strange:
            listed = ", ".join(f"{n:g}" for n in sorted(strange))
            errors.append(
                f'Ý "{text[:100]}" có số không nằm trong câu trích (hãy trích cả dòng chứa số '
                f"đó, hoặc sửa số): {listed}."
            )
            continue
        good.append(CheckedPoint(text, evidence))
    return good, errors
