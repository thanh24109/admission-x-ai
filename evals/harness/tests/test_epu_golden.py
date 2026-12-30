"""The EPU golden questions and the scoring helpers of the A/B runner (no database, no model)."""

import json
from pathlib import Path

import pytest

from evals.epu.golden import (
    HELDOUT_FILE,
    OUTCOMES,
    RAG_FILE,
    ROUTING_FILE,
    load,
    parse_evidence,
)

CHUNKS = Path(__file__).resolve().parents[3] / "data" / "chunks.jsonl"


def test_datasets_load_with_known_outcomes() -> None:
    rag, routing = load(RAG_FILE), load(ROUTING_FILE)
    assert len(rag) == 104
    assert len(routing) >= 25
    assert not {c.id for c in rag} & {c.id for c in routing}
    for case in rag + routing:
        assert set(case.expect) <= OUTCOMES
        if "answer" in case.expect and case.group != "ngoai_pham_vi":
            assert case.evidence, case.id


def test_parse_evidence() -> None:
    items = parse_evidence("qd-1627: TTTN là 08 tuần || bm-23a || bm-23b")
    assert [(e.doc, e.quote) for e in items] == [
        ("qd-1627", "TTTN là 08 tuần"),
        ("bm-23a", ""),
        ("bm-23b", ""),
    ]


@pytest.mark.skipif(not CHUNKS.exists(), reason="data/ (EPU corpus) is local only")
def test_every_evidence_phrase_is_in_the_corpus() -> None:
    chunks = [
        json.loads(line) for line in CHUNKS.read_text(encoding="utf-8").splitlines()
    ]
    docs = {c["doc_id"] for c in chunks}
    for case in load(RAG_FILE) + load(ROUTING_FILE) + load(HELDOUT_FILE):
        for e in case.evidence:
            assert e.doc in docs, (case.id, e.doc)
            if e.quote:
                assert any(
                    c["doc_id"] == e.doc and e.quote in c["text"] for c in chunks
                ), (case.id, e.quote)


def test_compare_scores_and_sign_test() -> None:
    from evals.epu.compare import quality, sign_test

    assert quality({"verdict": "partial", "outcome_ok": True}) == 0.5
    assert quality({"verdict": None, "outcome_ok": True}) == 1.0
    assert sign_test(0, 0) == 1.0
    assert sign_test(5, 5) == 1.0
    assert sign_test(9, 1) == pytest.approx(0.0215, abs=1e-3)


def test_outcome_of() -> None:
    from evals.harness.epu_runner import outcome_of

    assert outcome_of("faq", "greeting") == "greeting"
    assert outcome_of("faq", "") == "answer"
    assert outcome_of("rag", "answered") == "answer"
    assert outcome_of("documents", "document_request") == "documents"
    assert outcome_of("out_of_scope", "out_of_scope") == "refuse"
    assert outcome_of("rag", "out_of_scope") == "refuse"
    assert outcome_of("personal", "personal") == "personal"
    assert outcome_of("clarify", "") == "clarify"
    assert outcome_of("handover", "not_found") == "not_found"
    assert outcome_of("unavailable", "") == "not_found"


def test_numbers_found_ignores_how_numbers_are_written() -> None:
    from evals.harness.epu_runner import numbers_found

    assert numbers_found("8 tuần", "Thực tập tốt nghiệp là 08 tuần.") is True
    assert numbers_found("Từ 1,60 trở lên", "không nhỏ hơn 1.6") is True
    assert numbers_found("530.000 đồng", "530000 đồng một tín chỉ") is True
    assert numbers_found("30 ngày", "giá trị trong 15 ngày") is False
    assert numbers_found("Loại Giỏi", "anything") is None
