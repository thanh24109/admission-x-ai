"""Golden questions for the academic RAG flow (evals/datasets/academic_rag_v1.jsonl).

Each line is one question with:
- `route`: what the router should pick (simple_retrieval, multi_step_retrieval, out_of_scope,
  uncertain; `uncertain` is the low-confidence policy state, not a trained class).
- `expect`: what the user should get: answer, handover (in scope but no document has it),
  out_of_scope or clarify.
- `evidence`: the sections that hold the answer, as {doc: corpus key, section: heading}; the
  heading is "" for the text before a document's first heading.
- `facts`: short strings an answer must contain; each appears in the evidence text.
- `derived`: values the answer must work out (sums, comparisons), not in any single section.
- `reference`: a short reference answer for human or model grading.

`validate` keeps the dataset honest: every reference points at a real section and every fact is
really in its evidence, so a failing answer is the system's fault, not the dataset's.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from app.ai.ingestion.sections import Section, split_sections

from evals.academic.corpus import MockDocument, markdown

DATASET = Path(__file__).resolve().parents[1] / "datasets" / "academic_rag_v1.jsonl"
ROUTES = ("simple_retrieval", "multi_step_retrieval", "out_of_scope", "uncertain")
EXPECTS = ("answer", "handover", "out_of_scope", "clarify")


@dataclass(frozen=True)
class Evidence:
    doc: str
    section: str


@dataclass(frozen=True)
class GoldenCase:
    id: str
    question: str
    route: str
    expect: str
    evidence: list[Evidence]
    facts: list[str]
    reference: str
    derived: list[str] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)


def load_golden(path: Path = DATASET) -> list[GoldenCase]:
    cases = []
    for number, line in enumerate(
        path.read_text(encoding="utf-8").splitlines(), start=1
    ):
        if not line.strip():
            continue
        row = json.loads(line)
        try:
            cases.append(
                GoldenCase(
                    id=row["id"],
                    question=row["question"],
                    route=row["route"],
                    expect=row["expect"],
                    evidence=[
                        Evidence(e["doc"], e["section"]) for e in row["evidence"]
                    ],
                    facts=list(row["facts"]),
                    reference=row["reference"],
                    derived=list(row.get("derived", [])),
                    tags=list(row.get("tags", [])),
                )
            )
        except KeyError as exc:
            raise ValueError(f"line {number}: missing field {exc}") from exc
    return cases


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def sections_by_doc(corpus: list[MockDocument]) -> dict[str, dict[str, Section]]:
    return {
        document.key: {
            section.heading: section for section in split_sections(markdown(document))
        }
        for document in corpus
    }


def validate(
    cases: list[GoldenCase],
    corpus: list[MockDocument],
    sections: dict[str, dict[str, Section]] | None = None,
) -> list[str]:
    """Problems in the dataset; empty when it is consistent with the corpus.

    `sections`: sections per document key to check against instead of the Markdown sources,
    e.g. those the pipeline extracted from the rendered files.
    """
    problems: list[str] = []
    sections = sections if sections is not None else sections_by_doc(corpus)
    ids = [case.id for case in cases]
    problems += [
        f"duplicate id {i}" for i in sorted({i for i in ids if ids.count(i) > 1})
    ]
    questions = [normalize(case.question) for case in cases]
    problems += [
        f"duplicate question: {q}"
        for q in sorted({q for q in questions if questions.count(q) > 1})
    ]
    for case in cases:
        where = f"{case.id}:"
        if case.route not in ROUTES:
            problems.append(f"{where} unknown route {case.route}")
        if case.expect not in EXPECTS:
            problems.append(f"{where} unknown expect {case.expect}")
        if case.expect == "answer":
            if not case.evidence or not (case.facts or case.derived):
                problems.append(f"{where} an answer needs evidence and facts")
            if case.route not in ("simple_retrieval", "multi_step_retrieval"):
                problems.append(f"{where} only retrieval routes have answers")
        elif case.evidence or case.facts or case.derived:
            problems.append(f"{where} {case.expect} has no evidence or facts")
        if case.route == "out_of_scope" and case.expect != "out_of_scope":
            problems.append(f"{where} out_of_scope route must expect out_of_scope")
        if case.route == "uncertain" and case.expect != "clarify":
            problems.append(f"{where} uncertain route must expect clarify")
        distinct = {(e.doc, e.section) for e in case.evidence}
        if case.route == "multi_step_retrieval" and len(distinct) < 2:
            problems.append(
                f"{where} a multi-step question needs at least two sections"
            )
        text = []
        for evidence in case.evidence:
            section = sections.get(evidence.doc, {}).get(evidence.section)
            if section is None:
                problems.append(
                    f"{where} no section {evidence.section!r} in {evidence.doc}"
                )
            else:
                text.append(f"{section.heading}\n{section.content}")
        haystack = normalize("\n".join(text))
        for fact in case.facts:
            if text and normalize(fact) not in haystack:
                problems.append(f"{where} fact {fact!r} not in its evidence")
    return problems
