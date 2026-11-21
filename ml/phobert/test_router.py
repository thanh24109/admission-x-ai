#!/usr/bin/env python3
"""Interactive test script for PhoBERT Router (Step B3.4).

Usage:
    python ml/phobert/test_router.py "Câu hỏi cần test"
    python ml/phobert/test_router.py (chế độ nhập câu hỏi liên tục)
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

# Add apps/api to PYTHONPATH
ROOT_DIR = Path(__file__).resolve().parents[2]
API_DIR = ROOT_DIR / "apps" / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from app.ai.routing import route_academic_query
from app.core.config import settings


def test_query(query: str) -> None:
    t0 = time.perf_counter()
    decision = route_academic_query(query)
    latency_ms = (time.perf_counter() - t0) * 1000

    print("=" * 70)
    print(f"Câu hỏi     : {query}")
    print(f"Chế độ cấu hình : {settings.router_mode} (Ngưỡng: {settings.router_threshold})")
    print(f"Nhãn dự đoán: {decision.label.value.upper()}")
    print(f"Độ tự tin   : {decision.confidence:.2%}")
    print(f"Độ trễ      : {latency_ms:.1f} ms")
    print(f"Chi tiết    : {decision.reason}")
    print("=" * 70 + "\n")


def main() -> None:
    if len(sys.argv) > 1:
        query = " ".join(sys.argv[1:])
        test_query(query)
        return

    print("=== CHƯƠNG TRÌNH KIỂM THỬ BỘ ĐỊNH TUYẾN PHOBERT ROUTER ===")
    print(f"Chế độ hiện tại (ROUTER_MODE): {settings.router_mode}")
    print("Nhập câu hỏi để kiểm tra (hoặc gõ 'exit'/'quit' để thoát):\n")

    sample_questions = [
        "Mỗi học kỳ chính sinh viên được đăng ký tối đa bao nhiêu tín chỉ?",
        "Nếu bị cảnh báo học tập thì có được xét học bổng khuyến khích không?",
        "Thời tiết Hà Nội hôm nay thế nào?",
        "học phí",
    ]
    print("--- Chạy thử 4 câu hỏi mẫu ---")
    for q in sample_questions:
        test_query(q)

    while True:
        try:
            user_input = input("Nhập câu hỏi của bạn: ").strip()
            if not user_input or user_input.lower() in ("exit", "quit", "q"):
                print("Tạm biệt!")
                break
            test_query(user_input)
        except (KeyboardInterrupt, EOFError):
            print("\nĐã thoát.")
            break


if __name__ == "__main__":
    main()
