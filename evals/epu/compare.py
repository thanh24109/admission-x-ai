"""Thesis table: plain RAG (A) against RAG + PhoBERT + intent (B), question by question.

    PYTHONPATH=apps/api:. uv run python -m evals.epu.compare --a <label A> --b <label B>

Reads evals/reports/live/<label>/results.json of two epu_runner runs over the same questions and
writes evals/reports/live/compare-<A>-<B>.md: overall and per-set scores, the questions where the
two differ, and a sign test on them (are the differences more than chance?).
"""

from __future__ import annotations

import argparse
import json
from math import comb
from typing import Any

from evals.epu.judge import SCORES
from evals.harness.epu_runner import REPORTS

METRICS = (
    (
        "quality",
        "Điểm chất lượng (câu cần trả lời: giám khảo; câu khác: đúng cách xử lý)",
    ),
    ("outcome_ok", "Xử lý đúng kiểu (trả lời / từ chối / hỏi lại…)"),
    ("judge", "Câu trả lời đúng theo giám khảo (đúng 1, thiếu 0,5)"),
    ("cited", "Trích đúng văn bản căn cứ"),
)


def quality(case: dict[str, Any]) -> float:
    if case.get("verdict"):
        return SCORES[case["verdict"]]
    return 1.0 if case["outcome_ok"] else 0.0


def _value(case: dict[str, Any], metric: str) -> float | None:
    if metric == "quality":
        return quality(case)
    if metric == "judge":
        return SCORES[case["verdict"]] if case.get("verdict") else None
    value = case[metric]
    return None if value is None else float(value)


def mean(cases: list[dict[str, Any]], metric: str) -> float | None:
    values = [v for case in cases if (v := _value(case, metric)) is not None]
    return sum(values) / len(values) if values else None


def sign_test(better: int, worse: int) -> float:
    """Two-sided exact sign test: chance of a split at least this uneven if A = B."""
    n = better + worse
    if n == 0:
        return 1.0
    tail = sum(comb(n, k) for k in range(max(better, worse), n + 1)) / 2**n
    return min(1.0, 2 * tail)


def _median(values: list[float]) -> float:
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


def report(a: dict[str, Any], b: dict[str, Any]) -> str:
    by_a, by_b = ({c["id"]: c for c in run["cases"]} for run in (a, b))
    ids = sorted(by_a.keys() & by_b.keys())
    rows_a, rows_b = [by_a[i] for i in ids], [by_b[i] for i in ids]

    def cells(metric: str, left, right) -> str:
        x, y = mean(left, metric), mean(right, metric)
        if x is None or y is None:
            return "– | – | –"
        return f"{x * 100:.1f}% | {y * 100:.1f}% | {(y - x) * 100:+.1f}"

    better = [i for i in ids if quality(by_b[i]) > quality(by_a[i])]
    worse = [i for i in ids if quality(by_b[i]) < quality(by_a[i])]
    lines = [
        f"# So sánh A ({a['meta']['label']}) và B ({b['meta']['label']})",
        "",
        f"{len(ids)} câu hỏi chung. A = RAG thường; B = RAG + PhoBERT + nhận diện ý định.",
        "",
        "| Chỉ số | A | B | Chênh |",
        "|---|---|---|---|",
        *(f"| {name} | {cells(key, rows_a, rows_b)} |" for key, name in METRICS),
    ]
    for key, name in (
        ("wall_ms", "Thời gian giữa (giây)"),
        ("total_tokens", "Token giữa"),
    ):
        x, y = _median([c[key] for c in rows_a]), _median([c[key] for c in rows_b])
        unit = 1000 if key == "wall_ms" else 1
        lines.append(
            f"| {name} | {x / unit:.1f} | {y / unit:.1f} | {(y - x) / unit:+.1f} |"
        )
    lines += [
        "",
        "## Điểm chất lượng theo nhóm",
        "",
        "| Nhóm | Số câu | A | B | Chênh |",
        "|---|---|---|---|---|",
    ]
    for group in sorted({f"{c['set']}/{c['group']}" for c in rows_a}):
        left = [c for c in rows_a if f"{c['set']}/{c['group']}" == group]
        right = [by_b[c["id"]] for c in left]
        lines.append(f"| {group} | {len(left)} | {cells('quality', left, right)} |")
    lines += [
        "",
        f"## Câu khác nhau: B tốt hơn {len(better)}, A tốt hơn {len(worse)}",
        "",
        f"Kiểm định dấu hai phía: p = {sign_test(len(better), len(worse)):.3f} (dưới 0,05 mới coi là khác biệt thật).",
        "",
        "| Câu | A | B | Câu hỏi |",
        "|---|---|---|---|",
    ]
    for i in better + worse:
        left, right = by_a[i], by_b[i]
        lines.append(
            f"| {i} | {left.get('verdict') or left['outcome']} | "
            f"{right.get('verdict') or right['outcome']} | {left['question']} |"
        )
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--a", required=True)
    parser.add_argument("--b", required=True)
    args = parser.parse_args()
    runs = [
        json.loads((REPORTS / label / "results.json").read_text(encoding="utf-8"))
        for label in (args.a, args.b)
    ]
    text = report(*runs)
    out = REPORTS / f"compare-{args.a}-{args.b}.md"
    out.write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
