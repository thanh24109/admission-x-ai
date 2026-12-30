"""Markdown of a draft → the plain lines the EPU chunker reads (docs/ingestion/05-upload-pipeline.md).

The chunker ported from crawldataepu (`epu_text`) was written for OCR text: it knows one heading
form, a `## ` line, and labels of at most two levels joined by `LABEL_SEPARATOR`. Gemini (and an
ADMIN editing the draft) write full Markdown, so before cutting:

1. Headings keep their rank: a heading under another one becomes `## Parent > Child` (two
   levels at most, the label stays short). A numbered document is ranked by its numbering
   (I. → 1. → 2.4. → a)), because Gemini reads each page on its own and its `#` counts differ
   from page to page; a heading that is only a number is a page number, not a heading. A
   document without numbering is ranked by its `#` counts.
2. A line that is only bold text and starts with a number (`**1. Phương thức 1: …**`) is a
   sub-heading of the current heading.
3. No heading line is lost: unnumbered headings before the first numbered one (the document's
   title, "THÔNG TIN TUYỂN SINH NĂM 2026") become plain lines of the opening part, so they do
   not prefix every label; further down a heading without text of its own is the parent of
   what follows.
4. Bold/italic marks are removed; a `- ` bullet in front of a number goes (`- 1. Tên` → `1. Tên`).
5. Tables lose their ruler row and outer pipes (`| a | b |` → `a | b`, as DOCX tables are read).

Every rule needs Markdown syntax, so plain OCR, text-layer and DOCX lines pass through unchanged
(the corpus parity test of `tests/test_upload_chunking.py` checks it). Pure: no DB or IO.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass, replace
from typing import TYPE_CHECKING

if TYPE_CHECKING:  # pragma: no cover
    from app.ai.ingestion.epu_chunks import DraftPage

LABEL_SEPARATOR = " > "  # same as epu_chunks.LABEL_SEPARATOR
MAX_HEADING_CHARS = 160
MAX_PROMOTED_CHARS = 200  # a numbered text line long enough to be a heading with its sentence

_HEADING = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
_BOLD_LINE = re.compile(r"^\*\*(.+?)\*\*[:.]?$")
_NUMBERED = re.compile(
    r"^(?:\d+(?:\.\d+)*[.)]|[IVXLC]+[.)]|[a-zđ][.)]|Bước\s+\d+)\s", re.IGNORECASE
)
_BULLET_NUMBER = re.compile(r"^[-*+]\s+(?=(?:\d+(?:\.\d+)*[.)]|[IVXLC]+\.|[a-zđ]\))\s)")
_STAR_BULLET = re.compile(r"^[*+]\s+")
_ROMAN = re.compile(r"^[IVXLC]+[.)]\s")
_ARABIC = re.compile(r"^(\d{1,2}(?:\.\d{1,2})*)[.)]?\s")
_LETTER = re.compile(r"^[a-zđ][.)]\s")
_STEP = re.compile(r"^Bước\s+\d+", re.IGNORECASE)
_PAGE_NUMBER = re.compile(r"^(?:Trang\s*)?\d{1,3}$", re.IGNORECASE)
_TABLE_RULER = re.compile(r"^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?$")
_RULE = re.compile(r"^(?:-{3,}|\*{3,})$")
# Only `**`: underscores are the blanks of forms in OCR text.
_BOLD = re.compile(r"\*\*(.+?)\*\*")
_ITALIC = re.compile(r"(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\w*])")


@dataclass
class _Line:
    page: int
    text: str
    level: int = 0  # heading rank, 0 for text
    # May become a heading by its numbering: text of a Gemini page, not a list item (`- 1. …`)
    # nor a table row ("29. | 75803 | …").
    promotable: bool = False


def _inline(text: str) -> str:
    text = _BOLD.sub(r"\1", text)
    return _ITALIC.sub(r"\1", text)


def _table_row(text: str) -> str:
    cells = [cell.strip() for cell in text.strip().strip("|").split("|")]
    return " | ".join(cells)


def _classify(text: str, base_level: int) -> tuple[int, str]:
    """(heading rank or 0, text without Markdown) of one stripped line."""
    heading = _HEADING.match(text)
    if heading:
        return len(heading.group(1)), _inline(heading.group(2)).strip()
    bold = _BOLD_LINE.match(text)
    if bold and "**" not in bold.group(1):
        inner = _inline(bold.group(1)).strip()
        if _NUMBERED.match(inner) and len(inner) <= MAX_HEADING_CHARS:
            return base_level + 1, inner
    return 0, text


def _number_level(text: str) -> int | None:
    """Rank given by the numbering of a heading: I. → 1, 1. → 2, 2.4. → 3, a) → 5."""
    if _ROMAN.match(text):
        return 1
    if _STEP.match(text):
        return 2
    arabic = _ARABIC.match(text)
    if arabic:
        return 1 + len(arabic.group(1).split("."))
    if _LETTER.match(text):
        return 5
    return None


def _clean_text(text: str) -> str | None:
    """A text line without Markdown marks; None when the line only carried layout."""
    if _TABLE_RULER.match(text) and "-" in text:
        return None
    if _RULE.match(text):
        return None
    if text.startswith("|"):
        return _inline(_table_row(text))
    text = _BULLET_NUMBER.sub("", text)
    text = _STAR_BULLET.sub("- ", text)
    text = text.removeprefix("> ")
    return _inline(text)


def _is_markdown(page: DraftPage) -> bool:
    """A page written in Markdown: a `#` heading, `**bold**` or a table with its ruler row."""
    lines = [raw.strip() for raw in page.text.split("\n")]
    return any(
        _HEADING.match(line)
        or _BOLD.search(line)
        or (line.startswith("|") and _TABLE_RULER.match(line) and "-" in line)
        for line in lines
    )


def normalize_pages(pages: Sequence[DraftPage]) -> list[DraftPage]:
    """The pages with their Markdown turned into the chunker's form (unchanged without any)."""
    markdown = [_is_markdown(page) for page in pages]
    if not any(markdown):
        return list(pages)

    # Pass 1: classify every line; bold numbered lines rank under the last real heading.
    lines: list[_Line] = []
    base_level = 0
    for index, page in enumerate(pages):
        if not markdown[index]:
            # Plain text (OCR, text layer, DOCX) is left as it is, line by line.
            lines.extend(_Line(index, raw.strip()) for raw in page.text.split("\n"))
            continue
        for raw in page.text.split("\n"):
            text = raw.strip()
            if not text:
                lines.append(_Line(index, ""))
                continue
            level, cleaned = _classify(text, base_level)
            if level and _PAGE_NUMBER.match(cleaned):
                continue  # a page number read as a heading
            if level and _HEADING.match(text):
                base_level = level
            if level:
                lines.append(_Line(index, cleaned, level))
                continue
            plain = _clean_text(text)
            if plain is not None:
                promotable = page.vlm and not _BULLET_NUMBER.match(text) and "|" not in text
                lines.append(_Line(index, plain, promotable=promotable))

    # Pass 2: the rank of each heading. Gemini reads every page on its own and its `#` counts
    # differ from page to page, so a numbered document is ranked by its numbering.
    headings = [i for i, line in enumerate(lines) if line.level]
    numbers = {i: _number_level(lines[i].text) for i in headings}
    if any(numbers.values()):
        seen_number = False
        for i in headings:
            if numbers[i]:
                seen_number = True
                lines[i].level = numbers[i]
            elif not seen_number:
                lines[i] = _Line(lines[i].page, lines[i].text)  # title, opening part
            else:
                lines[i].level = 1  # "PHỤ LỤC", an unnumbered part
        _promote_numbered_lines(lines)
    else:
        _demote_top_headings(lines)

    # Pass 3: write headings as `## Parent > Child`, keeping the two nearest ranks.
    out: list[list[str]] = [[] for _ in pages]
    stack: list[tuple[int, str]] = []
    for line in lines:
        if not line.level:
            out[line.page].append(line.text)
            continue
        while stack and stack[-1][0] >= line.level:
            stack.pop()
        stack.append((line.level, line.text))
        label = LABEL_SEPARATOR.join(text for _, text in stack[-2:])
        out[line.page].append(f"## {label}")
    return [
        replace(page, text="\n".join(out[index]).strip()) if markdown[index] else page
        for index, page in enumerate(pages)
    ]


def _arabic(text: str) -> tuple[int, ...] | None:
    match = _ARABIC.match(text)
    return tuple(int(part) for part in match.group(1).split(".")) if match else None


def _promote_numbered_lines(lines: list[_Line]) -> None:
    """Numbered text lines that continue the numbering of the headings become headings.

    Gemini marks some headings and writes others as text ("2.4." is `###`, "2.1." is a
    paragraph). A text line of a Gemini page is promoted when it is the first child of the
    current heading ("1." → "1.1.") or the next one at a level of the current path
    ("1.2." → "2."); list items (`- 1.`) and table rows never are. Pages of the EPU corpus,
    whose `##` headings were written by crawldataepu, keep their own cut.
    """
    path: list[tuple[int, ...]] = []  # arabic numbers of the current headings, outer first
    for line in lines:
        number = _arabic(line.text)
        if line.level:
            if number is None:
                if line.level == 1:
                    path = []
                continue
        elif (
            number is None
            or not line.promotable
            or len(line.text) > MAX_PROMOTED_CHARS
            or not _continues(path, number)
        ):
            continue
        else:
            line.level = 1 + len(number)
        path = [p for p in path if len(p) < len(number)] + [number]


def _continues(path: list[tuple[int, ...]], number: tuple[int, ...]) -> bool:
    expected = {p[:-1] + (p[-1] + 1,) for p in path}
    if path:
        expected.add(path[-1] + (1,))
    else:
        expected.add((1,))
    return number in expected


def _demote_top_headings(lines: list[_Line]) -> None:
    """Unnumbered document: headings at the top with no text of their own become plain lines
    of the opening part, and so does the first heading when no later one ranks as high (the
    document's own title)."""
    first_content = next(
        (
            i
            for i, line in enumerate(lines)
            if line.level
            and any(nxt.text and not nxt.level for nxt in lines[i + 1 : _next_heading(lines, i)])
        ),
        len(lines),
    )
    for i in range(first_content):
        if lines[i].level:
            lines[i] = _Line(lines[i].page, lines[i].text)
    headings = [i for i, line in enumerate(lines) if line.level]
    if len(headings) > 1 and all(lines[j].level > lines[headings[0]].level for j in headings[1:]):
        first = headings[0]
        lines[first] = _Line(lines[first].page, lines[first].text)


def _next_heading(lines: list[_Line], index: int) -> int:
    for j in range(index + 1, len(lines)):
        if lines[j].level:
            return j
    return len(lines)
