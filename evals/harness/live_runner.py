"""Live benchmark: runs the academic golden set through the real question pipeline.

Each case of `evals/datasets/academic_rag_v1.jsonl` goes through `services.rag.pipeline.run_turn`
(the same call as POST /chat) with the models and settings of the environment, as the seeded
dev student (`DEV_STUDENT_EMAIL`), so the agent may run. Nothing is written: every case runs in
its own session that is rolled back (the FAQ use counter included).

Needs DATABASE_URL, OPENAI_API_KEY and the mock corpus indexed (`npm run seed:mock-corpus`).
Every case costs model calls.

    PYTHONPATH=apps/api:. uv run python -m evals.harness.live_runner --label baseline

Scores per case:
- route: the router's own label for the question (`ROUTER_MODE`), before any scope guard.
- outcome: what the student got (answer, handover, out_of_scope, clarify) against `expect`.
- facts / derived: share of the expected strings found in the answer (case, spaces and accents
  ignored).
- cited: for answers, whether a citation names a document of the case's evidence.
"""

from __future__ import annotations

import argparse
import asyncio
import inspect
import json
import re
import statistics
import time
import unicodedata
from collections import defaultdict
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.ai.intents import UserProfile
from app.ai.routing.dispatcher import route_academic_query
from app.core.config import settings
from app.db import session as db_session
from app.db.models import User
from app.services.rag.pipeline import run_turn
from sqlalchemy import func, select

from evals.academic.corpus import load_corpus
from evals.academic.golden import GoldenCase, load_golden

REPORTS = Path(__file__).resolve().parents[1] / "reports" / "live"

OUTCOME_BY_SOURCE = {
    "faq": "answer",
    "rag": "answer",
    "agent": "answer",
    "handover": "handover",
    "unavailable": "handover",
    "out_of_scope": "out_of_scope",
    "clarify": "clarify",
}


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", text).strip()


def _share(expected: list[str], answer: str) -> float | None:
    if not expected:
        return None
    body = _norm(answer)
    return sum(1 for item in expected if _norm(item) in body) / len(expected)


@dataclass
class CaseResult:
    id: str
    question: str
    expect_route: str
    expect: str
    route: str
    route_confidence: float
    final_route: str
    source: str
    outcome: str
    route_ok: bool
    outcome_ok: bool
    facts: float | None
    derived: float | None
    cited: bool | None
    agent_used: bool
    latency_ms: int
    wall_ms: int
    total_tokens: int
    answer: str
    citations: list[dict[str, Any]] = field(default_factory=list)
    flow: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None


async def _router_label(question: str) -> tuple[str, float]:
    decision = route_academic_query(question)
    if inspect.isawaitable(decision):
        decision = await decision
    return decision.label.value, float(decision.confidence)


async def _run_case(
    case: GoldenCase,
    user: User,
    titles: dict[str, str],
) -> CaseResult:
    route, route_confidence = await _router_label(case.question)
    route_ok = route == case.route
    evidence_titles = {_norm(titles[e.doc]) for e in case.evidence if e.doc in titles}
    started = time.perf_counter()
    try:
        async with db_session.AsyncSessionLocal() as db:
            try:
                result = await run_turn(
                    db,
                    case.question,
                    user_id=user.id,
                    history=[],
                    profile=UserProfile(
                        academic_year=user.academic_year,
                        department=user.department,
                        class_name=user.class_name,
                    ),
                )
            finally:
                await db.rollback()
    except Exception as exc:  # noqa: BLE001 - one failing case must not stop the run
        return CaseResult(
            id=case.id,
            question=case.question,
            expect_route=case.route,
            expect=case.expect,
            route=route,
            route_confidence=route_confidence,
            final_route="",
            source="error",
            outcome="error",
            route_ok=route_ok,
            outcome_ok=False,
            facts=None,
            derived=None,
            cited=None,
            agent_used=False,
            latency_ms=0,
            wall_ms=int((time.perf_counter() - started) * 1000),
            total_tokens=0,
            answer="",
            error=f"{type(exc).__name__}: {str(exc)[:200]}",
        )
    wall_ms = int((time.perf_counter() - started) * 1000)
    source = result.source.value
    outcome = OUTCOME_BY_SOURCE.get(source, source)
    is_answer = outcome == "answer"
    cited: bool | None = None
    if is_answer and evidence_titles and source != "faq":
        cited = any(
            _norm(c.get("title", "")) in evidence_titles for c in result.citations
        )
    return CaseResult(
        id=case.id,
        question=case.question,
        expect_route=case.route,
        expect=case.expect,
        route=route,
        route_confidence=round(route_confidence, 3),
        final_route=result.route_decision,
        source=source,
        outcome=outcome,
        route_ok=route_ok,
        outcome_ok=outcome == case.expect,
        facts=_share(case.facts, result.answer) if case.expect == "answer" else None,
        derived=_share(case.derived, result.answer)
        if case.expect == "answer"
        else None,
        cited=cited,
        agent_used=source == "agent" or bool(result.tool_calls),
        latency_ms=result.latency_ms,
        wall_ms=wall_ms,
        total_tokens=result.total_tokens,
        answer=result.answer,
        citations=result.citations,
        flow=result.flow,
    )


def _mean(values: list[float]) -> float | None:
    return round(statistics.fmean(values), 3) if values else None


def summarize(results: list[CaseResult]) -> dict[str, Any]:
    def block(rows: list[CaseResult]) -> dict[str, Any]:
        facts = [r.facts for r in rows if r.facts is not None]
        derived = [r.derived for r in rows if r.derived is not None]
        cited = [r.cited for r in rows if r.cited is not None]
        walls = sorted(r.wall_ms for r in rows)
        return {
            "cases": len(rows),
            "route_accuracy": _mean([float(r.route_ok) for r in rows]),
            "outcome_accuracy": _mean([float(r.outcome_ok) for r in rows]),
            "facts_recall": _mean(facts),
            "facts_all_found": _mean([float(f == 1.0) for f in facts]),
            "derived_recall": _mean(derived),
            "citation_hit": _mean([float(c) for c in cited]),
            "agent_share": _mean([float(r.agent_used) for r in rows]),
            "errors": sum(1 for r in rows if r.error),
            "wall_ms_median": int(statistics.median(walls)) if walls else None,
            "wall_ms_p90": walls[int(len(walls) * 0.9) - 1]
            if len(walls) >= 10
            else None,
            "tokens_mean": _mean([float(r.total_tokens) for r in rows]),
        }

    groups: dict[str, list[CaseResult]] = defaultdict(list)
    for row in results:
        groups[f"{row.expect_route} / {row.expect}"].append(row)
    confusion: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for row in results:
        confusion[row.expect_route][row.route] += 1
    return {
        "overall": block(results),
        "groups": {name: block(rows) for name, rows in sorted(groups.items())},
        "route_confusion": {k: dict(v) for k, v in confusion.items()},
    }


def _settings_snapshot() -> dict[str, Any]:
    keys = (
        "router_mode",
        "router_threshold",
        "phobert_model_path",
        "intent_mode",
        "openai_chat_models",
        "openai_embedding_model",
        "rag_top_k",
        "rag_min_similarity",
        "faq_min_similarity",
        "agent_max_steps",
        "agent_max_tool_calls",
    )
    snapshot = {key: getattr(settings, key, None) for key in keys}
    for key in ("phobert_model_file", "agent_escalation"):
        if hasattr(settings, key):
            snapshot[key] = getattr(settings, key)
    return {
        k: (v if isinstance(v, (str, int, float, bool, type(None))) else str(v))
        for k, v in snapshot.items()
    }


def _markdown(
    label: str, meta: dict[str, Any], summary: dict[str, Any], results: list[CaseResult]
) -> str:
    def pct(value: float | None) -> str:
        return "–" if value is None else f"{value * 100:.1f}%"

    cols = (
        "cases",
        "route_accuracy",
        "outcome_accuracy",
        "facts_recall",
        "facts_all_found",
        "derived_recall",
        "citation_hit",
        "agent_share",
        "wall_ms_median",
        "tokens_mean",
    )
    lines = [
        f"# Live benchmark: {label}",
        "",
        f"- Run: {meta['finished_at']}",
        f"- Settings: `{json.dumps(meta['settings'], ensure_ascii=False)}`",
        "",
        "| Group | " + " | ".join(cols) + " |",
        "|---" * (len(cols) + 1) + "|",
    ]
    rows = [("overall", summary["overall"]), *summary["groups"].items()]
    for name, block in rows:
        cells = []
        for col in cols:
            value = block[col]
            if col in ("cases", "wall_ms_median"):
                cells.append("–" if value is None else str(value))
            elif col == "tokens_mean":
                cells.append("–" if value is None else f"{value:.0f}")
            else:
                cells.append(pct(value))
        lines.append(f"| {name} | " + " | ".join(cells) + " |")
    lines += ["", "## Router confusion (expected → predicted)", ""]
    for expected, predicted in summary["route_confusion"].items():
        lines.append(f"- {expected}: {predicted}")
    misses = [
        r for r in results if not r.outcome_ok or (r.facts is not None and r.facts < 1)
    ]
    lines += [
        "",
        f"## Cases to look at ({len(misses)})",
        "",
        "| id | route (expected → got) | outcome (expected → got) | facts | question |",
        "|---|---|---|---|---|",
    ]
    for r in misses:
        facts = "–" if r.facts is None else f"{r.facts:.2f}"
        lines.append(
            f"| {r.id} | {r.expect_route} → {r.route} | {r.expect} → {r.outcome} | "
            f"{facts} | {r.question} |"
        )
    return "\n".join(lines) + "\n"


async def main_async(args: argparse.Namespace) -> int:
    if db_session.init_db() is None or db_session.AsyncSessionLocal is None:
        print("DATABASE_URL is not set: the live benchmark needs the database.")
        return 2
    cases = load_golden()
    if args.only:
        wanted = set(args.only.split(","))
        cases = [c for c in cases if c.id in wanted]
    if args.limit:
        cases = cases[: args.limit]
    titles = {doc.key: doc.title for doc in load_corpus()}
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

    semaphore = asyncio.Semaphore(args.concurrency)
    done = 0

    async def guarded(case: GoldenCase) -> CaseResult:
        nonlocal done
        async with semaphore:
            result = await _run_case(case, user, titles)
        done += 1
        mark = "ok " if result.outcome_ok else "BAD"
        print(
            f"[{done:3}/{len(cases)}] {mark} {case.id:5} {result.route:20} "
            f"{result.outcome:12} {result.wall_ms:6} ms",
            flush=True,
        )
        return result

    started_at = datetime.now(UTC).isoformat(timespec="seconds")
    results = await asyncio.gather(*(guarded(case) for case in cases))
    results.sort(key=lambda r: r.id)
    summary = summarize(results)
    meta = {
        "label": args.label,
        "started_at": started_at,
        "finished_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "dataset": "academic_rag_v1",
        "settings": _settings_snapshot(),
    }
    out = REPORTS / args.label
    out.mkdir(parents=True, exist_ok=True)
    (out / "results.json").write_text(
        json.dumps(
            {"meta": meta, "summary": summary, "cases": [asdict(r) for r in results]},
            ensure_ascii=False,
            indent=1,
        ),
        encoding="utf-8",
    )
    (out / "summary.md").write_text(
        _markdown(args.label, meta, summary, results), encoding="utf-8"
    )
    print(json.dumps(summary["overall"], indent=1))
    print(f"Report: {out}")
    await db_session.close_db()
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--label", required=True, help="report folder under evals/reports/live"
    )
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--limit", type=int, default=0, help="first N cases only")
    parser.add_argument("--only", default="", help="comma-separated case ids")
    return asyncio.run(main_async(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
