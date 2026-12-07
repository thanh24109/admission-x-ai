"""The intent frame: what one question asks for (docs/intent/DESIGN.md §3).

`build_frame` is the post-check shared by the model (nlu.py) and the rules (rules.py): whatever
produced the raw values, slots of the wrong type or out of range are dropped, empty slots are
filled from the user's profile, and the slots the (intent, kind) still needs are listed.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import TYPE_CHECKING, Any, Literal

if TYPE_CHECKING:
    from app.ai.intents.registry import IntentRegistry, SlotSpec

OUT_OF_SCOPE = "he_thong.ngoai_pham_vi"
UNCLEAR = "he_thong.chua_ro"
SYSTEM_GROUP = "he_thong"

MAX_QUESTION_CHARS = 500
MAX_QUERY_CHARS = 200
MAX_QUERIES = 3
MAX_RELATED = 3
MAX_TEXT_SLOT_CHARS = 80


class IntentKind(StrEnum):
    """Which kind of answer the student needs (the six question kinds of the design)."""

    LOOKUP = "lookup"  # what does the regulation say
    PROCEDURE = "procedure"  # what to submit, where, how long
    DEADLINE = "deadline"  # when, until when
    PERSONAL_CASE = "personal_case"  # the regulation applied to my numbers
    EXCEPTION = "exception"  # something went wrong, a staff member has to decide
    STATUS = "status"  # where is my request


Confidence = Literal["high", "medium", "low"]


@dataclass(frozen=True)
class UserProfile:
    """What the users table knows about the person asking (None for guests)."""

    academic_year: str | None = None
    department: str | None = None
    class_name: str | None = None

    def get(self, attribute: str) -> str | None:
        value = getattr(self, attribute, None)
        return value.strip() if isinstance(value, str) and value.strip() else None


@dataclass
class IntentFrame:
    standalone_question: str
    intent: str
    kind: IntentKind
    secondary_intents: list[str] = field(default_factory=list)
    # Closest intents when the question is unclear (offered to the student as chips).
    candidate_intents: list[str] = field(default_factory=list)
    slots: dict[str, Any] = field(default_factory=dict)
    # Slots taken from the profile rather than from the conversation.
    profile_slots: list[str] = field(default_factory=list)
    missing_slots: list[str] = field(default_factory=list)
    search_queries: list[str] = field(default_factory=list)
    confidence: Confidence = "medium"
    sensitive: bool = False
    source: Literal["llm", "rules"] = "rules"

    def as_dict(self) -> dict[str, Any]:
        return {
            "intent": self.intent,
            "kind": self.kind.value,
            "secondary_intents": self.secondary_intents,
            "candidate_intents": self.candidate_intents,
            "slots": self.slots,
            "profile_slots": self.profile_slots,
            "missing_slots": self.missing_slots,
            "search_queries": self.search_queries,
            "confidence": self.confidence,
            "sensitive": self.sensitive,
            "source": self.source,
        }


def _slot_value(spec: SlotSpec, value: Any) -> Any:
    """The value if it fits the slot, else None."""
    if value is None or isinstance(value, bool):
        return None
    if spec.type == "string":
        if not isinstance(value, str | int | float):
            return None
        text = " ".join(str(value).split())[:MAX_TEXT_SLOT_CHARS]
        return text or None
    if isinstance(value, str):
        try:
            value = float(value.replace(",", "."))
        except ValueError:
            return None
    if not isinstance(value, int | float):
        return None
    if spec.type == "integer":
        if float(value) != int(value):
            return None
        value = int(value)
    if spec.min is not None and value < spec.min:
        return None
    if spec.max is not None and value > spec.max:
        return None
    return value


def _intent_list(values: Any, registry: IntentRegistry, *, exclude: set[str]) -> list[str]:
    result: list[str] = []
    for value in values if isinstance(values, list) else []:
        if (
            isinstance(value, str)
            and registry.get(value) is not None
            and not value.startswith(f"{SYSTEM_GROUP}.")
            and value not in exclude
            and value not in result
        ):
            result.append(value)
    return result[:MAX_RELATED]


def build_frame(
    raw: dict[str, Any],
    registry: IntentRegistry,
    *,
    message: str,
    profile: UserProfile | None,
    source: Literal["llm", "rules"],
) -> IntentFrame:
    """Checks raw values (from the model or the rules) against the registry."""
    question = " ".join(str(raw.get("standalone_question") or "").split())[:MAX_QUESTION_CHARS]
    question = question or message

    intent = raw.get("intent")
    spec = registry.get(intent) if isinstance(intent, str) else None
    if spec is None:
        intent, spec = UNCLEAR, registry.get(UNCLEAR)
    try:
        kind = IntentKind(raw.get("kind"))
    except ValueError:
        kind = IntentKind.LOOKUP

    confidence = raw.get("confidence")
    if confidence not in ("high", "medium", "low"):
        confidence = "medium"

    secondary = _intent_list(raw.get("secondary_intents"), registry, exclude={intent})

    # Slots: only those the question's intents use, of the right type and range (the model
    # tends to copy every profile field it was shown).
    allowed = set(spec.slots if spec else ())
    for other in secondary:
        allowed |= set(registry.intents[other].slots)
    slots: dict[str, Any] = {}
    profile_slots: list[str] = []
    raw_slots = raw.get("slots") if isinstance(raw.get("slots"), dict) else {}
    for name in registry.slots:
        if name not in allowed:
            continue
        slot_spec = registry.slots[name]
        value = _slot_value(slot_spec, raw_slots.get(name))
        from_profile = (
            profile.get(slot_spec.from_profile) if profile and slot_spec.from_profile else None
        )
        if value is None and from_profile is not None:
            value = from_profile
        if value is not None:
            slots[name] = value
            if from_profile is not None and str(value) == from_profile:
                profile_slots.append(name)

    required = spec.required_slots.get(kind, ()) if spec else ()
    missing = [name for name in required if name not in slots]

    queries: list[str] = []
    for item in raw.get("search_queries") or []:
        if isinstance(item, str):
            query = " ".join(item.split())[:MAX_QUERY_CHARS]
            if query and query not in queries:
                queries.append(query)
    queries = queries[:MAX_QUERIES] or [question]

    return IntentFrame(
        standalone_question=question,
        intent=intent,
        kind=kind,
        secondary_intents=secondary,
        candidate_intents=_intent_list(raw.get("candidate_intents"), registry, exclude=set()),
        slots=slots,
        profile_slots=profile_slots,
        missing_slots=missing,
        search_queries=queries,
        confidence=confidence,
        sensitive=bool(raw.get("sensitive")) or bool(spec and spec.sensitive),
        source=source,
    )
