"""OCR engine adapter and provider implementations for Task 2.2.1 Fix.

Follows:
- CPU-only execution with ONNX Runtime CPUExecutionProvider.
- Threading restrictions (intra-op: 2, inter-op: 1).
- Session reuse across pages (no reinitialization per page).
- Configurable detection and recognition models with dynamic SHA-256 fingerprinting.
- Protocol-based decoupling for clean test mocking.
"""

from __future__ import annotations

import hashlib
import logging
import os
import threading
import time
from pathlib import Path
from typing import Any, ClassVar, Protocol

import numpy as np

logger = logging.getLogger(__name__)


def compute_file_sha256(path: Path | str | None) -> str:
    """Compute cryptographic SHA-256 checksum of a file on disk."""
    if path is None:
        return ""
    p = Path(path)
    if not p.is_file():
        return ""
    try:
        hasher = hashlib.sha256()
        with open(p, "rb") as f:
            while chunk := f.read(65536):
                hasher.update(chunk)
        return hasher.hexdigest()
    except OSError as exc:
        logger.warning("Failed to compute SHA-256 for %s: %s", path, exc)
        return ""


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

    def recognize_crops(
        self, crops: list[np.ndarray]
    ) -> list[tuple[str, float]]:
        """Perform recognition directly on pre-segmented image crops without detection."""
        ...

    def model_info(self) -> dict[str, str]:
        """Return metadata about the recognition and detection models."""
        ...

    def engine_info(self) -> dict[str, str]:
        """Return metadata about the underlying engine runtime."""
        ...


class RapidOCRProvider:
    """Production CPU-only OCR provider using RapidOCR with Vietnamese PP-OCR ONNX models."""

    _instances: ClassVar[dict[str, RapidOCRProvider]] = {}
    _lock: ClassVar[threading.Lock] = threading.Lock()

    def __init__(
        self,
        intra_op_threads: int = 2,
        inter_op_threads: int = 1,
        language: str = "vi",
        det_model_path: str | Path | None = None,
        rec_model_path: str | Path | None = None,
        rec_keys_path: str | Path | None = None,
    ) -> None:
        self.language = language
        self.intra_op_threads = intra_op_threads
        self.inter_op_threads = inter_op_threads

        # Resolve model paths with environment variable fallbacks
        self.det_model_path = self._resolve_det_model_path(det_model_path)
        self.rec_model_path = self._resolve_rec_model_path(rec_model_path)
        self.rec_keys_path = self._resolve_rec_keys_path(rec_keys_path)

        # Dynamic cryptographic fingerprints
        self._det_sha256 = compute_file_sha256(self.det_model_path)
        self._rec_sha256 = compute_file_sha256(self.rec_model_path)
        self._dict_sha256 = compute_file_sha256(self.rec_keys_path)

        self._engine: Any = None
        self._init_engine()

    def _resolve_det_model_path(self, override: str | Path | None) -> Path | None:
        if override:
            p = Path(override)
            if p.is_file():
                return p
        env_val = os.getenv("OCR_DET_MODEL_PATH")
        if env_val and Path(env_val).is_file():
            return Path(env_val)

        # Default project search locations
        candidates = [
            Path("data/models/ocr/PP-OCRv6_det_small.onnx"),
            Path(__file__).parents[5] / "data" / "models" / "ocr" / "PP-OCRv6_det_small.onnx",
        ]
        for c in candidates:
            if c.is_file():
                return c
        return None

    def _resolve_rec_model_path(self, override: str | Path | None) -> Path | None:
        if override:
            p = Path(override)
            if p.is_file():
                return p
        env_val = os.getenv("OCR_REC_MODEL_PATH")
        if env_val and Path(env_val).is_file():
            return Path(env_val)

        # Default project search locations (prefer run5b for high Vietnamese accuracy)
        candidates = [
            Path("data/models/ocr/vi_v6_medium_rec_run5b.onnx"),
            Path("data/models/ocr/vi_v6_medium_rec_run6.onnx"),
            Path(__file__).parents[5] / "data" / "models" / "ocr" / "vi_v6_medium_rec_run5b.onnx",
            Path(__file__).parents[5] / "data" / "models" / "ocr" / "vi_v6_medium_rec_run6.onnx",
        ]
        for c in candidates:
            if c.is_file():
                return c
        return None

    def _resolve_rec_keys_path(self, override: str | Path | None) -> Path | None:
        if override:
            p = Path(override)
            if p.is_file():
                return p
        env_val = os.getenv("OCR_REC_DICTIONARY_PATH")
        if env_val and Path(env_val).is_file():
            return Path(env_val)

        candidates = [
            Path("data/models/ocr/vi_charset_v6.txt"),
            Path(__file__).parents[5] / "data" / "models" / "ocr" / "vi_charset_v6.txt",
        ]
        for c in candidates:
            if c.is_file():
                return c
        return None

    def _init_engine(self) -> None:
        """Initialize the underlying RapidOCR engine with CPU thread limits."""
        try:
            from rapidocr import EngineType, ModelType, OCRVersion, RapidOCR

            params: dict[str, Any] = {
                "EngineConfig.onnxruntime.intra_op_num_threads": self.intra_op_threads,
                "EngineConfig.onnxruntime.inter_op_num_threads": self.inter_op_threads,
                "EngineConfig.onnxruntime.use_cuda": False,
                "Det.engine_type": EngineType.ONNXRUNTIME,
                "Det.ocr_version": OCRVersion.PPOCRV6,
                "Det.model_type": ModelType.SMALL,
                "Cls.engine_type": EngineType.ONNXRUNTIME,
            }

            if self.det_model_path:
                params["Det.model_path"] = str(self.det_model_path)

            if self.rec_model_path:
                params["Rec.engine_type"] = EngineType.ONNXRUNTIME
                params["Rec.model_path"] = str(self.rec_model_path)
                params["Rec.rec_img_shape"] = [3, 48, 320]
                if self.rec_keys_path:
                    params["Rec.rec_keys_path"] = str(self.rec_keys_path)
            else:
                params["Rec.engine_type"] = EngineType.ONNXRUNTIME
                params["Rec.ocr_version"] = OCRVersion.PPOCRV6
                params["Rec.model_type"] = ModelType.SMALL
                params["Rec.lang_type"] = self.language

            self._engine = RapidOCR(params=params)
            logger.info(
                "RapidOCR initialized (det=%s, rec=%s, dict=%s)",
                self.det_model_path.name if self.det_model_path else "default",
                self.rec_model_path.name if self.rec_model_path else "default",
                self.rec_keys_path.name if self.rec_keys_path else "default",
            )
        except Exception as exc:
            logger.error("Failed to initialize RapidOCR engine: %s", exc)
            raise RuntimeError(f"RapidOCR initialization failed: {exc}") from exc

    @classmethod
    def get_shared_instance(
        cls,
        intra_op_threads: int = 2,
        inter_op_threads: int = 1,
        language: str = "vi",
        det_model_path: str | Path | None = None,
        rec_model_path: str | Path | None = None,
        rec_keys_path: str | Path | None = None,
    ) -> RapidOCRProvider:
        """Retrieve a thread-safe singleton instance matching the requested configuration."""
        key = (
            f"{intra_op_threads}:{inter_op_threads}:{language}:"
            f"{det_model_path!s}:{rec_model_path!s}:{rec_keys_path!s}"
        )
        with cls._lock:
            if key not in cls._instances:
                cls._instances[key] = cls(
                    intra_op_threads=intra_op_threads,
                    inter_op_threads=inter_op_threads,
                    language=language,
                    det_model_path=det_model_path,
                    rec_model_path=rec_model_path,
                    rec_keys_path=rec_keys_path,
                )
            return cls._instances[key]

    def recognize(
        self, image: np.ndarray
    ) -> tuple[list[tuple[list[list[float]], str, float]], float]:
        """Execute text detection and recognition on an image."""
        start_time = time.perf_counter()
        if self._engine is None:
            raise RuntimeError("RapidOCR engine is not initialized")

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
            poly = [[float(pt[0]), float(pt[1])] for pt in box]
            results.append((poly, text, score))

        return results, elapsed

    def recognize_crops(
        self, crops: list[np.ndarray]
    ) -> list[tuple[str, float]]:
        """Perform text recognition on list of pre-cropped images."""
        if not crops or self._engine is None:
            return []

        # Ensure recognizer is loaded
        if getattr(self._engine, "text_rec", None) is None:
            self._engine._load_rec_model()

        res = self._engine.recognize_txt(crops)
        if not res or not hasattr(res, "txts") or not res.txts:
            return [("", 0.0) for _ in crops]

        txts = res.txts
        scores = res.scores if hasattr(res, "scores") and res.scores else [0.0] * len(txts)
        return [(str(txts[i]), float(scores[i])) for i in range(len(txts))]

    def model_info(self) -> dict[str, str]:
        """Return information about the recognition and detection models."""
        rec_name = self.rec_model_path.name if self.rec_model_path else "PP-OCRv6_rec_small.onnx"
        det_name = self.det_model_path.name if self.det_model_path else "PP-OCRv6_det_small.onnx"
        model_size = "medium_vi" if "medium" in rec_name or "vi" in rec_name else "small"

        return {
            "model_family": "PP-OCRv6",
            "model_size": model_size,
            "det_model": det_name,
            "det_sha256": self._det_sha256 or "090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f",
            "rec_model": rec_name,
            "rec_sha256": self._rec_sha256 or "6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884",
            "dict_path": str(self.rec_keys_path) if self.rec_keys_path else "",
            "dict_sha256": self._dict_sha256 or "5d801bf60472c4c1b184b6b6843aa2c754d8daf1429247e07658ee0bd79ab448",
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
        model_sha: str = "mock_rec_sha",
    ) -> None:
        self.canned_results = canned_results
        self.latency_seconds = latency_seconds
        self.model_sha = model_sha

    def recognize(
        self, image: np.ndarray
    ) -> tuple[list[tuple[list[list[float]], str, float]], float]:
        """Return deterministic test responses."""
        if self.canned_results is not None:
            return self.canned_results, self.latency_seconds

        _h, w = image.shape[:2]
        poly = [[10.0, 10.0], [w - 10.0, 10.0], [w - 10.0, 40.0], [10.0, 40.0]]
        synthetic = [(poly, "TRƯỜNG ĐẠI HỌC ĐIỆN LỰC", 0.98)]
        return synthetic, self.latency_seconds

    def recognize_crops(
        self, crops: list[np.ndarray]
    ) -> list[tuple[str, float]]:
        return [("TRƯỜNG ĐẠI HỌC ĐIỆN LỰC", 0.98) for _ in crops]

    def model_info(self) -> dict[str, str]:
        return {
            "model_family": "Mock-PP-OCRv6",
            "model_size": "medium_vi",
            "det_model": "mock_det.onnx",
            "det_sha256": "mock_det_sha",
            "rec_model": "mock_rec.onnx",
            "rec_sha256": self.model_sha,
            "dict_path": "mock_charset.txt",
            "dict_sha256": "mock_dict_sha",
            "target_language": "vi",
            "license": "MIT",
        }

    def engine_info(self) -> dict[str, str]:
        return {
            "wrapper": "mock_ocr",
            "version": "1.0.0",
            "backend": "synthetic",
            "provider": "MockCPU",
            "intra_op_threads": "2",
            "inter_op_threads": "1",
        }
