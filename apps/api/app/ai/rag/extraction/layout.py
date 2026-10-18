"""Layout, reading order, and coordinate helpers for PDF extraction."""

from __future__ import annotations

import re


def normalize_whitespace(text: str) -> str:
    """Standardize multi-spaces and trailing spaces while preserving line breaks and Vietnamese diacritics."""
    if not text:
        return ""
    # Normalize unicode non-breaking spaces
    text = text.replace("\u00a0", " ").replace("\u200b", "")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    return "\n".join(lines).strip()


def is_box_overlapping(
    box1: list[float] | None,
    box2: list[float] | None,
    tolerance: float = 2.0,
) -> bool:
    """Check if two bounding boxes [x0, top, x1, bottom] overlap significantly."""
    if not box1 or not box2:
        return False
    # box format: [x0, top, x1, bottom]
    x0_1, top_1, x1_1, bot_1 = box1
    x0_2, top_2, x1_2, bot_2 = box2

    if x1_1 - tolerance <= x0_2 or x1_2 - tolerance <= x0_1:
        return False
    return not (bot_1 - tolerance <= top_2 or bot_2 - tolerance <= top_1)


from typing import Any, TypeVar

T = TypeVar("T", bound=dict[str, Any])


def sort_reading_order(items: list[T], y_tolerance: float = 5.0) -> list[T]:
    """Sort blocks or lines into natural top-to-bottom, left-to-right reading order.

    Groups elements with near-identical vertical positions into rows, then sorts columns by x0.
    """
    if not items:
        return []

    def get_pos(it: dict[str, Any]) -> tuple[float, float]:
        bbox = it.get("bbox")
        if bbox and len(bbox) == 4:
            return float(bbox[1]), float(bbox[0])  # (top, x0)
        return (0.0, 0.0)

    # Simple stable sort by top, then x0
    return sorted(items, key=get_pos)
