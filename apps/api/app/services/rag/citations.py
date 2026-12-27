"""Citations of an answer, built only from passages that were actually retrieved.

The answer model quotes numbered passages; `quote_check` keeps the quotes that are really there
and this module turns them into the citations shown in the chat: the document (title, number,
issue date, validity, post link), where in it (label, pages), the passage and the quote itself.
A citation can therefore never point at something the model was not given.

Saved messages keep these dicts (chat_messages.citations): the document id and pages, never a
file link (links are signed on demand, GET /chat/documents/{id}/file). The older keys (`title`,
`source`, `excerpt`, `page`, `relevance`) stay, so earlier messages and the agent's citations
read the same way.
"""

from __future__ import annotations

import re
from typing import Any

from app.services.rag.quote_check import CheckedPoint
from app.services.rag.retrieval import Source

# Longest passage sent back with a citation (the chat shows it in the source panel).
EXCERPT_CHARS = 2000


def page_label(pages: list[int]) -> str | None:
    """ "Trang 34" or "Trang 34–35"."""
    if not pages:
        return None
    low, high = min(pages), max(pages)
    return f"Trang {low}" if low == high else f"Trang {low}–{high}"


_NUMBER_KIND = re.compile(r"^\s*(\d+)\s*/\s*([A-ZĐ]{2,4})")


def short_name(source: Source) -> str | None:
    """ "QĐ 1835" from "1835/QĐ-ĐHĐL" (the pill of a citation); None without a number."""
    match = _NUMBER_KIND.match(source.issuing_number or "")
    return f"{match[2]} {match[1]}" if match else None


def passage_body(source: Source) -> str:
    """The passage without its header line(s) (title, validity note, label) when it has one."""
    _, sep, body = source.content.partition("\n\n")
    return body.strip() if sep and source.doc_code else source.content


def citation(source: Source, *, number: int | None = None, quote: str | None = None) -> dict:
    item: dict[str, Any] = {
        "title": source.title,
        "source": source.location,
        "excerpt": passage_body(source)[:EXCERPT_CHARS],
        "page": page_label(source.pages),
        "relevance": round(max(source.similarity, 0.0) * 100),
        "document_id": str(source.document_id),
        "pages": list(source.pages),
        "section_label": source.section_label or source.heading_path or None,
        "doc_code": source.doc_code,
        "doc_type": source.doc_type,
        "issuing_number": source.issuing_number,
        "short_name": short_name(source),
        "issued_on": source.issued_on.isoformat() if source.issued_on else None,
        "validity": source.validity,
        "validity_note": source.validity_note,
        "source_url": source.source_url,
        "file_type": source.file_type,
        "cohort_from": source.cohort_from,
        "cohort_to": source.cohort_to,
    }
    if number is not None:
        item["number"] = number
    if quote:
        item["quote"] = quote
    return item


def build_citations(used: list[Source]) -> list[dict[str, Any]]:
    """One citation per distinct (document, location) among the passages used (agent answers)."""
    seen: dict[tuple[str, str], dict[str, Any]] = {}
    for source in used:
        seen.setdefault((source.title, source.location), citation(source))
    return list(seen.values())


def quote_citations(
    points: list[CheckedPoint], sources: list[Source]
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Numbered citations (one per distinct passage and quote) and the points with their numbers.

    Numbers follow the order in which the points use them: the first quote is [1].
    """
    numbers: dict[tuple[int, str], int] = {}
    citations: list[dict[str, Any]] = []
    out: list[dict[str, Any]] = []
    for point in points:
        used: list[int] = []
        for evidence in point.evidence:
            key = (evidence.passage, evidence.quote)
            if key not in numbers:
                numbers[key] = len(numbers) + 1
                citations.append(
                    citation(
                        sources[evidence.passage - 1], number=numbers[key], quote=evidence.quote
                    )
                )
            used.append(numbers[key])
        out.append({"text": point.text, "citations": sorted(set(used))})
    return citations, out


def answer_text(points: list[dict[str, Any]]) -> str:
    """The saved and displayed answer: one line per point, its citation markers at the end."""
    return "\n".join(
        f"- {point['text']} {''.join(f'[{n}]' for n in point['citations'])}".rstrip()
        for point in points
    )
