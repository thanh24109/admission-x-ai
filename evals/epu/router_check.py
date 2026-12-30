"""Router alone: PhoBERT against the keyword rules (no database, no language model).

    PYTHONPATH=apps/api:. uv run python -m evals.epu.router_check

Two views: accuracy and macro-F1 over the 135 held-back questions of ml/phobert/data/test.jsonl,
and the scope decision on the EPU questions (is a school question wrongly called out of scope,
is an out-of-scope one let through?).
"""

from __future__ import annotations

import json
import statistics
import time
from pathlib import Path

from app.ai.routing.phobert import PhoBERTRouter
from app.ai.routing.rules import classify_route

from evals.epu.golden import HELDOUT_FILE, RAG_FILE, ROUTING_FILE, load

TEST = Path(__file__).resolve().parents[2] / "ml" / "phobert" / "data" / "test.jsonl"
OUT = "out_of_scope"


def macro_f1(gold: list[str], got: list[str]) -> float:
    scores = []
    for label in sorted(set(gold)):
        hit = sum(g == p == label for g, p in zip(gold, got, strict=True))
        wrong = sum(g != p for g, p in zip(gold, got, strict=True) if label in (g, p))
        scores.append(2 * hit / (2 * hit + wrong) if hit else 0.0)
    return statistics.fmean(scores)


def main() -> None:
    router = PhoBERTRouter()
    if not router.is_ready():
        raise SystemExit("Chưa có file trọng số PhoBERT (PHOBERT_MODEL_PATH).")
    router.load()
    rows = [json.loads(line) for line in TEST.read_text(encoding="utf-8").splitlines()]
    gold = [row["label"] for row in rows]
    cases = [c for f in (RAG_FILE, ROUTING_FILE, HELDOUT_FILE) for c in load(f)]
    school = [c.question for c in cases if set(c.expect) <= {"answer", "documents"}]
    outside = [c.question for c in cases if c.expect == ["refuse"]]

    print("| Bộ định tuyến | Accuracy | Macro-F1 | Câu của trường bị coi là ngoài phạm vi | "
          "Câu ngoài phạm vi nhận ra | ms/câu |\n|---|---|---|---|---|---|")  # fmt: skip
    for name, classify in (("Luật từ khóa", classify_route), ("PhoBERT", router.classify)):
        started = time.perf_counter()
        # A below-threshold PhoBERT answer ("uncertain") counts as wrong here.
        got = [classify(row["question"]).label.value for row in rows]
        per_question = (time.perf_counter() - started) / len(rows) * 1000
        accuracy = statistics.fmean(g == p for g, p in zip(gold, got, strict=True))
        refused = [q for q in school if classify(q).label.value == OUT]
        caught = sum(classify(q).label.value == OUT for q in outside)
        print(
            f"| {name} | {accuracy:.1%} | {macro_f1(gold, got):.3f} | "
            f"{len(refused)}/{len(school)} | {caught}/{len(outside)} | {per_question:.1f} |"
        )
        for question in refused:
            print(f"  - {question}")


if __name__ == "__main__":
    main()
