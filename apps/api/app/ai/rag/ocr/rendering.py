"""Step B: Memory-conscious PyMuPDF page rendering and coordinate transformation.

Provides:
- Page rendering to RGB numpy arrays at configurable DPI (200 / 300).
- Strict dimension and pixel limits to protect laptop RAM.
- Coordinate transformation between PDF points (72 DPI) and pixel grids.
- Explicit memory reclamation.
"""

from __future__ import annotations

import logging

import numpy as np
import pymupdf as fitz

logger = logging.getLogger(__name__)


class RenderLimitsExceeded(Exception):
    """Raised when page dimensions exceed safe rendering pixel limits."""


def render_pdf_page_to_numpy(
    page: fitz.Page,
    dpi: int = 200,
    max_pixels: int = 12_000_000,
) -> tuple[np.ndarray, dict[str, float]]:
    """Render a single PDF page to an RGB numpy array at specified DPI.

    Returns:
        tuple of (image_rgb_array, transform_meta)
        where transform_meta contains:
        - 'dpi': int
        - 'pdf_width': float
        - 'pdf_height': float
        - 'img_width': int
        - 'img_height': int
        - 'scale_x': float (img_width / pdf_width)
        - 'scale_y': float (img_height / pdf_height)
    """
    rect = page.rect
    pdf_width = rect.width
    pdf_height = rect.height

    # Calculate target pixel dimensions
    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)
    target_w = round(pdf_width * zoom)
    target_h = round(pdf_height * zoom)
    total_pixels = target_w * target_h

    if total_pixels > max_pixels:
        raise RenderLimitsExceeded(
            f"Page render size {target_w}x{target_h} ({total_pixels} pixels) exceeds limit of {max_pixels}"
        )

    # Render pixmap (RGB, no alpha channel)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    try:
        # Convert pixmap buffer to numpy array
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, 3))
        # Make a copy so pixmap can be explicitly freed immediately
        img_copy = img.copy()
    finally:
        # Explicitly release underlying C pixmap
        del pix

    transform_meta = {
        "dpi": float(dpi),
        "pdf_width": float(pdf_width),
        "pdf_height": float(pdf_height),
        "img_width": float(img_copy.shape[1]),
        "img_height": float(img_copy.shape[0]),
        "scale_x": float(img_copy.shape[1] / max(pdf_width, 1e-6)),
        "scale_y": float(img_copy.shape[0] / max(pdf_height, 1e-6)),
    }

    return img_copy, transform_meta


def pixels_to_pdf_points(
    bbox: list[float],
    transform_meta: dict[str, float],
) -> list[float]:
    """Convert bounding box [x0, y0, x1, y1] from image pixels to PDF points."""
    scale_x = transform_meta.get("scale_x", 1.0)
    scale_y = transform_meta.get("scale_y", 1.0)
    return [
        round(bbox[0] / scale_x, 2),
        round(bbox[1] / scale_y, 2),
        round(bbox[2] / scale_x, 2),
        round(bbox[3] / scale_y, 2),
    ]


def pdf_points_to_pixels(
    bbox: list[float],
    transform_meta: dict[str, float],
) -> list[float]:
    """Convert bounding box [x0, y0, x1, y1] from PDF points to image pixels."""
    scale_x = transform_meta.get("scale_x", 1.0)
    scale_y = transform_meta.get("scale_y", 1.0)
    return [
        round(bbox[0] * scale_x, 1),
        round(bbox[1] * scale_y, 1),
        round(bbox[2] * scale_x, 1),
        round(bbox[3] * scale_y, 1),
    ]
