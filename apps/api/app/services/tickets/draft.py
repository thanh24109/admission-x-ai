"""The ticket draft the chatbot offers under an answer (docs/tickets/PLAN.md §7.1).

Pure: no model, no database, and it never creates a ticket. The student opens the draft in the
form, edits it and sends it (`POST /tickets`). The request type, hence the unit, always comes
from catalog.yaml:

    boundary phrase ("không đăng ký được học phần") → a question and two types to choose from
    phrase of a type ("mất thẻ sinh viên")          → that type
    a personal question, no phrase                  → the types of its intent
    no answer found, no phrase                      → `<unit>.khac` of its intent's unit
    anything else                                   → no draft
"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from typing import Any, Final

from app.ai.intents.registry import IntentRegistry
from app.ai.intents.rules import score_intents
from app.core.slug import remove_accents
from app.services.tickets.catalog import RequestType, TicketCatalog

MAX_OPTIONS: Final = 3
SUBJECT_MAX: Final = 120
# Words allowed between two words of a phrase: "mất [cái] thẻ sinh viên".
_GAP: Final = r"(?:\W+\w+){0,2}?\W+"
# "…" in a phrase allows more: "điểm … em bị thiếu" ("điểm giữa kỳ môn Giải tích của em bị thiếu").
_WIDE: Final = "…"
_WIDE_GAP: Final = r"(?:\W+\w+){0,8}?\W+"
_SHORT_FOLLOW_UP_WORDS: Final = 10
_TERM: Final = re.compile(
    r"\b(?:hk|học kỳ|hoc ky|kỳ|ky)\s*([123])\W+(?:năm học\s+|nam hoc\s+)?(20\d{2})\s*[-–/]\s*(20\d{2})\b",
    re.IGNORECASE,
)

SAFETY_NOTE: Final = (
    "Nếu bạn hoặc ai đó đang gặp nguy hiểm, hãy gọi ngay cấp cứu 115 hoặc báo cho người thân, "
    "thầy cô ở gần bạn. Yêu cầu hỗ trợ không thay cho trợ giúp khẩn cấp."
)


def _lower(text: str) -> str:
    return unicodedata.normalize("NFC", text).lower()


@lru_cache(maxsize=1024)
def _pattern(phrase: str, accented: bool) -> re.Pattern[str]:
    words = _lower(phrase if accented else remove_accents(phrase)).split()
    pattern, gap = "", ""
    for word in words:
        if word == _WIDE:
            gap = _WIDE_GAP
            continue
        pattern += gap + re.escape(word)
        gap = _GAP
    return re.compile(rf"\b{pattern}\b")


def matches(text: str, phrase: str) -> bool:
    """Whether the phrase's words appear in order, close together.

    Text typed with accents is compared with accents ("từ từ" is not "tự tử"); text typed
    without them is compared without.
    """
    lowered = _lower(text)
    accented = _lower(remove_accents(text)) != lowered
    return _pattern(phrase, accented).search(lowered) is not None


def _score(text: str, phrases: tuple[str, ...]) -> int:
    """Words of the longest phrase found: the most specific type wins."""
    return max((sum(w != _WIDE for w in p.split()) for p in phrases if matches(text, p)), default=0)


def _by_phrase(text: str, catalog: TicketCatalog) -> list[RequestType]:
    scored = [(t, _score(text, t.phrases)) for t in catalog.active_types()]
    best = max((score for _, score in scored), default=0)
    return [t for t, score in scored if score == best][:MAX_OPTIONS] if best else []


def _by_intent(text: str, catalog: TicketCatalog, registry: IntentRegistry) -> list[RequestType]:
    scores = score_intents(text, registry)
    if not scores:
        return []
    return [t for t in catalog.active_types() if scores[0][0] in t.intents][:MAX_OPTIONS]


def _prefill(text: str, request_type: RequestType) -> dict[str, Any]:
    """Only what the student wrote: a select option they named, the term with its year."""
    values: dict[str, Any] = {}
    for spec in request_type.fields:
        if spec.type == "select":
            named = [o for o in spec.options if o != "Khác" and matches(text, o)]
            if len(named) == 1:
                values[spec.key] = named[0]
        elif spec.key == "hoc_ky" and (term := _TERM.search(text)):
            values[spec.key] = f"HK{term[1]} {term[2]}-{term[3]}"
    return values


def _option(text: str, request_type: RequestType, catalog: TicketCatalog) -> dict[str, Any]:
    fields = _prefill(text, request_type)
    return {
        "request_type": request_type.id,
        "label": request_type.label,
        "unit_code": request_type.unit,
        "unit_name": catalog.units[request_type.unit].name,
        "confidential": request_type.confidential,
        "fields": fields,
        "missing_fields": [
            spec.label for spec in request_type.fields if spec.required and spec.key not in fields
        ],
    }


def _body(message: str, history: list[tuple[str, str]] | None) -> str:
    """The student's own words; a short follow-up keeps the question it follows."""
    if len(message.split()) >= _SHORT_FOLLOW_UP_WORDS:
        return message
    earlier = next((text for role, text in reversed(history or []) if role == "user"), None)
    return f"{earlier.strip()}\n{message}" if earlier and earlier.strip() != message else message


def build_ticket_draft(
    message: str,
    *,
    status: str,
    handover: bool,
    catalog: TicketCatalog,
    registry: IntentRegistry,
    question: str | None = None,
    history: list[tuple[str, str]] | None = None,
) -> dict[str, Any] | None:
    """The draft for one turn, or None. `question`: the follow-up rewritten as a full question."""
    message = message.strip()
    text = f"{message}\n{question}" if question and question != message else message
    unanswered = status == "not_found" or (handover and status != "personal")

    ask: str | None = None
    boundary = next(
        (b for b in catalog.boundaries if any(matches(text, p) for p in b.phrases)), None
    )
    if boundary is not None:
        types = [t for type_id in boundary.types if (t := catalog.get(type_id)) and t.active]
        ask = boundary.question
        reason = "request"
    elif types := _by_phrase(text, catalog):
        reason = "request"
    elif status == "personal":
        types = _by_intent(text, catalog, registry)
        reason = "personal"
    elif unanswered:
        near = _by_intent(text, catalog, registry)
        unit = near[0].unit if near else catalog.default_unit
        types = [catalog.types[f"{unit}.khac"]]
        reason = "no_answer"
    else:
        return None
    if not types:
        types = [catalog.types[f"{catalog.default_unit}.khac"]]

    body = _body(message, history)
    subject = " ".join(body.split())
    if len(subject) > SUBJECT_MAX:
        subject = subject[: SUBJECT_MAX - 1].rstrip() + "…"
    return {
        "reason": reason,
        "question": ask,
        "note": SAFETY_NOTE if any(t.safety_note for t in types) else None,
        "subject": subject,
        "body": body,
        "options": [_option(text, t, catalog) for t in types],
    }
