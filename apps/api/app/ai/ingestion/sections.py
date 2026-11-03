"""Sections and chunks of a reviewed Markdown (architecture doc §5.2, §6; HITL 2 and indexing).

`split_sections` cuts the reviewed Markdown at its headings (`##`…`####`; `#` is the document
title) and keeps the `<!-- page: N -->` markers as provenance: each section knows the pages its
text comes from. The ADMIN then keeps or excludes each section (HITL 2).

`chunk_sections` turns the kept sections into retrieval chunks: one chunk per section when it
fits, otherwise split at paragraph boundaries; a table is never cut in the middle of a row and
repeats its header in every piece. Each chunk carries its heading path ("Học bổng › Điều kiện"),
which is embedded with the text so a chunk is understandable on its own.

Pure functions: no DB, storage or network.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

_HEADING = re.compile(r"^(#{1,6})\s+(.*\S)\s*$")
_MARKER = re.compile(r"^<!--\s*page:\s*(\d+)[^>]*-->\s*$")

# Chunk sizes in characters (Vietnamese text: about 4 characters a token).
TARGET_CHARS = 1200
MAX_CHARS = 1800
PATH_SEPARATOR = " › "


@dataclass
class Section:
    section_no: int
    heading: str
    level: int  # 0: text before the first heading; 1–3 for ## … ####
    content: str
    source_pages: list[int]
    # Headings of the parent sections, outermost first (for the chunk heading path).
    parents: list[str] = field(default_factory=list)

    @property
    def char_count(self) -> int:
        return len(self.content)

    @property
    def path(self) -> str:
        return PATH_SEPARATOR.join([*self.parents, self.heading] if self.heading else self.parents)


@dataclass(frozen=True)
class Chunk:
    section_no: int
    chunk_no: int
    heading_path: str
    content: str
    source_pages: list[int]

    @property
    def embedding_text(self) -> str:
        return f"{self.heading_path}\n\n{self.content}" if self.heading_path else self.content


def split_sections(markdown: str) -> list[Section]:
    """Sections in reading order; sections with no text of their own are left out."""
    sections: list[Section] = []
    stack: list[tuple[int, str]] = []  # (level, heading) of the open headings
    page: int | None = None
    heading, level, lines, pages = "", 0, [], []
    heading_page: int | None = None

    def flush() -> None:
        content = "\n".join(lines).strip()
        content = re.sub(r"\n{3,}", "\n\n", content)
        if content:
            parents = [h for lvl, h in stack if lvl < level] if level else []
            sections.append(
                Section(
                    len(sections) + 1,
                    heading,
                    level,
                    content,
                    sorted(set(pages)) or ([heading_page] if heading_page else []),
                    parents,
                )
            )

    for raw in markdown.splitlines():
        marker = _MARKER.match(raw.strip())
        if marker:
            page = int(marker.group(1))
            continue
        match = _HEADING.match(raw)
        if match and len(match.group(1)) == 1:
            continue  # "# title" of the whole document
        if match:
            flush()
            level = min(len(match.group(1)) - 1, 3)
            heading = match.group(2).strip()
            stack = [(lvl, h) for lvl, h in stack if lvl < level]
            stack.append((level, heading))
            lines, pages, heading_page = [], [], page
            continue
        lines.append(raw)
        if raw.strip() and page and page not in pages:
            pages.append(page)
    flush()
    return sections


def _blocks(content: str) -> list[str]:
    """Paragraphs and whole tables (consecutive `|` lines)."""
    return [block.strip() for block in re.split(r"\n\s*\n", content) if block.strip()]


def _split_table(table: str) -> list[str]:
    lines = table.splitlines()
    if len(lines) < 3 or not set(lines[1].replace("|", "").strip()) <= {"-", ":", " "}:
        return [table]
    header, rows = lines[:2], lines[2:]
    pieces: list[str] = []
    current: list[str] = []
    for row in rows:
        if current and len("\n".join([*header, *current, row])) > MAX_CHARS:
            pieces.append("\n".join([*header, *current]))
            current = []
        current.append(row)
    if current:
        pieces.append("\n".join([*header, *current]))
    return pieces


def _pieces(content: str) -> list[str]:
    if len(content) <= MAX_CHARS:
        return [content]
    pieces: list[str] = []
    current = ""
    for block in _blocks(content):
        parts = _split_table(block) if block.startswith("|") and len(block) > MAX_CHARS else [block]
        for part in parts:
            if current and len(current) + 2 + len(part) > TARGET_CHARS:
                pieces.append(current)
                current = ""
            current = f"{current}\n\n{part}" if current else part
    if current:
        pieces.append(current)
    return pieces


def chunk_sections(sections: list[Section]) -> list[Chunk]:
    chunks: list[Chunk] = []
    for section in sections:
        for piece in _pieces(section.content):
            chunks.append(
                Chunk(
                    section.section_no, len(chunks) + 1, section.path, piece, section.source_pages
                )
            )
    return chunks


def curated_markdown(title: str, sections: list[Section]) -> str:
    """The kept sections as one Markdown (curated.md), headings restored."""
    parts = [f"# {title.strip()}"]
    for section in sections:
        if section.heading:
            parts.append(f"{'#' * (section.level + 1)} {section.heading}")
        parts.append(section.content)
    return "\n\n".join(parts) + "\n"
