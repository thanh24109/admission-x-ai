"""Golden questions of the EPU corpus (docs/rag-epu/PLAN.md R4).

Two files share one shape, one JSON object per line:

- `evals/datasets/epu_rag_v1.jsonl`: the 104 questions of crawldataepu (`danh_gia/cau_hoi.csv`,
  `cau_hoi_kiem_tra.csv`, `cau_hoi_thao_tac.csv`), written by `python -m evals.epu.golden
  --source <crawldataepu>/danh_gia`. They test finding the passage and answering from it.
- `evals/datasets/epu_routing_v1.jsonl`: questions written for the router and the intent step
  (greetings, unclear questions, out-of-scope ones, student wording), maintained by hand.
- `evals/datasets/epu_heldout_v1.jsonl`: 38 questions drafted by a model from passages the other
  files do not use, then picked by hand (2026-12-28). Never tune prompts or weights on them.

Fields: `id`, `set`, `group`, `cohort` ("D18" or ""), `question`, `answer` (the expected answer in
a few words, for people), `evidence` (passages that answer it: document code of the corpus and a
phrase found verbatim in one of its chunks; document code alone for document requests) and
`expect` (the outcomes accepted, see OUTCOMES).
"""

from __future__ import annotations

import argparse
import csv
import json
from dataclasses import dataclass, field
from pathlib import Path

DATASETS = Path(__file__).resolve().parents[1] / "datasets"
RAG_FILE = DATASETS / "epu_rag_v1.jsonl"
ROUTING_FILE = DATASETS / "epu_routing_v1.jsonl"
HELDOUT_FILE = DATASETS / "epu_heldout_v1.jsonl"

# What the student got (evals/harness/epu_runner.outcome_of).
OUTCOMES = {
    "answer",  # an answer from the documents or an approved FAQ
    "documents",  # a list of documents or forms
    "refuse",  # out of the assistant's scope
    "not_found",  # in scope, but nothing in the documents answers it
    "personal",  # the asker's own data: pointed to the student portal
    "clarify",  # asked the student to say more
    "greeting",  # the assistant introduction
}

# crawldataepu groups → accepted outcomes. An out-of-scope question may be refused, found
# missing from the documents or (own data) sent to the portal: none of them is an answer.
EXPECT_BY_GROUP = {
    "hoc_vu": ["answer"],
    "theo_khoa": ["answer"],
    "noi_khong_dau": ["answer"],
    "thao_tac": ["answer"],
    "bieu_mau": ["answer"],
    "tim_tai_lieu": ["documents"],
    "ngoai_pham_vi": ["refuse", "not_found", "personal"],
}

SOURCES = (
    ("cau_hoi.csv", "chinh"),
    ("cau_hoi_kiem_tra.csv", "kiem_tra"),
    ("cau_hoi_thao_tac.csv", "thao_tac"),
)


@dataclass(frozen=True)
class Evidence:
    doc: str
    quote: str = ""  # empty: the document itself (document requests)


@dataclass(frozen=True)
class EpuCase:
    id: str
    set: str
    group: str
    question: str
    expect: list[str]
    cohort: str = ""
    answer: str = ""
    evidence: list[Evidence] = field(default_factory=list)

    @property
    def docs(self) -> set[str]:
        return {e.doc for e in self.evidence}


def parse_evidence(text: str) -> list[Evidence]:
    """`qd-1627: TTTN là 08 tuần || bm-52` → evidence items."""
    items = []
    for part in filter(None, (p.strip() for p in text.split(" || "))):
        doc, _, quote = part.partition(": ")
        items.append(Evidence(doc.strip(), quote.strip()))
    return items


def from_csv(folder: Path) -> list[EpuCase]:
    cases = []
    for name, set_name in SOURCES:
        with (folder / name).open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                cases.append(
                    EpuCase(
                        id=row["id"],
                        set=set_name,
                        group=row["nhom"],
                        cohort=row["khoa"],
                        question=row["cau_hoi"],
                        answer=row["dap_an"],
                        evidence=parse_evidence(row["can_cu"]),
                        expect=EXPECT_BY_GROUP[row["nhom"]],
                    )
                )
    return cases


def _case(data: dict) -> EpuCase:
    expect = list(data["expect"])
    unknown = set(expect) - OUTCOMES
    if not expect or unknown:
        raise ValueError(f"{data.get('id')}: bad expect {expect}")
    return EpuCase(
        id=data["id"],
        set=data["set"],
        group=data["group"],
        question=data["question"],
        expect=expect,
        cohort=data.get("cohort", ""),
        answer=data.get("answer", ""),
        evidence=[
            Evidence(e["doc"], e.get("quote", "")) for e in data.get("evidence", [])
        ],
    )


def load(path: Path) -> list[EpuCase]:
    cases = [
        _case(json.loads(line))
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    ids = [c.id for c in cases]
    if len(ids) != len(set(ids)):
        raise ValueError(f"{path.name}: duplicate ids")
    return cases


def write(path: Path, cases: list[EpuCase]) -> None:
    lines = []
    for case in cases:
        data = {
            "id": case.id,
            "set": case.set,
            "group": case.group,
            "cohort": case.cohort,
            "question": case.question,
            "answer": case.answer,
            "evidence": [
                {"doc": e.doc, **({"quote": e.quote} if e.quote else {})}
                for e in case.evidence
            ],
            "expect": case.expect,
        }
        lines.append(json.dumps(data, ensure_ascii=False))
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Write epu_rag_v1.jsonl from crawldataepu."
    )
    parser.add_argument(
        "--source", type=Path, required=True, help="crawldataepu/danh_gia"
    )
    args = parser.parse_args()
    cases = from_csv(args.source)
    write(RAG_FILE, cases)
    print(f"{len(cases)} questions → {RAG_FILE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
