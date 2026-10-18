"""Step B: Lightweight OpenCV image preprocessing for OCR and table line detection.

Provides:
- Grayscale and contrast normalization.
- Conservative deskew angle estimation and rotation correction.
- Morphological horizontal and vertical line extraction for table geometry recovery.
"""

from __future__ import annotations

import logging
from typing import Any

import cv2
import numpy as np

logger = logging.getLogger(__name__)


def to_grayscale(image: np.ndarray) -> np.ndarray:
    """Convert RGB/BGR image to single-channel 8-bit grayscale."""
    if len(image.shape) == 2:
        return image
    if image.shape[2] == 3:
        return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    if image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)
    return image


def estimate_skew_angle(gray: np.ndarray) -> float:
    """Estimate deskew angle in degrees using Hough transform on thresholded image.

    Returns:
        float angle in degrees (positive or negative). Returns 0.0 if angle < 0.5 deg.
    """
    try:
        # Otsu thresholding
        _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

        # Morphological dilation to group characters into text lines
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (30, 1))
        dilated = cv2.dilate(thresh, kernel, iterations=1)

        # Detect line segments using Probabilistic Hough Transform
        lines = cv2.HoughLinesP(
            dilated,
            rho=1,
            theta=np.pi / 180,
            threshold=100,
            minLineLength=100,
            maxLineGap=20,
        )

        if lines is None or len(lines) == 0:
            return 0.0

        angles: list[float] = []
        for line in lines:
            x1, y1, x2, y2 = line[0]
            dx = x2 - x1
            dy = y2 - y1
            if dx == 0:
                continue
            angle = np.degrees(np.arctan2(dy, dx))
            # Only consider near-horizontal lines (-15 to +15 degrees)
            if -15.0 <= angle <= 15.0:
                angles.append(angle)

        if not angles:
            return 0.0

        median_angle = float(np.median(angles))
        # Ignore negligible tilt (< 0.5 degrees) to avoid interpolation blur
        if abs(median_angle) < 0.5:
            return 0.0

        return median_angle

    except (cv2.error, ValueError, TypeError) as exc:
        logger.debug("Deskew angle estimation failed: %s", exc)
        return 0.0


def rotate_image(image: np.ndarray, angle: float) -> np.ndarray:
    """Rotate image by given angle around its center with white border filling."""
    if abs(angle) < 0.01:
        return image

    h, w = image.shape[:2]
    center = (w / 2.0, h / 2.0)
    rot_mat = cv2.getRotationMatrix2D(center, angle, 1.0)
    rotated = cv2.warpAffine(
        image,
        rot_mat,
        (w, h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(255, 255, 255) if len(image.shape) == 3 else 255,
    )
    return rotated


def detect_morphological_grid_lines(
    gray: np.ndarray,
    scale: int = 25,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Extract horizontal lines, vertical lines, and grid intersection table mask.

    Args:
        gray: Grayscale input image.
        scale: Scale factor relative to image dimension to determine kernel size.

    Returns:
        tuple of (horizontal_mask, vertical_mask, table_grid_mask)
    """
    # Invert binary threshold (lines become white on black)
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    h, w = gray.shape[:2]

    # Horizontal line kernel: wide and thin
    horiz_size = max(w // scale, 20)
    horiz_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (horiz_size, 1))
    horizontal = cv2.erode(binary, horiz_kernel, iterations=1)
    horizontal = cv2.dilate(horizontal, horiz_kernel, iterations=1)

    # Vertical line kernel: tall and thin
    vert_size = max(h // scale, 20)
    vert_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (1, vert_size))
    vertical = cv2.erode(binary, vert_kernel, iterations=1)
    vertical = cv2.dilate(vertical, vert_kernel, iterations=1)

    # Combine horizontal and vertical lines into table grid
    table_grid = cv2.add(horizontal, vertical)

    return horizontal, vertical, table_grid


def preprocess_image_for_ocr(
    image: np.ndarray,
    enable_deskew: bool = True,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Preprocess image for OCR while tracking all operations applied.

    Returns:
        tuple of (processed_image, preprocessing_meta)
    """
    gray = to_grayscale(image)
    skew_angle = 0.0

    if enable_deskew:
        skew_angle = estimate_skew_angle(gray)

    processed = image
    if abs(skew_angle) >= 0.5:
        processed = rotate_image(image, skew_angle)
        logger.info("Applied deskew correction: %.2f degrees", skew_angle)

    meta = {
        "deskew_applied": abs(skew_angle) >= 0.5,
        "skew_angle": float(round(skew_angle, 2)),
        "color_format": "RGB",
        "channels": image.shape[2] if len(image.shape) == 3 else 1,
    }

    return processed, meta
