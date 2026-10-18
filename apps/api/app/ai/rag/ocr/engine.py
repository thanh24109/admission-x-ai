"""OCR engine adapter and provider implementations for Task 2.2.1.

Follows:
- CPU-only execution with ONNX Runtime CPUExecutionProvider.
- Threading restrictions (intra-op: 2, inter-op: 1).
- Session reuse across pages (no reinitialization per page).
- Protocol-based decoupling for clean test mocking.
"""

from __future__ import annotations

import logging
import threading
import time
from typing import Any, Protocol

import numpy as np

logger = logging.getLogger(__name__)


class OCRProvider(Protocol):
    """Protocol defining the interface for OCR recognition adapters."""

    def recognize(
        self, image: np.ndarray
    ) -> tuple[list[tuple[list[list[float]], str, float]], float]:
        """Perform OCR recognition on an RGB/BGR numpy image array.

        Returns:
            A tuple of:
            - list of (polygon_4_points, text, confidence_0_to_1)
            - elapsed_time_seconds
        """
        ...

    def model_info(self) -> dict[str, str]:
        """Return metadata about the recognition model."""
        ...

    def engine_info(self) -> dict[str, str]:
        """Return metadata about the underlying engine runtime."""
        ...


class RapidOCRProvider:
    """Production CPU-only OCR provider using RapidOCR and PP-OCRv6 Small ONNX models."""

    _instance: RapidOCRProvider | None = None
    _lock = threading.Lock()

    def __init__(
        self,
        intra_op_threads: int = 2,
        inter_op_threads: int = 1,
        language: str = "vi",
    ) -> None:
        self.language = language
        self.intra_op_threads = intra_op_threads
        self.inter_op_threads = inter_op_threads
        self._engine: Any = None
        self._init_engine()

    def _init_engine(self) -> None:
        """Initialize the underlying RapidOCR engine with CPU thread limits."""
        try:
            from rapidocr import EngineType, ModelType, OCRVersion, RapidOCR

            # Configure PP-OCRv6 Small on CPU with ONNX Runtime
            params = {
                "EngineConfig.onnxruntime.intra_op_num_threads": self.intra_op_threads,
                "EngineConfig.onnxruntime.inter_op_num_threads": self.inter_op_threads,
                "EngineConfig.onnxruntime.use_cuda": False,
                "Det.engine_type": EngineType.ONNXRUNTIME,
                "Det.ocr_version": OCRVersion.PPOCRV6,
                "Det.model_type": ModelType.SMALL,
                "Rec.engine_type": EngineType.ONNXRUNTIME,
                "Rec.ocr_version": OCRVersion.PPOCRV6,
                "Rec.model_type": ModelType.SMALL,
                "Rec.lang_type": self.language,
                "Cls.engine_type": EngineType.ONNXRUNTIME,
            }
            self._engine = RapidOCR(params=params)
            logger.info("RapidOCR initialized with PP-OCRv6 Small ONNX CPU engine")
        except Exception as exc:
            logger.error("Failed to initialize RapidOCR with PP-OCRv6 Small: %s", exc)
            raise RuntimeError(
                f"RapidOCR initialization failed for PP-OCRv6 Small: {exc}"
            ) from exc

    @classmethod
    def get_shared_instance(
        cls,
        intra_op_threads: int = 2,
        inter_op_threads: int = 1,
        language: str = "vi",
    ) -> RapidOCRProvider:
        """Retrieve a thread-safe singleton instance to avoid repeated model loading."""
        with cls._lock:
            if cls._instance is None:
                cls._instance = cls(
                    intra_op_threads=intra_op_threads,
                    inter_op_threads=inter_op_threads,
                    language=language,
                )
            return cls._instance

    def recognize(
        self, image: np.ndarray
    ) -> tuple[list[tuple[list[list[float]], str, float]], float]:
        """Execute text detection and recognition on an image."""
        start_time = time.perf_counter()
        if self._engine is None:
            raise RuntimeError("RapidOCR engine is not initialized")

        # Run OCR steps through RapidOCR call
        output = self._engine(image)
        elapsed = time.perf_counter() - start_time

        results: list[tuple[list[list[float]], str, float]] = []
        if output is None or not hasattr(output, "boxes") or output.boxes is None:
            return results, elapsed

        boxes = output.boxes
        txts = output.txts or []
        scores = output.scores or []

        for i, box in enumerate(boxes):
            text = str(txts[i]) if i < len(txts) else ""
            score = float(scores[i]) if i < len(scores) else 0.0
            # box is a 4x2 array: [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]
            poly = [[float(pt[0]), float(pt[1])] for pt in box]
            results.append((poly, text, score))

        return results, elapsed

    def model_info(self) -> dict[str, str]:
        """Return information about the recognition and detection models."""
        return {
            "model_family": "PP-OCRv6",
            "model_size": "small",
            "det_model": "PP-OCRv6_det_small.onnx",
            "det_sha256": "090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f",
            "rec_model": "PP-OCRv6_rec_small.onnx",
            "rec_sha256": "6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884",
            "cls_model": "ch_ppocr_mobile_v2.0_cls_mobile.onnx",
            "target_language": self.language,
            "license": "Apache-2.0",
        }

    def engine_info(self) -> dict[str, str]:
        """Return engine runtime attributes."""
        return {
            "wrapper": "rapidocr",
            "version": "3.10.0",
            "backend": "onnxruntime",
            "provider": "CPUExecutionProvider",
            "intra_op_threads": str(self.intra_op_threads),
            "inter_op_threads": str(self.inter_op_threads),
        }


class MockOCRProvider:
    """Mock OCR provider for offline, deterministic unit tests."""

    def __init__(
        self,
        canned_results: list[tuple[list[list[float]], str, float]] | None = None,
        latency_seconds: float = 0.005,
    ) -> None:
        self.canned_results = canned_results
        self.latency_seconds = latency_seconds

    def recognize(
        self, image: np.ndarray
    ) -> tuple[list[tuple[list[list[float]], str, float]], float]:
        """Return deterministic test responses."""
        if self.canned_results is not None:
            return self.canned_results, self.latency_seconds

        # Generate a synthetic result based on image dimensions
        _h, w = image.shape[:2]
        poly = [[10.0, 10.0], [w - 10.0, 10.0], [w - 10.0, 40.0], [10.0, 40.0]]
        synthetic = [(poly, "TRƯỜNG ĐẠI HỌC ĐIỆN LỰC", 0.98)]
        return synthetic, self.latency_seconds

    def model_info(self) -> dict[str, str]:
        return {
            "model_family": "Mock-PP-OCRv6",
            "model_size": "small",
            "det_model": "mock_det.onnx",
            "det_sha256": "mock_det_sha",
            "rec_model": "mock_rec.onnx",
            "rec_sha256": "mock_rec_sha",
            "target_language": "vi",
            "license": "MIT",
        }

    def engine_info(self) -> dict[str, str]:
        return {
            "wrapper": "mock_ocr",
            "version": "1.0.0",
            "backend": "synthetic",
            "provider": "MockCPU",
        }
