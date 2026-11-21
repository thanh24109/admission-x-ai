#!/usr/bin/env python3
"""Local Benchmark Evaluation for PhoBERT Router (Step B3.4).

Runs the 135 blind Test queries through the local ONNX quantized model,
measures real CPU latency, calculates Confusion Matrix and Risk Metrics.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

# Add apps/api to path
ROOT_DIR = Path(__file__).resolve().parents[2]
API_DIR = ROOT_DIR / "apps" / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from app.ai.routing.phobert import PhoBERTRouter  # noqa: E402
from app.ai.routing.rules import RouteLabel  # noqa: E402


def run_benchmark() -> None:
    test_file = ROOT_DIR / "ml" / "phobert" / "data" / "test.jsonl"
    if not test_file.exists():
        print(f"Error: {test_file} not found!")
        return

    router = PhoBERTRouter()
    if not router.is_ready():
        print("Error: PhoBERT router is not ready! Check artifacts/router/")
        return

    print("=== BẮT ĐẦU CHẤM ĐIỂM NGHIỆM THU TRÊN TẬP TEST 135 CÂU (CPU LOCAL) ===")
    router.load()

    with open(test_file, "r", encoding="utf-8") as f:
        records = [json.loads(line) for line in f if line.strip()]

    print(f"Tổng số mẫu kiểm thử: {len(records)} câu (45 Simple, 45 Multi-Step, 45 Out-of-Scope)")

    labels_map = {
        "simple_retrieval": 0,
        "multi_step_retrieval": 1,
        "out_of_scope": 2,
    }

    correct = 0
    per_class_total = {"simple_retrieval": 0, "multi_step_retrieval": 0, "out_of_scope": 0}
    per_class_correct = {"simple_retrieval": 0, "multi_step_retrieval": 0, "out_of_scope": 0}

    # Confusion Matrix: 3x3
    cm = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
    latencies: list[float] = []

    for r in records:
        text = r["question"]
        gold_label = r["label"]
        gold_id = labels_map[gold_label]
        per_class_total[gold_label] += 1

        t0 = time.perf_counter()
        probs = router.predict_proba(text)
        latency_ms = (time.perf_counter() - t0) * 1000
        latencies.append(latency_ms)

        pred_label, _ = max(probs.items(), key=lambda x: x[1])
        pred_id = labels_map.get(pred_label, 0)
        cm[gold_id][pred_id] += 1

        if pred_label == gold_label:
            correct += 1
            per_class_correct[gold_label] += 1

    total = len(records)
    acc = correct / total
    avg_latency = sum(latencies) / len(latencies)

    # Risk Metrics
    risk_1_count = cm[1][0]  # multi misclassified as simple
    risk_1_pct = (risk_1_count / 45) * 100
    risk_2_count = cm[0][1]  # simple misclassified as multi
    risk_2_pct = (risk_2_count / 45) * 100
    risk_3_count = cm[0][2] + cm[1][2]  # academic misclassified as out
    risk_3_pct = (risk_3_count / 90) * 100

    print("\n" + "=" * 70)
    print("               BÁO CÁO NGHIỆM THU GIAI ĐOẠN 3 (CPU LOCAL)")
    print("=" * 70)
    print(f"Độ chính xác tổng thể (Accuracy) : {acc:.2%} ({correct}/{total} câu)")
    print(f"Độ trễ suy luận trung bình (CPU) : {avg_latency:.1f} ms/câu")
    print("-" * 70)
    print("Độ chính xác theo từng nhóm:")
    for lbl in ["simple_retrieval", "multi_step_retrieval", "out_of_scope"]:
        c_acc = per_class_correct[lbl] / per_class_total[lbl]
        print(f"  • {lbl:<22} : {c_acc:.2%} ({per_class_correct[lbl]}/{per_class_total[lbl]})")
    print("-" * 70)
    print("Kiểm soát 3 Cổng Rủi Ro Nghiệp Vụ:")
    pass_r1 = "✅ ĐẠT" if risk_1_pct < 5.0 else "❌ KHÔNG ĐẠT"
    pass_r2 = "✅ ĐẠT" if risk_2_pct < 10.0 else "❌ KHÔNG ĐẠT"
    pass_r3 = "✅ ĐẠT" if risk_3_pct < 1.0 else "❌ KHÔNG ĐẠT"

    print(f"  • RỦI RO 1 (Phức tạp đoán nhầm Dễ)  : {risk_1_count:2d}/45 ({risk_1_pct:.1f}%) [Mục tiêu < 5%]  -> {pass_r1}")
    print(f"  • RỦI RO 2 (Dễ đoán nhầm Phức tạp)  : {risk_2_count:2d}/45 ({risk_2_pct:.1f}%) [Mục tiêu < 10%] -> {pass_r2}")
    print(f"  • RỦI RO 3 (Học vụ đoán nhầm Ngoài): {risk_3_count:2d}/90 ({risk_3_pct:.1f}%) [Mục tiêu ~ 0%]  -> {pass_r3}")
    print("-" * 70)
    print("Ma trận nhầm lẫn thực tế (Confusion Matrix):")
    print(f"                   Dự đoán Simple   Dự đoán Multi   Dự đoán Out")
    print(f"  Thực tế Simple   :     {cm[0][0]:2d}              {cm[0][1]:2d}              {cm[0][2]:2d}")
    print(f"  Thực tế Multi    :     {cm[1][0]:2d}              {cm[1][1]:2d}              {cm[1][2]:2d}")
    print(f"  Thực tế Out-Scope:     {cm[2][0]:2d}              {cm[2][1]:2d}              {cm[2][2]:2d}")
    print("=" * 70)


if __name__ == "__main__":
    run_benchmark()
