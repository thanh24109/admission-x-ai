"""Keyword side of the hybrid search (app/services/rag/keywords.py), against crawldataepu."""

import math
from collections import Counter

import pytest

from app.services.rag.keywords import (
    bm25_scores,
    cohort_in,
    cohort_of_profile,
    document_terms,
    expand_document,
    expand_question,
    keyword_query,
    load_glossary,
    rrf,
    strip_accents,
    tokens,
)


def test_tokens_are_words_and_word_pairs() -> None:
    assert tokens("Học phần F") == ["học", "phần", "f", "học_phần", "phần_f"]


def test_strip_accents_handles_d_with_stroke() -> None:
    assert strip_accents("Đăng ký học phần") == "Dang ky hoc phan"


def test_document_abbreviations_are_written_out_next_to_themselves() -> None:
    assert expand_document("Điểm KQRL của sinh viên") == (
        "Điểm KQRL kết quả rèn luyện, điểm rèn luyện của sinh viên"
    )
    accented, plain = document_terms("Điểm KQRL")
    assert accented["rèn_luyện"] == 2 and plain["ren_luyen"] == 2
    assert sum(accented.values()) == sum(plain.values())


def test_student_abbreviations_are_whole_words() -> None:
    assert expand_question("sv nợ hp có đc thi ko") == ("sinh viên nợ học phần có được thi không")
    assert expand_question("ksv") == "ksv"


def test_keyword_query_adds_document_wording() -> None:
    query = keyword_query("rớt môn thì sao")
    assert not query.plain
    assert "không_đạt" in query.terms and "điểm" in query.terms
    assert len(query.terms) == len(set(query.terms))


def test_unaccented_question_uses_the_plain_index_and_synonyms() -> None:
    query = keyword_query("bao luu ket qua hoc tap")
    assert query.plain
    assert "nghi_hoc" in query.terms and "tam_thoi" in query.terms
    assert all(term == strip_accents(term) for term in query.terms)


@pytest.mark.parametrize(
    ("text", "cohort"),
    [
        ("Em là sinh viên D18", 18),
        ("khóa K16 thì sao", 16),
        ("khóa 2023 học mấy tín chỉ", 18),
        ("em nhập học năm 2027", 22),
        ("điểm rèn luyện năm 2026", None),
        ("", None),
    ],
)
def test_cohort_in_question(text, cohort) -> None:
    assert cohort_in(text) == cohort


@pytest.mark.parametrize(
    ("value", "cohort"),
    [("D17", 17), ("2022-2026", 17), ("2024", 19), ("", None), (None, None), ("abc", None)],
)
def test_cohort_of_profile(value, cohort) -> None:
    assert cohort_of_profile(value) == cohort


def _crawldataepu_bm25(texts: list[str], query: str) -> list[float]:
    """Formula of crawldataepu chatbot/tim_kiem.BM25, written out."""
    tf = [Counter(tokens(t)) for t in texts]
    lengths = [sum(f.values()) for f in tf]
    mean = sum(lengths) / len(lengths)
    out = [0.0] * len(texts)
    for term in set(tokens(query)):
        df = sum(1 for f in tf if term in f)
        if not df:
            continue
        idf = math.log(1 + (len(texts) - df + 0.5) / (df + 0.5))
        for i, f in enumerate(tf):
            c = f.get(term, 0)
            if c:
                out[i] += idf * c * 2.2 / (c + 1.2 * (0.25 + 0.75 * lengths[i] / mean))
    return out


def test_bm25_matches_crawldataepu() -> None:
    texts = [
        "Sinh viên được bảo lưu kết quả học tập",
        "Học phần không đạt phải học lại",
        "Điều kiện xét học bổng khuyến khích học tập học kỳ",
    ]
    query = "bảo lưu học tập"
    ours = bm25_scores([Counter(tokens(t)) for t in texts], tokens(query))
    assert ours == pytest.approx(_crawldataepu_bm25(texts, query))
    assert ours.index(max(ours)) == 0


def test_rrf_sums_reciprocal_ranks() -> None:
    fused = rrf(["a", "b"], ["b", "c"])
    assert fused["b"] == pytest.approx(1 / 62 + 1 / 61)
    assert fused["a"] == pytest.approx(1 / 61) and fused["c"] == pytest.approx(1 / 62)
    assert max(fused, key=fused.get) == "b"
    weighted = rrf(["a", "b"], ["b", "c"], weights=(1.0, 0.3))
    assert weighted["c"] == pytest.approx(0.3 / 62)
    assert weighted["a"] > weighted["c"]


def test_glossary_file_loads() -> None:
    vocabulary = load_glossary()
    assert vocabulary.student_abbreviations["sv"] == "sinh viên"
    assert "TTTN" in vocabulary.document_abbreviations
    assert vocabulary.synonyms
