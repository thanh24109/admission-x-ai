"""Fallback intent classifier: keywords and sentence patterns, no model.

Used when the model of the understanding step cannot be reached (no key, quota, bad JSON). The
intent is the one whose registry keywords match best (longer phrases weigh more); the kind comes
from sentence patterns; a few numeric slots are read with regular expressions; the glossary adds
a search query in the documents' own words. Everything is compared without accents.
"""

from __future__ import annotations

import re
from typing import Any

from app.ai.intents.frame import (
    OUT_OF_SCOPE,
    UNCLEAR,
    IntentFrame,
    IntentKind,
    UserProfile,
    build_frame,
)
from app.ai.intents.registry import IntentRegistry
from app.ai.routing.rules import is_explicit_out_of_scope
from app.core.slug import remove_accents


def fold(text: str) -> str:
    """Lowercase, no accents, single spaces: the form keywords are compared in."""
    return " ".join(remove_accents(text).lower().split())


def _contains(haystack: str, phrase: str) -> bool:
    return re.search(rf"(?<![a-z0-9]){re.escape(phrase)}(?![a-z0-9])", haystack) is not None


def score_intents(question: str, registry: IntentRegistry) -> list[tuple[str, int]]:
    """(intent id, score) of every intent with a keyword in the question, best first."""
    text = fold(question)
    scores: list[tuple[str, int]] = []
    for spec in registry.domain_intents():
        score = sum(len(kw.split()) for kw in spec.keywords if _contains(text, fold(kw)))
        if score:
            scores.append((spec.id, score))
    scores.sort(key=lambda item: -item[1])  # stable: registry order breaks ties
    return scores


_FIRST_PERSON = r"(?:em|minh|toi|con|tui)"
_KIND_PATTERNS: tuple[tuple[IntentKind, re.Pattern[str]], ...] = (
    (
        IntentKind.STATUS,
        re.compile(
            rf"\b(?:don|ho so|yeu cau|phieu)\b.*\b(?:cua )?{_FIRST_PERSON}\b.*"
            r"\b(?:den dau|the nao roi|duoc duyet chua|xu ly chua|co ket qua chua|sao roi)\b"
            r"|\b(?:den dau roi|da duoc duyet chua|da xu ly chua)\b"
        ),
    ),
    (
        IntentKind.EXCEPTION,
        re.compile(
            r"\b(?:bi om|om nang|nam vien|tai nan|gia dinh co viec|co viec dot xuat|bi lo|lo mat"
            r"|quen (?:dang ky|nop|thi)|qua han|tre han|bi nham|bi sai|he thong loi)\b"
        ),
    ),
    (
        IntentKind.DEADLINE,
        re.compile(
            r"\b(?:bao gio|khi nao(?! thi (?:bi|duoc))|han chot|han cuoi|thoi han|han nop|han dang ky|ngay nao"
            r"|den ngay|truoc ngay|lich (?:thi|dang ky|xet|nop))\b"
        ),
    ),
    (
        IntentKind.PROCEDURE,
        re.compile(
            r"\b(?:thu tuc|ho so gom|giay to gi|can (?:nhung )?giay to|nop (?:o|tai) dau"
            r"|xin o dau|lam (?:the )?nao de|lam the nao|cach (?:dang ky|lam|xin|nop)"
            r"|quy trinh|mau don|lien he ai|o dau)\b"
        ),
    ),
    (
        IntentKind.PERSONAL_CASE,
        re.compile(
            rf"\b{_FIRST_PERSON}\b.*\b(?:co (?:bi|duoc|du)|du dieu kien|da du|con thieu"
            r"|xep loai gi|duoc bao nhieu|bi .* khong)\b"
        ),
    ),
)

_NUMBER = r"(\d+(?:[.,]\d+)?)"
_SLOT_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("gpa", re.compile(rf"\b(?:gpa|cpa|diem trung binh(?: tich luy)?|diem tb)\D{{0,12}}{_NUMBER}")),
    ("diem_ren_luyen", re.compile(r"\b(?:diem )?ren luyen\D{0,10}(\d{1,3})\b")),
    (
        "so_hoc_phan_no",
        re.compile(r"\b(?:no|rot|truot|tach|khong dat)\s+(\d{1,2})\s+(?:mon|hoc phan)\b"),
    ),
    ("so_tin_chi_no", re.compile(r"\b(?:no|khong dat)\s+(\d{1,3})\s+tin\b")),
    (
        "so_tin_chi_tich_luy",
        re.compile(r"\b(?:tich luy|da hoc|da co|duoc)\s+(?:duoc\s+)?(\d{1,3})\s+tin\b"),
    ),
    ("so_tin_chi_dang_ky", re.compile(r"\bdang ky\s+(\d{1,2})\s+tin\b")),
)
_COHORT = re.compile(r"\bk\s?(\d{2})\b")


def read_slots(question: str) -> dict[str, Any]:
    text = fold(question)
    slots: dict[str, Any] = {}
    for name, pattern in _SLOT_PATTERNS:
        match = pattern.search(text)
        if match:
            slots[name] = match.group(1).replace(",", ".")
    cohort = _COHORT.search(text)
    if cohort:
        slots["khoa"] = f"K{cohort.group(1)}"
    return slots


def question_kind(question: str) -> IntentKind:
    text = fold(question)
    for kind, pattern in _KIND_PATTERNS:
        if pattern.search(text):
            return kind
    return IntentKind.LOOKUP


def glossary_query(question: str, registry: IntentRegistry) -> str | None:
    """The question followed by the documents' terms for the student phrasings it uses.

    The terms are appended rather than substituted so the query keeps its accents (embeddings
    of unaccented Vietnamese match worse).
    """
    text = fold(question)
    officials = [
        official
        for phrasings, official in registry.glossary
        if any(_contains(text, fold(phrase)) for phrase in phrasings)
    ]
    return f"{question} ({'; '.join(officials)})" if officials else None


def classify_by_rules(
    question: str, registry: IntentRegistry, profile: UserProfile | None = None
) -> IntentFrame:
    scores = score_intents(question, registry)
    if is_explicit_out_of_scope(question) and not scores:
        intent, confidence = OUT_OF_SCOPE, "medium"
    elif scores:
        intent, confidence = scores[0][0], "medium"
    else:
        intent, confidence = UNCLEAR, "low"
    expanded = glossary_query(question, registry)
    raw = {
        "standalone_question": question,
        "intent": intent,
        "secondary_intents": [
            other
            for other, _ in scores[1:]
            if registry.get(other) and registry.get(other).group != registry.get(intent).group
        ][:2]
        if intent not in (OUT_OF_SCOPE, UNCLEAR)
        else [],
        "candidate_intents": [item for item, _ in scores[:3]],
        "kind": question_kind(question).value,
        "slots": read_slots(question),
        "search_queries": [question, expanded] if expanded else [question],
        "confidence": confidence,
        "sensitive": False,
    }
    return build_frame(raw, registry, message=question, profile=profile, source="rules")
