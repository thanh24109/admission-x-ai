"""Curriculum table extraction preserving rows, columns, cells and coordinates."""

from __future__ import annotations

from typing import Any

from app.ai.rag.extraction.layout import normalize_whitespace
from app.ai.rag.extraction.models import ExtractedTable, ExtractedTableCell


def extract_page_tables(
    page_data: Any,
    document_id: str,
    document_hash: str,
    page_number: int,
    method: str = "pdfplumber",
) -> list[ExtractedTable]:
    """Extract structured tables with cells and coordinates from a single PDF page."""
    tables: list[ExtractedTable] = []

    if not hasattr(page_data, "find_tables"):
        return []

    # 1. Try finding explicit vector/line-bounded tables
    found_tables = page_data.find_tables()
    for t_idx, found_tbl in enumerate(found_tables):
        raw_rows = found_tbl.extract()
        if not raw_rows or len(raw_rows) == 0:
            continue

        bbox = list(found_tbl.bbox) if found_tbl.bbox else None
        warnings: list[str] = []

        # Validate rows and columns
        num_rows = len(raw_rows)
        col_counts = [len(r) for r in raw_rows if r]
        num_cols = max(col_counts) if col_counts else 0

        if len(set(col_counts)) > 1:
            warnings.append("inconsistent_row_column_counts")

        # Clean string rows
        cleaned_rows: list[list[str]] = []
        for r in raw_rows:
            cleaned_row = [normalize_whitespace(cell or "") for cell in r]
            cleaned_rows.append(cleaned_row)

        headers = cleaned_rows[0] if cleaned_rows else []

        # Build structured cell objects
        cells: list[ExtractedTableCell] = []
        # Attempt to map cell bboxes from found_tbl.cells if available
        table_cells = getattr(found_tbl, "cells", None) or []
        cell_bbox_map: dict[tuple[int, int], list[float]] = {}

        for c_obj in table_cells:
            # pdfplumber TableCell objects usually have bbox
            if hasattr(c_obj, "bbox"):
                # If row and col available
                r_i = getattr(c_obj, "row", None)
                c_i = getattr(c_obj, "col", None)
                if r_i is not None and c_i is not None:
                    cell_bbox_map[(r_i, c_i)] = list(c_obj.bbox)

        for r_idx, row in enumerate(cleaned_rows):
            is_hdr = r_idx == 0
            for c_idx, cell_text in enumerate(row):
                c_bbox = cell_bbox_map.get((r_idx, c_idx))
                cells.append(
                    ExtractedTableCell(
                        row_index=r_idx,
                        col_index=c_idx,
                        text=cell_text,
                        bbox=c_bbox,
                        rowspan=1,
                        colspan=1,
                        is_header=is_hdr,
                    )
                )

        table_id = f"{document_id}_p{page_number}_t{t_idx}"
        tables.append(
            ExtractedTable(
                table_id=table_id,
                document_id=document_id,
                document_byte_sha256=document_hash,
                page_number=page_number,
                table_index=t_idx,
                bbox=bbox,
                row_count=num_rows,
                col_count=num_cols,
                headers=headers,
                rows=cleaned_rows,
                cells=cells,
                extraction_method=method,
                confidence_score=0.95 if not warnings else 0.80,
                warnings=warnings,
            )
        )

    return tables
