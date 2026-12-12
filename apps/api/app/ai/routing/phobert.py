"""PhoBERT ONNX Router for academic query classification (Step B3.3).

Loads quantized ONNX PhoBERT weights for high-throughput, low-latency CPU inference.
Enforces confidence threshold gating (default 0.75) for ambiguous queries.
"""

from __future__ import annotations

import json
import logging
from math import exp
from pathlib import Path
from typing import Any

from app.ai.routing.rules import RouteDecision, RouteLabel
from app.core.config import settings

logger = logging.getLogger("phobert_router")

try:
    import onnxruntime as ort
except ImportError:
    ort = None  # type: ignore[assignment]

try:
    from transformers import AutoTokenizer
except ImportError:
    AutoTokenizer = None  # type: ignore[assignment]


class PhoBERTRouter:
    """ONNX-powered PhoBERT classifier with confidence threshold gating."""

    def __init__(
        self,
        model_dir: Path | str | None = None,
        threshold: float | None = None,
    ) -> None:
        self.model_dir = Path(model_dir or settings.phobert_model_path)
        self.threshold = threshold if threshold is not None else settings.router_threshold
        self._session: Any = None
        self._tokenizer: Any = None
        self._id2label: dict[int, str] = {
            0: "simple_retrieval",
            1: "multi_step_retrieval",
            2: "out_of_scope",
        }
        self._initialized = False
        self.loaded_file: str | None = None

    def is_ready(self) -> bool:
        """Checks if onnxruntime is installed and ONNX model file exists."""
        if ort is None or AutoTokenizer is None:
            return False

        if not self.model_dir.exists():
            return False

        return self._model_file() is not None

    def _model_file(self) -> Path | None:
        """The ONNX file to load: `phobert_model_file` (default model.onnx), else the other one."""
        preferred = self.model_dir / (settings.phobert_model_file or "model.onnx")
        if preferred.exists():
            return preferred
        for name in ("model.onnx", "model_quantized.onnx"):
            candidate = self.model_dir / name
            if candidate.exists():
                return candidate
        return None

    def load(self) -> None:
        """Loads ONNX inference session and tokenizer."""
        if self._initialized:
            return

        if not self.is_ready():
            raise RuntimeError(
                f"PhoBERT model weights not ready at {self.model_dir} or dependencies missing."
            )

        model_file = self._model_file()

        # Load ID2LABEL mapping if present
        meta_file = self.model_dir / "id2label.json"
        if meta_file.exists():
            try:
                with open(meta_file, "r", encoding="utf-8") as f:
                    raw_mapping = json.load(f)
                    self._id2label = {int(k): str(v) for k, v in raw_mapping.items()}
            except (json.JSONDecodeError, OSError) as exc:
                logger.warning("Could not read id2label.json (%s), using default mapping", exc)

        logger.info("Initializing PhoBERT ONNX session from %s", model_file)
        opts = ort.SessionOptions()
        opts.inter_op_num_threads = 1
        opts.intra_op_num_threads = 2
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

        self._session = ort.InferenceSession(
            str(model_file),
            sess_options=opts,
            providers=["CPUExecutionProvider"],
        )
        self._tokenizer = AutoTokenizer.from_pretrained(str(self.model_dir), use_fast=False)
        self.loaded_file = model_file.name
        self._initialized = True

    def predict_proba(self, text: str) -> dict[str, float]:
        """Calculates softmax probability distribution over router classes."""
        if not self._initialized:
            self.load()

        inputs = self._tokenizer(
            text,
            max_length=128,
            padding="max_length",
            truncation=True,
            return_tensors="np",
        )
        ort_inputs = {
            "input_ids": inputs["input_ids"],
            "attention_mask": inputs["attention_mask"],
        }
        outputs = self._session.run(None, ort_inputs)
        logits = outputs[0][0]  # shape: [num_classes]

        # Stable softmax
        max_logit = max(logits)
        exp_logits = [exp(val - max_logit) for val in logits]
        sum_exp = sum(exp_logits)
        probs = [val / sum_exp for val in exp_logits]

        return {self._id2label.get(i, f"class_{i}"): float(prob) for i, prob in enumerate(probs)}

    def classify(self, text: str) -> RouteDecision:
        """Classifies a Vietnamese query with confidence gating."""
        probs = self.predict_proba(text)

        # Get highest probability class
        best_label, max_p = max(probs.items(), key=lambda item: item[1])

        # Confidence threshold gating (< 0.75 -> UNCERTAIN)
        if max_p < self.threshold:
            return RouteDecision(
                label=RouteLabel.UNCERTAIN,
                confidence=round(max_p, 4),
                reason=(
                    f"PhoBERT ({self.loaded_file}): độ tự tin {max_p:.2f} < ngưỡng {self.threshold:.2f} "
                    f"(dự đoán ban đầu: {best_label})"
                ),
            )

        try:
            canonical_label = RouteLabel(best_label)
        except ValueError:
            canonical_label = RouteLabel.SIMPLE_RETRIEVAL

        return RouteDecision(
            label=canonical_label,
            confidence=round(max_p, 4),
            reason=f"PhoBERT ({self.loaded_file}) dự đoán nhãn '{best_label}' với xác suất {max_p:.2f}",
        )


_ROUTER_INSTANCE: PhoBERTRouter | None = None


def get_phobert_router() -> PhoBERTRouter:
    """Returns singleton instance of PhoBERTRouter."""
    global _ROUTER_INSTANCE
    if _ROUTER_INSTANCE is None:
        _ROUTER_INSTANCE = PhoBERTRouter()
    return _ROUTER_INSTANCE
