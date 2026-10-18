"""Step D: Conservative reading order and structural layout reconstruction.

Organizes OCR regions and table blocks into natural reading sequence.
Prevents duplicate text evidence between tables and paragraph streams.
Employs conservative heading classification without hallucination.
"""

from __future__ import annotations

import logging
import re
from typing import Any

from app.ai.rag.ocr.models import (
    ContentBlock,
    ContentBlockType,
    OCRRegion,
    TableBlock,
)

logger = logging.getLogger(__name__)

# Heuristic heading regexes for Vietnamese administrative / academic documents
HEADING_1_PATTERNS = [
    re.compile(r"^(QUYẾT\s+ĐỊNH|BẢN\s+MÔ\s+TẢ|CHƯƠNG\s+TRÌNH\s+ĐÀO\s+TẠO)", re.IGNORECASE),
    re.compile(r"^(PHẦN\s+[I|V|X]+|CHƯƠNG\s+[I|V|X\d]+)", re.IGNORECASE),
]

HEADING_2_PATTERNS = [
    re.compile(r"^([I|V|X]+\.\s+[A-ZÀ-Ỵ\s]+)"),  # e.g. I. MỤC TIÊU ĐÀO TẠO
    re.compile(r"^(\d+\.\s+[A-ZÀ-Ỵ\s]{4,})"),  # e.g. 1. THÔNG TIN CHUNG
]

HEADING_3_PATTERNS = [
    re.compile(r"^(\d+\.\d+\.?\s+[A-ZÀ-Ỵa-zà-ỵ])"),  # e.g. 1.1 Mục tiêu chung
]

LIST_ITEM_PATTERNS = [
    re.compile(r"^([-•*+–—]\s+)"),
    re.compile(r"^([a-z]\)\s+)"),
    re.compile(r"^(\d+\)\s+)"),
]


def is_region_inside_table(region_bbox: list[float], table_bbox: list[float], margin: float = 6.0) -> bool:
    """Check if an OCR region bounding box is contained inside a table region."""
    rx0, ry0, rx1, ry1 = region_bbox
    tx0, ty0, tx1, ty1 = table_bbox

    rcx = (rx0 + rx1) / 2.0
    rcy = (ry0 + ry1) / 2.0

    return (tx0 - margin <= rcx <= tx1 + margin) and (ty0 - margin <= rcy <= ty1 + margin)


def sort_regions_reading_order(
    regions: list[OCRRegion],
    line_y_tolerance: float = 12.0,
) -> list[OCRRegion]:
    """Sort text regions into natural human reading order (top-to-bottom, left-to-right).

    Groups nearby Y-coordinates into horizontal text lines before sorting by X.
    """
    if not regions:
        return []

    # Initial sort strictly by top coordinate
    sorted_by_y = sorted(regions, key=lambda r: r.bbox[1])

    lines: list[list[OCRRegion]] = []
    for reg in sorted_by_y:
        y0 = reg.bbox[1]
        placed = False
        for line in lines:
            # Check if this region belongs on the same text line
            if abs(line[0].bbox[1] - y0) <= line_y_tolerance:
                line.append(reg)
                placed = True
                break
        if not placed:
            lines.append([reg])

    # Sort each horizontal line left-to-right by X coordinate
    ordered: list[OCRRegion] = []
    for line in lines:
        line.sort(key=lambda r: r.bbox[0])
        ordered.extend(line)

    # Re-index reading order
    for idx, reg in enumerate(ordered):
        reg.reading_order = idx

    return ordered


def classify_block_type(text: str, is_all_caps: bool = False, char_count: int = 0) -> ContentBlockType:
    """Classify text snippet into structural block type using conservative heuristics."""
    trimmed = text.strip()
    if not trimmed:
        return ContentBlockType.PARAGRAPH

    for pat in HEADING_1_PATTERNS:
        if pat.search(trimmed):
            return ContentBlockType.HEADING_1

    for pat in HEADING_2_PATTERNS:
        if pat.search(trimmed):
            return ContentBlockType.HEADING_2

    for pat in HEADING_3_PATTERNS:
        if pat.search(trimmed):
            return ContentBlockType.HEADING_3

    for pat in LIST_ITEM_PATTERNS:
        if pat.match(trimmed):
            return ContentBlockType.LIST_ITEM

    # Check if short standalone uppercase line (< 60 chars)
    if is_all_caps and 4 <= len(trimmed) <= 60 and not trimmed.endswith("."):
        return ContentBlockType.HEADING_2

    return ContentBlockType.PARAGRAPH


def is_ocr_region_captured_in_table(reg: OCRRegion, tbl: TableBlock) -> bool:
    """Check if an OCR region's text is faithfully captured within reconstructed table cells."""
    if not tbl.cells or tbl.rows_count == 0 or tbl.cols_count == 0:
        return False

    reg_text = reg.text.strip().lower()
    if not reg_text:
        return True

    # Check if this region's text exists inside any non-empty cell of the table
    for cell in tbl.cells:
        cell_text = cell.text.strip().lower()
        if reg_text in cell_text or cell_text in reg_text:
            return True

    # Also check if region center is inside an actual cell with bounding box
    rx0, ry0, rx1, ry1 = reg.bbox
    rcx = (rx0 + rx1) / 2.0
    rcy = (ry0 + ry1) / 2.0
    for cell in tbl.cells:
        if cell.bbox is not None:
            cx0, cy0, cx1, cy1 = cell.bbox
            if (cx0 - 4 <= rcx <= cx1 + 4) and (cy0 - 4 <= rcy <= cy1 + 4):
                return True

    return False


def reconstruct_page_layout(
    ocr_regions: list[OCRRegion],
    tables: list[TableBlock],
    document_id: str,
    page_number: int,
    page_height: float,
) -> list[ContentBlock]:
    """Reconstruct page layout into an ordered sequence of ContentBlocks.

    Interleaves paragraphs, headings, and table references in correct visual order.
    CRITICAL: Never silently discards recognized OCR text.
    Regions inside uncertain or unsegmented tables are preserved as fallback content blocks.
    """
    # 1. Determine which OCR regions are safely captured by tables
    retained_regions: list[OCRRegion] = []
    for reg in ocr_regions:
        inside_table = False
        captured = False

        for tbl in tables:
            if is_region_inside_table(reg.bbox, tbl.bbox):
                inside_table = True
                if is_ocr_region_captured_in_table(reg, tbl):
                    captured = True
                    break

        # If not inside any table, or inside a table but NOT safely captured in its cells:
        # RETAIN the region to prevent data loss.
        if (not inside_table) or (not captured):
            retained_regions.append(reg)

    # 2. Sort retained regions into reading order
    sorted_regions = sort_regions_reading_order(retained_regions)

    # 3. Create items list to interleave with tables
    # Each item has: (top_y, item_type, data)
    flow_items: list[tuple[float, str, Any]] = []

    for reg in sorted_regions:
        flow_items.append((reg.bbox[1], "region", reg))

    for tbl in tables:
        flow_items.append((tbl.bbox[1], "table", tbl))

    # Sort all items by top_y coordinate
    flow_items.sort(key=lambda item: item[0])

    content_blocks: list[ContentBlock] = []
    reading_order = 0

    for item in flow_items:
        top_y, kind, data = item

        if kind == "table":
            tbl: TableBlock = data
            content_blocks.append(
                ContentBlock(
                    block_id=f"blk_{document_id}_p{page_number}_{reading_order}",
                    page_number=page_number,
                    block_type=ContentBlockType.TABLE_REF,
                    text=tbl.markdown,
                    bbox=tbl.bbox,
                    reading_order=reading_order,
                    table_id=tbl.table_id,
                    confidence=tbl.confidence,
                    review_status="UNREVIEWED",
                )
            )
            reading_order += 1

        elif kind == "region":
            reg: OCRRegion = data
            text = reg.text.strip()
            if not text:
                continue

            # Check if header/footer (top 3% or bottom 3% of page)
            btype = ContentBlockType.PARAGRAPH
            if top_y < page_height * 0.03:
                btype = ContentBlockType.PAGE_HEADER
            elif top_y > page_height * 0.96 and ("trang" in text.lower() or text.isdigit()):
                btype = ContentBlockType.PAGE_FOOTER
            else:
                is_all_caps = text.isupper()
                btype = classify_block_type(text, is_all_caps=is_all_caps, char_count=len(text))

            content_blocks.append(
                ContentBlock(
                    block_id=f"blk_{document_id}_p{page_number}_{reading_order}",
                    page_number=page_number,
                    block_type=btype,
                    text=text,
                    bbox=reg.bbox,
                    reading_order=reading_order,
                    table_id=None,
                    confidence=reg.confidence,
                    review_status="UNREVIEWED",
                )
            )
            reading_order += 1

    return content_blocks
