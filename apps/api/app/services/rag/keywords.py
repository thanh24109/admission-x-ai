"""Keyword side of the hybrid search (docs/rag-epu/PLAN.md R2): pure text functions, no DB.

Ported from crawldataepu chatbot/tim_kiem.py, which reached 53/54 on its retrieval set:

- `tokens`: lowercase words plus every pair of neighbouring words ("học_phần"), in place of a
  Vietnamese word segmenter. The index holds two copies of every chunk: with accents and
  without (`strip_accents`), so a question typed without accents still matches.
- `expand_document`: the school's abbreviations (TTTN, KQRL…) are written out next to
  themselves before a chunk is indexed.
- `expand_question` writes out student abbreviations (sv, hp, đrl…); `keyword_query` also adds
  the document wording of common student phrasing ("rớt môn" → "học phần không đạt điểm F").
- `cohort_in`: the cohort a question names ("D18", "K18", "khóa 2023", "nhập học 2023" → 18).
- `bm25_scores`, `rrf`: reference implementations of the scoring the database runs
  (app/services/rag/keyword_index.py) and of the rank fusion; the tests compare them.

The vocabulary is runtime configuration in keyword_glossary.yaml.
"""

from __future__ import annotations

import itertools
import math
import re
import unicodedata
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import yaml

GLOSSARY_FILE = Path(__file__).with_name("keyword_glossary.yaml")

BM25_K1 = 1.2
BM25_B = 0.75
RRF_K = 60

_WORD = re.compile(r"\w+")


class GlossaryError(ValueError):
    pass


@dataclass(frozen=True)
class Glossary:
    student_abbreviations: dict[str, str]
    document_abbreviations: dict[str, str]
    synonyms: tuple[tuple[re.Pattern[str], re.Pattern[str], str], ...]  # accented, plain, add
    document_pattern: re.Pattern[str] | None


def strip_accents(text: str) -> str:
    text = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    return "".join(c for c in text if not unicodedata.combining(c))


def load_glossary(path: Path = GLOSSARY_FILE) -> Glossary:
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    try:
        students = {str(k).lower(): str(v) for k, v in data["student_abbreviations"].items()}
        documents = {str(k): str(v) for k, v in data["document_abbreviations"].items()}
        synonyms = []
        for item in data["synonyms"]:
            pattern, add = str(item["pattern"]), str(item["add"]).strip()
            if not add:
                raise GlossaryError(f"synonym {pattern!r} adds nothing")
            synonyms.append((re.compile(pattern), re.compile(strip_accents(pattern)), add))
    except (KeyError, TypeError, AttributeError, re.error) as exc:
        raise GlossaryError(f"{path.name}: {exc}") from exc
    keys = sorted(documents, key=len, reverse=True)
    document_pattern = re.compile("|".join(map(re.escape, keys))) if keys else None
    return Glossary(students, documents, tuple(synonyms), document_pattern)


@lru_cache(maxsize=1)
def glossary() -> Glossary:
    return load_glossary()


def tokens(text: str) -> list[str]:
    """Words and neighbouring word pairs of `text`, lowercased (duplicates kept: term counts)."""
    words = _WORD.findall(unicodedata.normalize("NFC", text).lower())
    return words + [f"{a}_{b}" for a, b in itertools.pairwise(words)]


def expand_document(text: str, vocabulary: Glossary | None = None) -> str:
    vocabulary = vocabulary or glossary()
    if vocabulary.document_pattern is None:
        return text
    return vocabulary.document_pattern.sub(
        lambda m: f"{m[0]} {vocabulary.document_abbreviations[m[0]]}", text
    )


def document_terms(text: str) -> tuple[Counter[str], Counter[str]]:
    """Term counts of a chunk for the accented and the accent-free index."""
    expanded = expand_document(text)
    return Counter(tokens(expanded)), Counter(tokens(strip_accents(expanded)))


def expand_question(question: str, vocabulary: Glossary | None = None) -> str:
    vocabulary = vocabulary or glossary()
    return _WORD.sub(
        lambda m: vocabulary.student_abbreviations.get(m[0].lower(), m[0]),
        unicodedata.normalize("NFC", question),
    )


def typed_without_accents(question: str) -> bool:
    return strip_accents(question) == question


@dataclass(frozen=True)
class KeywordQuery:
    terms: list[str]  # distinct
    plain: bool  # search the accent-free index


def keyword_query(question: str, vocabulary: Glossary | None = None) -> KeywordQuery:
    """Terms of the keyword search: abbreviations written out, document wording added."""
    vocabulary = vocabulary or glossary()
    expanded = expand_question(question, vocabulary)
    plain = typed_without_accents(expanded)
    lowered = expanded.lower()
    added = [
        add
        for accented, unaccented, add in vocabulary.synonyms
        if (unaccented.search(lowered) if plain else accented.search(lowered))
    ]
    text = " ".join([expanded, *added])
    if plain:
        text = strip_accents(text)
    return KeywordQuery(list(dict.fromkeys(tokens(text))), plain)


_COHORT_CODE = re.compile(r"\b[DKdk]\s?(\d{2})\b")
_COHORT_YEAR = re.compile(
    r"(?:kh[oó]a|tuy[eể]n sinh|nh[aậ]p h[oọ]c)(?:\s+(?:tuy[eể]n sinh|n[aă]m))*\s+(20[0-9]\d)\b",
    re.IGNORECASE,
)
_YEAR = re.compile(r"\b(20[0-9]\d)\b")
FIRST_COHORT_YEAR = 2005  # cohort Dxx enrolled in 2005 + xx


def cohort_in(text: str | None) -> int | None:
    """Cohort named in a question: "D18", "K18", "khóa 2023", "nhập học 2023" → 18."""
    if not text:
        return None
    text = unicodedata.normalize("NFC", text)
    if m := _COHORT_CODE.search(text):
        return int(m[1])
    if m := _COHORT_YEAR.search(text):
        return int(m[1]) - FIRST_COHORT_YEAR
    return None


def cohort_of_profile(academic_year: str | None) -> int | None:
    """Cohort from users.academic_year ("D18", "K18", "2023-2027", "2023")."""
    if not academic_year or not academic_year.strip():
        return None
    if m := _COHORT_CODE.search(academic_year):
        return int(m[1])
    if m := _YEAR.search(academic_year):
        cohort = int(m[1]) - FIRST_COHORT_YEAR
        return cohort if cohort > 0 else None
    return None


def bm25_scores(documents: Sequence[Counter[str]], query: Iterable[str]) -> list[float]:
    """Okapi BM25 (k1 = 1.2, b = 0.75, idf = ln(1 + (N - df + .5) / (df + .5))), as the SQL."""
    n = len(documents)
    if not n:
        return []
    lengths = [sum(doc.values()) for doc in documents]
    average = sum(lengths) / n or 1.0
    scores = [0.0] * n
    for term in set(query):
        df = sum(1 for doc in documents if term in doc)
        if not df:
            continue
        idf = math.log(1 + (n - df + 0.5) / (df + 0.5))
        for i, doc in enumerate(documents):
            tf = doc.get(term, 0)
            if tf:
                norm = BM25_K1 * (1 - BM25_B + BM25_B * lengths[i] / average)
                scores[i] += idf * tf * (BM25_K1 + 1) / (tf + norm)
    return scores


def rrf(
    *rankings: Sequence[object], weights: Sequence[float] | None = None, k: int = RRF_K
) -> dict[object, float]:
    """Reciprocal rank fusion of best-first id lists: sum of weight / (k + 1 + rank)."""
    fused: dict[object, float] = {}
    for n, ranking in enumerate(rankings):
        weight = weights[n] if weights is not None else 1.0
        for rank, key in enumerate(ranking):
            fused[key] = fused.get(key, 0.0) + weight / (k + 1 + rank)
    return fused
