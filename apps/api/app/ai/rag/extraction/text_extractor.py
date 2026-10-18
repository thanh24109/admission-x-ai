"""Text block extraction with page provenance and layout tracking."""

from __future__ import annotations

from typing import Any

from app.ai.rag.extraction.layout import is_box_overlapping, normalize_whitespace
from app.ai.rag.extraction.models import BlockType, ExtractedTextBlock


def extract_page_text_blocks(
    page_data: Any,
    document_id: str,
    document_hash: str,
    page_number: int,
    table_bboxes: list[list[float]] | None = None,
    method: str = "pdfplumber",
) -> list[ExtractedTextBlock]:
    """Extract structured text blocks from a single PDF page.

    Requirements:
    - 1-based page_number.
    - Preserves Vietnamese diacritics and line boundaries.
    - Tracks reading order.
    - Flags or filters text blocks that overlap with extracted table bounding boxes
      to prevent duplicate evidence confusion.
    """
    table_bboxes = table_bboxes or []
    blocks: list[ExtractedTextBlock] = []

    # If page_data is a pdfplumber page
    if hasattr(page_data, "extract_words"):
        raw_text = page_data.extract_text(layout=True) or ""
        if not raw_text.strip():
            return []

        # Attempt to extract line-level / paragraph-level blocks via extract_words or line grouping
        # pdfplumber extract_text(layout=False) or extract_words
        words = page_data.extract_words()
        if not words:
            # Fallback to single block if words empty but text present
            cleaned = normalize_whitespace(raw_text)
            blocks.append(
                ExtractedTextBlock(
                    block_id=f"{document_id}_p{page_number}_b0",
                    document_id=document_id,
                    document_byte_sha256=document_hash,
                    page_number=page_number,
                    block_index=0,
                    block_type=BlockType.TEXT,
                    reading_order=0,
                    raw_text=raw_text,
                    cleaned_text=cleaned,
                    bbox=[0.0, 0.0, float(page_data.width), float(page_data.height)],
                    extraction_method=method,
                )
            )
            return blocks

        # Group words by lines using top coordinate proximity
        lines_grouped: list[list[dict[str, Any]]] = []
        current_line: list[dict[str, Any]] = []
        last_top: float | None = None

        for w in sorted(words, key=lambda x: (float(x["top"]), float(x["x0"]))):
            top_val = float(w["top"])
            if last_top is None or abs(top_val - last_top) < 3.0:
                current_line.append(w)
            else:
                lines_grouped.append(current_line)
                current_line = [w]
            last_top = top_val
        if current_line:
            lines_grouped.append(current_line)

        # Merge contiguous lines into paragraph blocks (split on large vertical gaps > 12pt)
        paragraph_blocks: list[dict[str, Any]] = []
        current_para_words: list[dict[str, Any]] = []
        last_line_bottom: float | None = None

        for line in lines_grouped:
            line_top = min(float(w["top"]) for w in line)
            line_bottom = max(float(w["bottom"]) for w in line)

            if (
                last_line_bottom is not None
                and (line_top - last_line_bottom) > 12.0
                and current_para_words
            ):
                paragraph_blocks.append({"words": current_para_words})
                current_para_words = []

            current_para_words.extend(line)
            last_line_bottom = line_bottom

        if current_para_words:
            paragraph_blocks.append({"words": current_para_words})

        # Build ExtractedTextBlock objects
        reading_idx = 0
        for b_idx, p_block in enumerate(paragraph_blocks):
            b_words = p_block["words"]
            b_text = " ".join(w["text"] for w in b_words).strip()
            if not b_text:
                continue

            x0 = min(float(w["x0"]) for w in b_words)
            top = min(float(w["top"]) for w in b_words)
            x1 = max(float(w["x1"]) for w in b_words)
            bot = max(float(w["bottom"]) for w in b_words)
            b_bbox = [x0, top, x1, bot]

            # Check overlap with extracted table bboxes
            overlaps_table = any(is_box_overlapping(b_bbox, t_bbox) for t_bbox in table_bboxes)
            warnings = []
            if overlaps_table:
                warnings.append("text_overlaps_extracted_table")

            # Determine dominant font if available
            fonts = [w.get("fontname") for w in b_words if w.get("fontname")]
            dom_font = max(set(fonts), key=fonts.count) if fonts else None
            sizes = [float(w.get("size", 0)) for w in b_words if w.get("size")]
            avg_size = (sum(sizes) / len(sizes)) if sizes else None

            # Detect heading heuristic (large font size or capitalized)
            b_type = BlockType.TEXT
            if avg_size and avg_size >= 14.0:
                b_type = BlockType.HEADING

            blocks.append(
                ExtractedTextBlock(
                    block_id=f"{document_id}_p{page_number}_b{b_idx}",
                    document_id=document_id,
                    document_byte_sha256=document_hash,
                    page_number=page_number,
                    block_index=b_idx,
                    block_type=b_type,
                    reading_order=reading_idx,
                    raw_text=b_text,
                    cleaned_text=normalize_whitespace(b_text),
                    bbox=b_bbox,
                    font_name=dom_font,
                    font_size=round(avg_size, 1) if avg_size else None,
                    extraction_method=method,
                    warnings=warnings,
                )
            )
            reading_idx += 1

    return blocks
