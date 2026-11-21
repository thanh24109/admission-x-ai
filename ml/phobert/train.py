#!/usr/bin/env python3
"""Fine-tuning pipeline for PhoBERT Router (Step B3.2).

Fine-tunes vinai/phobert-base-v2 on 900 balanced Vietnamese academic queries
with Early Stopping, Evaluation on Test set, and Metric reporting.
"""

from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Any

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("phobert_train")

LABEL2ID: dict[str, int] = {
    "simple_retrieval": 0,
    "multi_step_retrieval": 1,
    "out_of_scope": 2,
}
ID2LABEL: dict[int, str] = {v: k for k, v in LABEL2ID.items()}


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                records.append(json.loads(line))
    return records


def train(args: argparse.Namespace) -> None:
    try:
        import numpy as np
        import torch
        from transformers import (
            AutoModelForSequenceClassification,
            AutoTokenizer,
            EarlyStoppingCallback,
            Trainer,
            TrainingArguments,
        )
    except ImportError as e:
        logger.error(
            "Missing ML dependencies. Please install torch, transformers, numpy, scikit-learn: %s",
            e,
        )
        return

    data_dir = Path(args.data_dir)
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    train_file = data_dir / "train.jsonl"
    val_file = data_dir / "val.jsonl"
    test_file = data_dir / "test.jsonl"

    if not (train_file.exists() and val_file.exists() and test_file.exists()):
        raise FileNotFoundError(
            f"Dataset files missing in {data_dir}. Run generate_dataset.py first."
        )

    logger.info("Loading dataset from %s ...", data_dir)
    train_records = load_jsonl(train_file)
    val_records = load_jsonl(val_file)
    test_records = load_jsonl(test_file)

    logger.info(
        "Train: %d, Val: %d, Test: %d samples",
        len(train_records),
        len(val_records),
        len(test_records),
    )

    logger.info("Loading tokenizer & model: %s", args.model_name)
    tokenizer = AutoTokenizer.from_pretrained(args.model_name, use_fast=False)
    model = AutoModelForSequenceClassification.from_pretrained(
        args.model_name,
        num_labels=len(LABEL2ID),
        id2label=ID2LABEL,
        label2id=LABEL2ID,
    )

    class TextDataset(torch.utils.data.Dataset):
        def __init__(self, records: list[dict[str, Any]]):
            texts = [r["question"] for r in records]
            labels = [LABEL2ID[r["label"]] for r in records]
            self.encodings = tokenizer(
                texts,
                truncation=True,
                padding="max_length",
                max_length=args.max_length,
                return_tensors="pt",
            )
            self.labels = torch.tensor(labels, dtype=torch.long)

        def __len__(self) -> int:
            return len(self.labels)

        def __getitem__(self, idx: int) -> dict[str, Any]:
            item = {k: v[idx] for k, v in self.encodings.items()}
            item["labels"] = self.labels[idx]
            return item

    train_dataset = TextDataset(train_records)
    val_dataset = TextDataset(val_records)
    test_dataset = TextDataset(test_records)

    def compute_metrics(eval_pred):
        logits, labels = eval_pred
        preds = np.argmax(logits, axis=1)
        acc = float((preds == labels).mean())

        # Per-class accuracy
        per_class_acc = {}
        for label_name, label_id in LABEL2ID.items():
            mask = labels == label_id
            if mask.sum() > 0:
                per_class_acc[f"acc_{label_name}"] = float((preds[mask] == labels[mask]).mean())

        # Risk metrics
        # Risk 1: multi_step misclassified as simple
        multi_mask = labels == LABEL2ID["multi_step_retrieval"]
        risk_1 = float((preds[multi_mask] == LABEL2ID["simple_retrieval"]).mean()) if multi_mask.sum() > 0 else 0.0

        # Risk 3: academic (simple or multi) misclassified as out_of_scope
        acad_mask = (labels == LABEL2ID["simple_retrieval"]) | (labels == LABEL2ID["multi_step_retrieval"])
        risk_3 = float((preds[acad_mask] == LABEL2ID["out_of_scope"]).mean()) if acad_mask.sum() > 0 else 0.0

        metrics = {
            "accuracy": acc,
            "risk_1_multi_as_simple": risk_1,
            "risk_3_academic_as_out": risk_3,
        }
        metrics.update(per_class_acc)
        return metrics

    import inspect

    candidate_args = {
        "output_dir": str(output_dir / "checkpoints"),
        "num_train_epochs": args.num_train_epochs,
        "per_device_train_batch_size": args.batch_size,
        "per_device_eval_batch_size": args.batch_size,
        "warmup_steps": 20,
        "warmup_ratio": 0.1,
        "weight_decay": 0.01,
        "learning_rate": args.learning_rate,
        "logging_steps": 10,
        "eval_strategy": "epoch",
        "evaluation_strategy": "epoch",
        "save_strategy": "epoch",
        "load_best_model_at_end": True,
        "metric_for_best_model": "accuracy",
        "greater_is_better": True,
        "save_total_limit": 2,
        "seed": 42,
        "report_to": "none",
    }
    sig = inspect.signature(TrainingArguments.__init__)
    valid_args = {k: v for k, v in candidate_args.items() if k in sig.parameters}
    if "warmup_steps" in valid_args and "warmup_ratio" in valid_args:
        valid_args.pop("warmup_ratio")
    if "eval_strategy" in valid_args and "evaluation_strategy" in valid_args:
        valid_args.pop("evaluation_strategy")

    training_args = TrainingArguments(**valid_args)

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
        callbacks=[EarlyStoppingCallback(early_stopping_patience=2)],
    )

    logger.info("Starting PhoBERT fine-tuning...")
    trainer.train()

    logger.info("Evaluating on blind Test set (135 samples)...")
    test_results = trainer.evaluate(test_dataset)
    logger.info("Test results: %s", json.dumps(test_results, indent=2))

    # Save final model and tokenizer
    logger.info("Saving best model to %s", output_dir)
    trainer.save_model(str(output_dir))
    tokenizer.save_pretrained(str(output_dir))

    # Save metadata & label mapping
    meta = {
        "model_name": args.model_name,
        "max_length": args.max_length,
        "label2id": LABEL2ID,
        "id2label": ID2LABEL,
        "test_results": {k: float(v) for k, v in test_results.items() if isinstance(v, (int, float))},
    }
    with open(output_dir / "model_meta.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)

    logger.info("Model saved successfully! Next step: run export_onnx.py to produce ONNX model.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train PhoBERT Router")
    parser.add_argument(
        "--model_name",
        type=str,
        default="vinai/phobert-base-v2",
        help="Base model from HuggingFace",
    )
    parser.add_argument(
        "--data_dir",
        type=str,
        default="ml/phobert/data",
        help="Path to folder containing train.jsonl, val.jsonl, test.jsonl",
    )
    parser.add_argument(
        "--output_dir",
        type=str,
        default="ml/phobert/artifacts/router",
        help="Output folder for trained model checkpoint",
    )
    parser.add_argument("--batch_size", type=int, default=16, help="Batch size")
    parser.add_argument("--learning_rate", type=float, default=2e-5, help="Learning rate")
    parser.add_argument("--num_train_epochs", type=int, default=5, help="Epoch count")
    parser.add_argument("--max_length", type=int, default=128, help="Token max sequence length")
    return parser.parse_args()


if __name__ == "__main__":
    train(parse_args())
