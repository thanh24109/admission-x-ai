#!/usr/bin/env python3
"""ONNX Export and Quantization for PhoBERT Router (Step B3.2).

Exports a trained PhoBERT PyTorch checkpoint to:
1. model.onnx (FP32 ONNX graph)
2. model_quantized.onnx (INT8 encoder weights, per channel; classifier head and embeddings kept
   in float). The API loads model.onnx unless PHOBERT_MODEL_FILE names the INT8 file.
"""

from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Any

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("phobert_export_onnx")


def export_and_quantize(model_dir: Path, output_dir: Path, max_length: int = 128) -> None:
    try:
        import onnx
        import torch
        from onnxruntime.quantization import QuantType, quantize_dynamic
        from transformers import AutoModelForSequenceClassification, AutoTokenizer
    except ImportError as e:
        logger.error("Missing export dependencies (torch, onnx, onnxruntime, transformers): %s", e)
        return

    output_dir.mkdir(parents=True, exist_ok=True)

    logger.info("Loading PyTorch model from %s ...", model_dir)
    tokenizer = AutoTokenizer.from_pretrained(str(model_dir), use_fast=False)
    model = AutoModelForSequenceClassification.from_pretrained(str(model_dir))
    cpu_model = model.to("cpu").eval()

    class OnnxExportWrapper(torch.nn.Module):
        def __init__(self, m):
            super().__init__()
            self.m = m

        def forward(self, input_ids, attention_mask):
            out = self.m(input_ids=input_ids, attention_mask=attention_mask, return_dict=False)
            return out[0]

    wrapper = OnnxExportWrapper(cpu_model)

    # Dummy inputs for ONNX tracing
    dummy_text = "Mỗi học kỳ chính sinh viên được đăng ký tối đa bao nhiêu tín chỉ?"
    dummy_inputs = tokenizer(
        dummy_text,
        return_tensors="pt",
        max_length=max_length,
        padding="max_length",
        truncation=True,
    )
    dummy_cpu = {k: v.to("cpu") for k, v in dummy_inputs.items()}

    onnx_path = output_dir / "model.onnx"
    quantized_path = output_dir / "model_quantized.onnx"

    logger.info("Exporting to ONNX: %s ...", onnx_path)
    import inspect
    sig_export = inspect.signature(torch.onnx.export)
    export_kwargs: dict[str, Any] = {
        "f": str(onnx_path),
        "input_names": ["input_ids", "attention_mask"],
        "output_names": ["logits"],
        "dynamic_axes": {
            "input_ids": {0: "batch_size", 1: "sequence_length"},
            "attention_mask": {0: "batch_size", 1: "sequence_length"},
            "logits": {0: "batch_size"},
        },
        "opset_version": 14,
    }
    if "dynamo" in sig_export.parameters:
        export_kwargs["dynamo"] = False
    if "do_constant_folding" in sig_export.parameters:
        export_kwargs["do_constant_folding"] = True

    torch.onnx.export(
        wrapper,
        (dummy_cpu["input_ids"], dummy_cpu["attention_mask"]),
        **export_kwargs,
    )

    # Validate ONNX model
    onnx_model = onnx.load(str(onnx_path))
    onnx.checker.check_model(onnx_model)
    logger.info("ONNX export succeeded. Model graph verified.")

    # INT8 dynamic quantization of the encoder's weight matrices only. Quantizing everything
    # (embeddings and the classifier head included, per-tensor) cost 8 points of accuracy on the
    # test split (95.6% -> 87.4%); per-channel weights with the classifier head and the
    # embeddings kept in float lose about one case in 135 (94.8%).
    logger.info("Quantizing ONNX model to INT8: %s ...", quantized_path)
    classifier_nodes = [n.name for n in onnx_model.graph.node if "/classifier/" in n.name]
    quantize_dynamic(
        model_input=str(onnx_path),
        model_output=str(quantized_path),
        weight_type=QuantType.QInt8,
        per_channel=True,
        op_types_to_quantize=["MatMul", "Gemm"],
        nodes_to_exclude=classifier_nodes,
    )
    logger.info(
        "Check the INT8 file before using it (PHOBERT_MODEL_FILE=model_quantized.onnx): "
        "compare both files on data/test.jsonl; keep model.onnx if accuracy drops."
    )

    # Copy / save tokenizer and config files to output_dir
    tokenizer.save_pretrained(str(output_dir))

    # Save id2label mapping
    id2label = getattr(model.config, "id2label", {
        0: "simple_retrieval",
        1: "multi_step_retrieval",
        2: "out_of_scope",
    })
    with open(output_dir / "id2label.json", "w", encoding="utf-8") as f:
        json.dump(id2label, f, indent=2, ensure_ascii=False)

    fp32_size_mb = onnx_path.stat().st_size / (1024 * 1024)
    int8_size_mb = quantized_path.stat().st_size / (1024 * 1024)
    logger.info("FP32 model size: %.2f MB", fp32_size_mb)
    logger.info("INT8 quantized model size: %.2f MB (Reduced by %.1f%%)", int8_size_mb, (1 - int8_size_mb / fp32_size_mb) * 100)


def main() -> None:
    parser = argparse.ArgumentParser(description="Export PhoBERT to ONNX + INT8")
    parser.add_argument(
        "--model_dir",
        type=str,
        default="ml/phobert/artifacts/router",
        help="Directory containing PyTorch model",
    )
    parser.add_argument(
        "--output_dir",
        type=str,
        default="ml/phobert/artifacts/router",
        help="Output directory for ONNX models",
    )
    parser.add_argument("--max_length", type=int, default=128)
    args = parser.parse_args()

    export_and_quantize(Path(args.model_dir), Path(args.output_dir), args.max_length)


if __name__ == "__main__":
    main()
