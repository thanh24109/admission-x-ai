"""Step E: Conservative table geometry detection, cell association, and structure recovery.

Recovers tables from scanned documents without fabricating content.
If table geometry is irregular or ambiguous, marks review_status as NEEDS_TABLE_REVIEW.
"""

from __future__ import annotations

import logging

import cv2
import numpy as np

from app.ai.rag.ocr.models import OCRRegion, TableBlock, TableCell, TableReviewStatus
from app.ai.rag.ocr.preprocess import detect_morphological_grid_lines, to_grayscale

logger = logging.getLogger(__name__)


def find_table_contours(
    table_grid: np.ndarray,
    min_area: float = 15000.0,
) -> list[tuple[int, int, int, int]]:
    """Detect candidate table outer contours from the binary table grid mask.

    Returns:
        List of bounding boxes [x, y, w, h] sorted top-to-bottom.
    """
    contours, _ = cv2.findContours(
        table_grid, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )

    tables: list[tuple[int, int, int, int]] = []
    for cnt in contours:
        x, y, w, h = cv2.boundingRect(cnt)
        area = w * h
        # Only retain regions large enough to be actual tables
        if area >= min_area and w > 200 and h > 80:
            tables.append((x, y, w, h))

    # Sort top-to-bottom by y coordinate
    tables.sort(key=lambda t: t[1])
    return tables


def extract_cells_from_table_region(
    table_grid: np.ndarray,
    table_bbox: tuple[int, int, int, int],
) -> list[tuple[int, int, int, int]]:
    """Detect individual cell contours within a table region using morphological grid.

    Returns:
        List of cell bounding boxes [x, y, w, h] in image pixel coordinates.
    """
    tx, ty, tw, th = table_bbox
    sub_grid = table_grid[ty : ty + th, tx : tx + tw]

    # Find internal cell contours
    contours, _ = cv2.findContours(
        sub_grid, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE
    )

    cells: list[tuple[int, int, int, int]] = []
    for cnt in contours:
        cx, cy, cw, ch = cv2.boundingRect(cnt)
        # Filter out whole table contour itself and tiny noise
        if (cw * ch < tw * th * 0.95) and cw > 20 and ch > 10:
            cells.append((tx + cx, ty + cy, cw, ch))

    return cells


def infer_grid_matrix(
    cell_bboxes: list[tuple[int, int, int, int]],
    y_tolerance: int = 12,
    x_tolerance: int = 15,
) -> tuple[int, int, list[list[tuple[int, int, int, int] | None]]]:
    """Group cell bounding boxes into a regular row/col 2D matrix.

    Returns:
        tuple of (num_rows, num_cols, matrix[row][col] -> bbox or None)
    """
    if not cell_bboxes:
        return 0, 0, []

    # Sort cells top-to-bottom, then left-to-right
    sorted_cells = sorted(cell_bboxes, key=lambda c: (c[1], c[0]))

    # Cluster distinct Y levels (rows)
    rows: list[list[tuple[int, int, int, int]]] = []
    for cell in sorted_cells:
        cy = cell[1]
        placed = False
        for row in rows:
            if abs(row[0][1] - cy) <= y_tolerance:
                row.append(cell)
                placed = True
                break
        if not placed:
            rows.append([cell])

    # Sort each row left-to-right
    for row in rows:
        row.sort(key=lambda c: c[0])

    num_rows = len(rows)
    # Determine distinct column X coordinates
    all_xs = [c[0] for c in sorted_cells]
    col_clusters: list[float] = []
    for x in sorted(all_xs):
        placed = False
        for i, cx in enumerate(col_clusters):
            if abs(cx - x) <= x_tolerance:
                placed = True
                break
        if not placed:
            col_clusters.append(float(x))

    num_cols = max(len(col_clusters), max((len(r) for r in rows), default=0))

    # Form 2D matrix
    matrix: list[list[tuple[int, int, int, int] | None]] = [
        [None for _ in range(num_cols)] for _ in range(num_rows)
    ]

    for r_idx, row in enumerate(rows):
        for c_idx, cell in enumerate(row):
            if c_idx < num_cols:
                matrix[r_idx][c_idx] = cell

    return num_rows, num_cols, matrix


def associate_ocr_regions_with_cells(
    ocr_regions: list[OCRRegion],
    cell_bbox: tuple[int, int, int, int],
) -> tuple[str, float | None]:
    """Associate OCR text regions that fall within or overlap with the cell bbox."""
    cx, cy, cw, ch = cell_bbox
    cell_x1 = cx + cw
    cell_y1 = cy + ch

    matching_texts: list[str] = []
    confidences: list[float] = []

    for reg in ocr_regions:
        rx0, ry0, rx1, ry1 = reg.bbox
        # Calculate center point of OCR region
        rcx = (rx0 + rx1) / 2.0
        rcy = (ry0 + ry1) / 2.0

        # Check if center falls inside cell bounds (with slight 4px padding)
        if (
            (cx - 4 <= rcx <= cell_x1 + 4)
            and (cy - 4 <= rcy <= cell_y1 + 4)
            and reg.text.strip()
        ):
            matching_texts.append(reg.text.strip())
            confidences.append(reg.confidence)

    combined_text = " ".join(matching_texts)
    avg_conf = float(np.mean(confidences)) if confidences else None
    return combined_text, avg_conf


def format_markdown_table(
    num_rows: int,
    num_cols: int,
    cells: list[TableCell],
) -> str:
    """Render a clean GitHub-flavored Markdown table from cell data."""
    if num_rows == 0 or num_cols == 0:
        return ""

    # Build grid text map
    grid: list[list[str]] = [["" for _ in range(num_cols)] for _ in range(num_rows)]
    for cell in cells:
        if cell.row_idx < num_rows and cell.col_idx < num_cols:
            # Escape pipe characters to maintain valid markdown table syntax
            clean_text = cell.text.replace("|", "\\|").replace("\n", " ").strip()
            grid[cell.row_idx][cell.col_idx] = clean_text

    # Header row
    lines: list[str] = []
    header_row = "| " + " | ".join(grid[0]) + " |"
    sep_row = "| " + " | ".join(["---" for _ in range(num_cols)]) + " |"
    lines.append(header_row)
    lines.append(sep_row)

    # Data rows
    for r in range(1, num_rows):
        row_str = "| " + " | ".join(grid[r]) + " |"
        lines.append(row_str)

    return "\n".join(lines)


def detect_and_recover_tables(
    image: np.ndarray,
    ocr_regions: list[OCRRegion],
    document_id: str,
    page_number: int,
) -> list[TableBlock]:
    """Detect and recover tables from an image using morphology and OCR region mapping.

    Returns:
        List of TableBlock objects. Reconstructed tables remain UNREVIEWED
        or NEEDS_TABLE_REVIEW. No automatic VERIFIED status is assigned without human review.
    """
    gray = to_grayscale(image)
    _, _, table_grid = detect_morphological_grid_lines(gray)

    table_bboxes = find_table_contours(table_grid)
    if not table_bboxes:
        return []

    recovered_tables: list[TableBlock] = []

    for t_idx, t_bbox in enumerate(table_bboxes):
        tx, ty, tw, th = t_bbox
        table_id = f"tbl_{document_id}_p{page_number}_{t_idx + 1}"
        warnings: list[str] = []

        # Find cells inside table
        cell_boxes = extract_cells_from_table_region(table_grid, t_bbox)

        if not cell_boxes or len(cell_boxes) < 4:
            warnings.append(
                "Table contour detected, but cell segmentation was inconclusive or sparse."
            )
            recovered_tables.append(
                TableBlock(
                    table_id=table_id,
                    page_number=page_number,
                    bbox=[float(tx), float(ty), float(tx + tw), float(ty + th)],
                    rows_count=0,
                    cols_count=0,
                    cells=[],
                    markdown=f"<!-- [table_ref: {table_id}] [NEEDS_TABLE_REVIEW] (Unsegmented cells) -->",
                    confidence=None,
                    review_status=TableReviewStatus.NEEDS_TABLE_REVIEW,
                    warnings=warnings,
                )
            )
            continue

        num_rows, num_cols, matrix = infer_grid_matrix(cell_boxes)

        # Infer whether row 0 has header-like characteristics
        header_keywords = {
            "tt", "stt", "mã", "mã hp", "tên", "tên học phần", "tc", "số tc",
            "lt", "th", "tiên quyết", "ghi chú", "plo", "chuẩn đầu ra", "kỳ", "học phần"
        }
        row0_texts: list[str] = []
        for c_idx in range(num_cols):
            box = matrix[0][c_idx]
            if box is not None:
                txt, _ = associate_ocr_regions_with_cells(ocr_regions, box)
                row0_texts.append(txt.lower().strip())
        is_row0_header = any(
            any(kw in t for kw in header_keywords) for t in row0_texts if t
        ) or (len([t for t in row0_texts if t]) >= 2 and all(not t.isdigit() for t in row0_texts if t))

        # Build TableCell objects
        table_cells: list[TableCell] = []
        cell_confidences: list[float] = []

        for r_idx in range(num_rows):
            for c_idx in range(num_cols):
                box = matrix[r_idx][c_idx]
                if box is not None:
                    text, conf = associate_ocr_regions_with_cells(ocr_regions, box)
                    cell_bbox_list = [
                        float(box[0]),
                        float(box[1]),
                        float(box[0] + box[2]),
                        float(box[1] + box[3]),
                    ]
                    table_cells.append(
                        TableCell(
                            row_idx=r_idx,
                            col_idx=c_idx,
                            text=text,
                            bbox=cell_bbox_list,
                            is_header=(r_idx == 0 and is_row0_header),
                            confidence=conf,
                        )
                    )
                    if conf is not None:
                        cell_confidences.append(conf)
                else:
                    # Empty or irregular missing cell: confidence must be None
                    table_cells.append(
                        TableCell(
                            row_idx=r_idx,
                            col_idx=c_idx,
                            text="",
                            bbox=None,
                            is_header=(r_idx == 0 and is_row0_header),
                            confidence=None,
                        )
                    )

        avg_table_conf = float(np.mean(cell_confidences)) if cell_confidences else None

        # Quality check: is the grid reasonably complete?
        actual_cells_found = len([c for c in table_cells if c.bbox is not None])
        expected_cells = num_rows * num_cols
        fill_ratio = actual_cells_found / max(expected_cells, 1)

        # Audit requirement: NEVER automatically mark as VERIFIED based on OCR confidence.
        # Only human review may verify. Automated extractions stay UNREVIEWED or NEEDS_TABLE_REVIEW.
        if fill_ratio < 0.80 or num_rows < 2 or num_cols < 2:
            warnings.append(
                f"Irregular table grid: {actual_cells_found}/{expected_cells} cells recovered (fill ratio {fill_ratio:.1%})."
            )
            review_status = TableReviewStatus.NEEDS_TABLE_REVIEW
        else:
            review_status = TableReviewStatus.UNREVIEWED

        # Generate Markdown
        md_table = format_markdown_table(num_rows, num_cols, table_cells)

        recovered_tables.append(
            TableBlock(
                table_id=table_id,
                page_number=page_number,
                bbox=[float(tx), float(ty), float(tx + tw), float(ty + th)],
                rows_count=num_rows,
                cols_count=num_cols,
                cells=table_cells,
                markdown=md_table,
                confidence=round(avg_table_conf, 4) if avg_table_conf is not None else None,
                review_status=review_status,
                warnings=warnings,
            )
        )

    return recovered_tables
