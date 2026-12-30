"""A/B benchmark of the EPU corpus: plain RAG against RAG + PhoBERT + intent step.

Runs the golden questions of `evals/epu/golden.py` through `services.rag.pipeline.run_turn` (the
call behind POST /chat) against the real database and models, as the seeded dev student with an
empty profile (the cohort comes from the question only, so the runs do not depend on the
account). Nothing is written: each case runs in a session that is rolled back.

    PYTHONPATH=apps/api:. uv run python -m evals.harness.epu_runner --config A --label a1
    PYTHONPATH=apps/api:. uv run python -m evals.harness.epu_runner --config B --label b1

Configurations (they override the .env for the run; the agent stays off in both):
    A  ROUTER_MODE=off,     INTENT_MODE=off      plain RAG
    B  ROUTER_MODE=phobert, INTENT_MODE=on       PhoBERT router, then the intent step: search
                                                 queries in the documents' terms

Scores per case:
- outcome: what the student got (answer, documents, refuse, not_found, personal, clarify,
  greeting), right when it is one of the case's `expect`.
- found: rank (1-8) of the first retrieved passage of an evidence document containing its phrase,
  from the same hybrid search the answer uses (independent of A/B: no rewrite without history).
- cited: an answer cites a document of the evidence (FAQ answers are not judged).
- judge: verdict of a stronger model against the expected answer (evals/epu/judge.py): correct 1,
  partial 0.5, wrong 0.
- numbers: the numbers of the expected answer appear in the answer ("08" = "8", "1,60" = "1.6").
- docs: a document request lists a document of the evidence.

Reports go to evals/reports/live/<label>/ (gitignored): results.json and summary.md.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import statistics
import time
from collections import defaultdict
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.ai.embeddings import embedding_provider_from_settings
from app.ai.intents import UserProfile
from app.core.config import settings
from app.db import session as db_session
from app.db.models import User
from app.services.rag import retrieval
from app.services.rag.pipeline import run_turn, student_cohort
from sqlalchemy import func, select

from evals.epu.golden import HELDOUT_FILE, RAG_FILE, ROUTING_FILE, EpuCase, load
from evals.epu.judge import JUDGE_MODEL, judge_cases, judged, score

REPORTS = Path(__file__).resolve().parents[1] / "reports" / "live"

CONFIGS = {
    "A": {"router_mode": "off", "intent_mode": "off", "agent_enabled": False},
    "B": {"router_mode": "phobert", "intent_mode": "on", "agent_enabled": False},
}

SETTINGS_KEYS = (
    "router_mode", "router_threshold", "phobert_model_file", "intent_mode", "agent_enabled",
    "openai_chat_models", "gemini_chat_models", "chat_model_order", "embedding_model",
    "rag_retrieval_mode", "rag_vector_weight", "rag_extra_query_weight", "rag_top_k", "rag_min_similarity",
    "faq_min_similarity",
)  # fmt: skip

FOUND_TOP = 5  # "found" counts a passage in the first five, as in crawldataepu


def outcome_of(source: str, status: str) -> str:
    """What the student got, from the answer's source and status."""
    if status == "greeting":
        return "greeting"
    if source == "faq":
        return "answer"
    if source == "documents" or status == "document_request":
        return "documents"
    if source == "out_of_scope" or status == "out_of_scope":
        return "refuse"
    if source == "personal" or status == "personal":
        return "personal"
    if source == "clarify":
        return "clarify"
    if source in ("rag", "agent") and status in ("", "answered"):
        return "answer"
    return "not_found"


_NUMBER = re.compile(r"\d+(?:[.,]\d+)*")


def _numbers(text: str) -> set[str]:
    """Numbers written comparably: thousands dots dropped, decimal comma → dot, zeros trimmed."""
    out = set()
    for raw in _NUMBER.findall(text):
        value = raw
        if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", value):  # 530.000
            value = value.replace(".", "")
        value = value.replace(",", ".")
        if "." in value:
            whole, _, frac = value.partition(".")
            frac = frac.rstrip("0")
            value = f"{int(whole)}.{frac}" if frac else str(int(whole))
        else:
            value = str(int(value))
        out.add(value)
    return out


def numbers_found(expected: str, answer: str) -> bool | None:
    wanted = _numbers(expected)
    return None if not wanted else wanted <= _numbers(answer)


@dataclass
class CaseResult:
    id: str
    set: str
    group: str
    question: str
    expect: list[str]
    outcome: str
    outcome_ok: bool
    source: str
    status: str
    route: str
    route_reason: str
    found_rank: int | None  # None: not measured (no phrase evidence)
    cited: bool | None
    numbers: bool | None
    docs: bool | None
    wall_ms: int
    total_tokens: int
    answer: str
    expected_answer: str
    citations: list[dict[str, Any]] = field(default_factory=list)
    flow: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None
    # LLM judge (evals/epu/judge.py): correct | partial | wrong; None when not judged.
    verdict: str | None = None
    verdict_reason: str = ""


async def _found_rank(db, provider, case: EpuCase) -> int | None:
    phrases = [e for e in case.evidence if e.quote]
    if not phrases or "answer" not in case.expect:
        return None
    found = await retrieval.search(
        db,
        provider,
        case.question,
        top_k=settings.rag_top_k,
        min_similarity=settings.rag_min_similarity,
        cohort=student_cohort(case.question, case.question, [], None),
        mode=settings.rag_retrieval_mode,
        vector_weight=settings.rag_vector_weight,
        add_new_cohort=False,
    )
    for rank, source in enumerate(found.sources, 1):
        if any(e.doc == source.doc_code and e.quote in source.content for e in phrases):
            return rank
    return 99


async def run_case(
    case: EpuCase, user: User, provider, *, measure_found: bool = True
) -> CaseResult:
    started = time.perf_counter()
    try:
        async with db_session.AsyncSessionLocal() as db:
            try:
                found_rank = (
                    await _found_rank(db, provider, case) if measure_found else None
                )
                started = time.perf_counter()  # the turn alone
                result = await run_turn(
                    db,
                    case.question,
                    user_id=user.id,
                    history=[],
                    profile=UserProfile(),
                )
            finally:
                await db.rollback()
    except Exception as exc:  # noqa: BLE001 - one failing case must not stop the run
        return CaseResult(
            id=case.id, set=case.set, group=case.group, question=case.question,
            expect=case.expect, outcome="error", outcome_ok=False, source="error", status="",
            route="", route_reason="", found_rank=None, cited=None, numbers=None, docs=None,
            wall_ms=int((time.perf_counter() - started) * 1000), total_tokens=0, answer="",
            expected_answer=case.answer, error=f"{type(exc).__name__}: {str(exc)[:200]}",
        )  # fmt: skip
    source = result.source.value
    outcome = outcome_of(source, result.status)
    text = " ".join([result.answer, *(p.get("text", "") for p in result.points)])
    judged = outcome == "answer" and "answer" in case.expect
    cited = None
    if judged and source != "faq" and case.docs:
        cited = any(c.get("doc_code") in case.docs for c in result.citations)
    docs = None
    if "documents" in case.expect:
        docs = any(d.get("doc_code") in case.docs for d in result.documents)
    return CaseResult(
        id=case.id,
        set=case.set,
        group=case.group,
        question=case.question,
        expect=case.expect,
        outcome=outcome,
        outcome_ok=outcome in case.expect,
        source=source,
        status=result.status,
        route=result.route_decision,
        route_reason=result.route_reason,
        found_rank=found_rank,
        cited=cited,
        numbers=numbers_found(case.answer, text) if judged else None,
        docs=docs,
        wall_ms=int((time.perf_counter() - started) * 1000),
        total_tokens=result.total_tokens,
        answer=result.answer,
        expected_answer=case.answer,
        citations=result.citations,
        flow=result.flow,
    )


def _rate(values: list[bool]) -> float | None:
    return round(sum(values) / len(values), 3) if values else None


def block(rows: list[CaseResult]) -> dict[str, Any]:
    ranks = [r.found_rank for r in rows if r.found_rank is not None]
    walls = sorted(r.wall_ms for r in rows)
    return {
        "cases": len(rows),
        "outcome_ok": _rate([r.outcome_ok for r in rows]),
        "found_top5": _rate([rank <= FOUND_TOP for rank in ranks]),
        "found_top8": _rate([rank <= 8 for rank in ranks]),
        "judge": score([asdict(r) for r in rows]),
        "cited": _rate([r.cited for r in rows if r.cited is not None]),
        "numbers": _rate([r.numbers for r in rows if r.numbers is not None]),
        "docs": _rate([r.docs for r in rows if r.docs is not None]),
        "errors": sum(1 for r in rows if r.error),
        "wall_ms_median": int(statistics.median(walls)) if walls else None,
        "tokens_mean": round(statistics.fmean(r.total_tokens for r in rows))
        if rows
        else None,
    }


def summarize(results: list[CaseResult]) -> dict[str, Any]:
    by_group: dict[str, list[CaseResult]] = defaultdict(list)
    by_set: dict[str, list[CaseResult]] = defaultdict(list)
    for row in results:
        by_group[f"{row.set}/{row.group}"].append(row)
        by_set[row.set].append(row)
    outcomes: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for row in results:
        outcomes["|".join(row.expect)][row.outcome] += 1
    return {
        "overall": block(results),
        "sets": {name: block(rows) for name, rows in sorted(by_set.items())},
        "groups": {name: block(rows) for name, rows in sorted(by_group.items())},
        "outcomes": {k: dict(v) for k, v in outcomes.items()},
    }


COLUMNS = (
    "cases", "outcome_ok", "judge", "found_top5", "cited", "numbers", "docs", "wall_ms_median",
    "tokens_mean", "errors",
)  # fmt: skip


def markdown(label: str, meta: dict[str, Any], summary: dict[str, Any], results) -> str:
    def cell(col: str, value: Any) -> str:
        if value is None:
            return "–"
        if col in ("cases", "wall_ms_median", "tokens_mean", "errors"):
            return str(value)
        return f"{value * 100:.0f}%"

    lines = [
        f"# EPU benchmark: {label} (cấu hình {meta['config']})",
        "",
        f"- Run: {meta['finished_at']}",
        f"- Settings: `{json.dumps(meta['settings'], ensure_ascii=False)}`",
        "",
        "| | " + " | ".join(COLUMNS) + " |",
        "|---" * (len(COLUMNS) + 1) + "|",
    ]
    rows = [
        ("**overall**", summary["overall"]),
        *((f"**{k}**", v) for k, v in summary["sets"].items()),
        *summary["groups"].items(),
    ]
    for name, data in rows:
        lines.append(
            f"| {name} | " + " | ".join(cell(c, data[c]) for c in COLUMNS) + " |"
        )
    lines += ["", "## Kết quả theo kỳ vọng (expect → got)", ""]
    for expected, got in summary["outcomes"].items():
        lines.append(f"- {expected}: {got}")
    misses = [
        r
        for r in results
        if not r.outcome_ok or r.docs is False or r.verdict in ("partial", "wrong")
    ]  # fmt: skip
    lines += [
        "",
        f"## Câu cần xem ({len(misses)})",
        "",
        "| id | expect → got | giám khảo | found | cited | route | question | lý do |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for r in misses:
        mark = {True: "✓", False: "✗", None: "–"}
        lines.append(
            f"| {r.id} | {'|'.join(r.expect)} → {r.outcome} | {r.verdict or '–'} | "
            f"{r.found_rank or '–'} | {mark[r.cited]} | {r.route} | {r.question} | "
            f"{r.verdict_reason} |"
        )
    return "\n".join(lines) + "\n"


def select_cases(dataset: str, only: str, limit: int) -> list[EpuCase]:
    files = {
        "rag": [RAG_FILE],
        "routing": [ROUTING_FILE],
        "heldout": [HELDOUT_FILE],
        "all": [RAG_FILE, ROUTING_FILE, HELDOUT_FILE],
    }
    cases = [case for path in files[dataset] for case in load(path)]
    if only:
        wanted = set(only.split(","))
        cases = [c for c in cases if c.id in wanted]
    return cases[:limit] if limit else cases


async def main_async(args: argparse.Namespace) -> int:
    for key, value in CONFIGS[args.config].items():
        setattr(settings, key, value)
    if db_session.init_db() is None or db_session.AsyncSessionLocal is None:
        print("DATABASE_URL is not set: the benchmark needs the database.")
        return 2
    cases = select_cases(args.dataset, args.only, args.limit)
    async with db_session.AsyncSessionLocal() as db:
        user = await db.scalar(
            select(User).where(
                func.lower(User.email) == settings.dev_student_email.lower()
            )
        )
    if user is None:
        print(
            f"Student {settings.dev_student_email} not found: run `npm run seed:dev -- --apply`."
        )
        return 2
    provider = embedding_provider_from_settings(settings)

    semaphore = asyncio.Semaphore(args.concurrency)
    done = 0

    async def guarded(case: EpuCase) -> CaseResult:
        nonlocal done
        async with semaphore:
            result = await run_case(
                case, user, provider, measure_found=not args.no_found
            )
        done += 1
        mark = "ok " if result.outcome_ok else "BAD"
        print(
            f"[{done:3}/{len(cases)}] {mark} {case.id:4} {result.outcome:10} "
            f"found={result.found_rank or '-':<3} {result.wall_ms:6} ms",
            flush=True,
        )
        return result

    started_at = datetime.now(UTC).isoformat(timespec="seconds")
    results = sorted(
        await asyncio.gather(*(guarded(c) for c in cases)), key=lambda r: r.id
    )
    rows = [asdict(r) for r in results]
    await judge_cases(rows, {c.id: [e.quote for e in c.evidence if e.quote] for c in cases})
    for result, row in zip(results, rows, strict=True):
        if judged(row):
            result.verdict = row["verdict"]
            result.verdict_reason = row["verdict_reason"]
    summary = summarize(results)
    meta = {
        "label": args.label,
        "config": args.config,
        "dataset": args.dataset,
        "judge_model": JUDGE_MODEL,
        "started_at": started_at,
        "finished_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "settings": {key: getattr(settings, key) for key in SETTINGS_KEYS},
    }
    out = REPORTS / args.label
    out.mkdir(parents=True, exist_ok=True)
    (out / "results.json").write_text(
        json.dumps(
            {"meta": meta, "summary": summary, "cases": [asdict(r) for r in results]},
            ensure_ascii=False,
            indent=1,
            default=str,
        ),
        encoding="utf-8",
    )
    (out / "summary.md").write_text(
        markdown(args.label, meta, summary, results), encoding="utf-8"
    )
    print(json.dumps(summary["overall"], indent=1))
    print(f"Report: {out}")
    await db_session.close_db()
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--config", choices=sorted(CONFIGS), required=True)
    parser.add_argument(
        "--label", required=True, help="report folder under evals/reports/live"
    )
    parser.add_argument("--dataset", choices=("rag", "routing", "heldout", "all"), default="all")
    parser.add_argument("--concurrency", type=int, default=3)
    parser.add_argument("--limit", type=int, default=0, help="first N cases only")
    parser.add_argument(
        "--no-found",
        action="store_true",
        help="skip the retrieval rank (same in A and B; one more search per question)",
    )
    parser.add_argument("--only", default="", help="comma-separated case ids")
    return asyncio.run(main_async(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
