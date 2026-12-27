"""How well the intent step (NLU) understands the EPU golden questions, without answering them.

Each question goes through `app.ai.intents.nlu.understand` (one model call, the same prompt as in
the chat) and the intent it picks is checked:
- a question answered by documents: the intent's categories include the category of one of the
  evidence documents (catalog topic of the corpus);
- a vague question (expect clarify): the intent is "chưa rõ";
- a clearly out-of-scope question (expect refuse only): the intent is "ngoài phạm vi";
- the crawldataepu out-of-scope group (refuse, not found or personal): a system intent (out of
  scope or school information), never a study intent;
- greetings are skipped (answered before the intent step).

    PYTHONPATH=apps/api:. uv run python -m evals.epu.nlu_check --label nlu1

Report: evals/reports/live/<label>/nlu.md and nlu.json (gitignored).
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import json
from collections import defaultdict
from dataclasses import asdict, dataclass
from pathlib import Path

from app.ai.intents.frame import OUT_OF_SCOPE, UNCLEAR
from app.ai.intents.nlu import understand
from app.ai.intents.registry import get_registry
from app.ai.llm.chat_models import ChatModels
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.gemini import GeminiClient
from app.core.config import settings
from app.core.slug import slugify
from app.services.epu_corpus import TOPICS
from app.services.rag.pipeline import _pool

from evals.epu.golden import RAG_FILE, ROUTING_FILE, EpuCase, load

REPO = Path(__file__).resolve().parents[2]
REPORTS = REPO / "evals" / "reports" / "live"
SCHOOL = "he_thong.thong_tin_truong"


def doc_categories() -> dict[str, str]:
    """Corpus document code → category slug (data/catalog.csv)."""
    with (REPO / "data" / "catalog.csv").open(encoding="utf-8-sig", newline="") as handle:
        return {row["id"]: slugify(TOPICS[row["chu_de"]]) for row in csv.DictReader(handle)}


@dataclass
class NluResult:
    id: str
    group: str
    question: str
    expected: str  # what was checked, for people
    intent: str
    secondary: list[str]
    confidence: str
    source: str  # llm | rules (fallback)
    ok: bool
    ok_any: bool  # main, secondary or candidate intent fits


def judge(case: EpuCase, intents: list[str], categories: dict[str, str]) -> tuple[str, bool, bool]:
    registry = get_registry()
    main, rest = intents[0], intents[1:]

    def fits(intent: str) -> bool:
        if "clarify" in case.expect:
            return intent == UNCLEAR
        if case.expect == ["refuse"]:
            return intent == OUT_OF_SCOPE
        if case.group == "ngoai_pham_vi":
            return intent in (OUT_OF_SCOPE, SCHOOL)
        wanted = {categories[d] for d in case.docs if d in categories}
        spec = registry.intents.get(intent)
        return bool(spec and wanted & set(spec.categories))

    if "clarify" in case.expect:
        expected = UNCLEAR
    elif case.expect == ["refuse"]:
        expected = OUT_OF_SCOPE
    elif case.group == "ngoai_pham_vi":
        expected = f"{OUT_OF_SCOPE} | {SCHOOL}"
    else:
        expected = ", ".join(sorted({categories.get(d, d) for d in case.docs}))
    return expected, fits(main), any(fits(i) for i in [main, *rest])


async def main_async(args: argparse.Namespace) -> int:
    cases = [c for path in (RAG_FILE, ROUTING_FILE) for c in load(path)]
    # Greetings and document requests are answered before the intent step in the chat.
    cases = [c for c in cases if "greeting" not in c.expect and "documents" not in c.expect]
    if args.only:
        cases = [c for c in cases if c.id in set(args.only.split(","))]
    categories = doc_categories()
    registry = get_registry()
    openai = (
        OpenAIChat(
            settings.openai_api_key,
            base_url=settings.openai_api_base,
            timeout=settings.openai_timeout_seconds,
        )
        if settings.openai_models
        else None
    )
    gemini = (
        GeminiClient(
            settings.gemini_api_key or "",
            base_url=settings.gemini_api_base,
            timeout=settings.gemini_chat_timeout_seconds,
        )
        if settings.gemini_chat_model_list
        else None
    )
    semaphore = asyncio.Semaphore(args.concurrency)
    results: list[NluResult] = []
    async with ChatModels(openai, gemini) as models:
        pool = _pool()

        async def one(case: EpuCase) -> None:
            async with semaphore:
                frame = await understand(models.generate_json, pool, registry, case.question)
            intents = [frame.intent, *frame.secondary_intents, *frame.candidate_intents]
            expected, ok, ok_any = judge(case, intents, categories)
            results.append(
                NluResult(
                    case.id, f"{case.set}/{case.group}", case.question, expected, frame.intent,
                    intents[1:], frame.confidence, frame.source, ok, ok_any,
                )
            )  # fmt: skip
            print(f"{'ok ' if ok else 'BAD'} {case.id:4} {frame.intent:36} {case.question[:60]}")

        await asyncio.gather(*(one(c) for c in cases))
        tokens = models.total_tokens
    results.sort(key=lambda r: r.id)
    groups: dict[str, list[NluResult]] = defaultdict(list)
    for r in results:
        groups[r.group].append(r)

    def rate(rows: list[NluResult], key: str) -> str:
        return f"{sum(getattr(r, key) for r in rows)}/{len(rows)}"

    lines = [
        f"# NLU check: {args.label}",
        "",
        (
            f"- Questions: {len(results)} · tokens: {tokens} · fallback to rules: "
            f"{sum(r.source == 'rules' for r in results)}"
        ),
        "",
        "| group | main intent right | main or other intent right |",
        "|---|---|---|",
        f"| **overall** | {rate(results, 'ok')} | {rate(results, 'ok_any')} |",
        *(
            f"| {g} | {rate(rows, 'ok')} | {rate(rows, 'ok_any')} |"
            for g, rows in sorted(groups.items())
        ),
        "",
        "## Wrong main intent",
        "",
        "| id | got | expected | question |",
        "|---|---|---|---|",
        *(
            f"| {r.id} | {r.intent} | {r.expected} | {r.question} |"
            for r in results
            if not r.ok
        ),
    ]
    out = REPORTS / args.label
    out.mkdir(parents=True, exist_ok=True)
    (out / "nlu.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (out / "nlu.json").write_text(
        json.dumps([asdict(r) for r in results], ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"\nMain intent right: {rate(results, 'ok')} · any: {rate(results, 'ok_any')}")
    print(f"Report: {out / 'nlu.md'}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--label", required=True)
    parser.add_argument("--concurrency", type=int, default=5)
    parser.add_argument("--only", default="")
    return asyncio.run(main_async(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
