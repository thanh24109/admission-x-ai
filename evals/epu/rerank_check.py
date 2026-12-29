"""Would a cross-encoder reranker find the evidence passage higher? (no answer model, no API cost)

For every question with a phrase evidence (the three EPU question sets), the hybrid search of the
chat (same settings as the answer pipeline) returns its best `--depth` passages; the reranker
(`BAAI/bge-reranker-v2-m3`, run locally on CPU) scores each (question, passage) pair and sorts
them again. Both rankings are scored by the rank of the first passage of an evidence document
containing its phrase: Hit@1/3/5/8, MRR@8 (the chat reads the first 8) and the reranking time.

    PYTHONIOENCODING=utf-8 PYTHONPATH=apps/api:. uv run python -m evals.epu.rerank_check \
        --label rerank-1 [--dataset rag|routing|heldout|all] [--depth 30] [--max-length 512]

Report in `evals/reports/live/<label>/rerank.md` (and `rerank.json`).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import statistics
import time
from pathlib import Path
from typing import Any

from app.ai.embeddings import embedding_provider_from_settings
from app.core.config import settings
from app.db import session as db_session
from app.services.rag import retrieval
from app.services.rag.pipeline import student_cohort

from evals.epu.golden import EpuCase
from evals.harness.epu_runner import select_cases

MODEL = "BAAI/bge-reranker-v2-m3"
REPORTS = Path(__file__).resolve().parents[1] / "reports" / "live"
CUTS = (1, 3, 5, 8)


class Reranker:
    def __init__(self, max_length: int) -> None:
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        self.torch = torch
        self.max_length = max_length
        self.tokenizer = AutoTokenizer.from_pretrained(MODEL, local_files_only=True)
        self.model = AutoModelForSequenceClassification.from_pretrained(
            MODEL, local_files_only=True
        ).eval()

    def scores(self, question: str, passages: list[str], batch: int = 8) -> list[float]:
        out: list[float] = []
        with self.torch.inference_mode():
            for start in range(0, len(passages), batch):
                chunk = passages[start : start + batch]
                inputs = self.tokenizer(
                    [question] * len(chunk),
                    chunk,
                    padding=True,
                    truncation="only_second",
                    max_length=self.max_length,
                    return_tensors="pt",
                )
                out.extend(self.model(**inputs).logits.view(-1).float().tolist())
        return out


def _text(source: Any) -> str:
    heading = source.heading_path
    if isinstance(heading, list | tuple):
        heading = " > ".join(str(h) for h in heading)
    return f"{heading}\n{source.content}" if heading else source.content


def _rank(case: EpuCase, sources: list[Any]) -> int | None:
    phrases = [e for e in case.evidence if e.quote]
    for rank, source in enumerate(sources, 1):
        if any(e.doc == source.doc_code and e.quote in source.content for e in phrases):
            return rank
    return None


def metrics(ranks: list[int | None]) -> dict[str, float]:
    n = len(ranks) or 1
    result = {f"hit@{k}": sum(1 for r in ranks if r and r <= k) / n for k in CUTS}
    result["mrr@8"] = sum(1 / r for r in ranks if r and r <= 8) / n
    return result


async def run(args: argparse.Namespace) -> int:
    if db_session.init_db() is None or db_session.AsyncSessionLocal is None:
        print("DATABASE_URL is not set: the check needs the database.")
        return 2
    cases = [
        c
        for c in select_cases(args.dataset, args.only, args.limit)
        if "answer" in c.expect and any(e.quote for e in c.evidence)
    ]
    provider = embedding_provider_from_settings(settings)
    print(f"Loading {MODEL} …")
    reranker = Reranker(args.max_length)
    out = REPORTS / args.label
    out.mkdir(parents=True, exist_ok=True)
    # One line per question, written as it is measured: a stopped run resumes where it was.
    progress = out / "rerank_rows.jsonl"
    rows: list[dict[str, Any]] = []
    if progress.exists():
        rows = [
            json.loads(line)
            for line in progress.read_text(encoding="utf-8").splitlines()
        ]
    done = {row["id"] for row in rows}
    async with db_session.AsyncSessionLocal() as db:
        for i, case in enumerate(cases, 1):
            if case.id in done:
                continue
            found = await retrieval.search(
                db,
                provider,
                case.question,
                top_k=args.depth,
                min_similarity=settings.rag_min_similarity,
                cohort=student_cohort(case.question, case.question, [], None),
                mode=settings.rag_retrieval_mode,
                vector_weight=settings.rag_vector_weight,
                add_new_cohort=False,
            )
            sources = found.sources
            started = time.perf_counter()
            scores = await asyncio.to_thread(
                reranker.scores, case.question, [_text(s) for s in sources]
            )
            rerank_ms = round((time.perf_counter() - started) * 1000)
            reranked = [
                s
                for _, s in sorted(
                    zip(scores, sources, strict=True), key=lambda p: -p[0]
                )
            ]
            base, new = _rank(case, sources), _rank(case, reranked)
            row = {
                "id": case.id,
                "question": case.question,
                "base": base,
                "rerank": new,
                "passages": len(sources),
                "rerank_ms": rerank_ms,
            }
            rows.append(row)
            with progress.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(row, ensure_ascii=False) + "\n")
            print(
                f"[{i}/{len(cases)}] {case.id:<6} base={base or '-':<3} rerank={new or '-':<3} "
                f"{rerank_ms} ms"
            )

    base_m = metrics([r["base"] for r in rows])
    new_m = metrics([r["rerank"] for r in rows])
    times = [r["rerank_ms"] for r in rows]
    better = [r for r in rows if (r["rerank"] or 999) < (r["base"] or 999)]
    worse = [r for r in rows if (r["rerank"] or 999) > (r["base"] or 999)]
    meta = {
        "model": MODEL,
        "dataset": args.dataset,
        "questions": len(rows),
        "depth": args.depth,
        "max_length": args.max_length,
        "in_depth": sum(1 for r in rows if r["base"]),
        "rerank_ms_median": statistics.median(times) if times else 0,
        "rerank_ms_p90": sorted(times)[int(0.9 * (len(times) - 1))] if times else 0,
    }
    (out / "rerank.json").write_text(
        json.dumps(
            {"meta": meta, "base": base_m, "rerank": new_m, "rows": rows},
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    lines = [
        f"# Reranker check: {args.label}",
        "",
        (
            f"{MODEL}, {len(rows)} questions ({args.dataset}), reranks the top {args.depth} of the "
            f"hybrid search (evidence inside it: {meta['in_depth']}), max_length {args.max_length}."
        ),
        "",
        "| | " + " | ".join(base_m) + " |",
        "|---|" + "---|" * len(base_m),
        "| hybrid (RRF) | "
        + " | ".join(
            f"{v:.1%}" if k != "mrr@8" else f"{v:.3f}" for k, v in base_m.items()
        )
        + " |",
        "| + reranker | "
        + " | ".join(
            f"{v:.1%}" if k != "mrr@8" else f"{v:.3f}" for k, v in new_m.items()
        )
        + " |",
        "",
        (
            f"Reranking time per question: median {meta['rerank_ms_median']} ms, "
            f"p90 {meta['rerank_ms_p90']} ms. Better: {len(better)}, worse: {len(worse)}."
        ),
        "",
        "| id | hybrid | reranker | question |",
        "|---|---|---|---|",
    ]
    for r in better + worse:
        lines.append(
            f"| {r['id']} | {r['base'] or '–'} | {r['rerank'] or '–'} | {r['question']} |"
        )
    (out / "rerank.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[4:9]))
    print(f"Report: {out / 'rerank.md'}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--label", required=True)
    parser.add_argument(
        "--dataset", default="all", choices=["rag", "routing", "heldout", "all"]
    )
    parser.add_argument("--only", default="")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--depth", type=int, default=30)
    parser.add_argument("--max-length", type=int, default=512)
    return asyncio.run(run(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
