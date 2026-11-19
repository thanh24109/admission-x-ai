"""Citations of an answer, built only from passages that were actually retrieved.

The answer model returns the numbers of the sources it used; this module turns those passages
into the citations shown in the chat (title, heading path and pages, the passage itself and its
similarity). A citation can therefore never point at something the model was not given.
"""

from __future__ import annotations

from typing import Any

from app.services.rag.retrieval import Source

# Longest passage sent back with a citation (the chat shows it in the source panel).
EXCERPT_CHARS = 2000


def build_citations(used: list[Source]) -> list[dict[str, Any]]:
    """One citation per distinct (document, location) among the passages the answer used."""
    seen: dict[tuple[str, str], dict[str, Any]] = {}
    for source in used:
        key = (source.title, source.location)
        seen.setdefault(
            key,
            {
                "title": source.title,
                "source": source.location,
                "excerpt": source.content[:EXCERPT_CHARS],
                "page": f"Trang {', '.join(str(p) for p in source.pages)}"
                if source.pages
                else None,
                "relevance": round(max(source.similarity, 0.0) * 100),
            },
        )
    return list(seen.values())
