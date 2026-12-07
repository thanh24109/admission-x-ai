"""The dispatcher: an intent frame becomes one action (docs/intent/DESIGN.md §6).

Pure (no model, no database), like ai/decision: the first rule that applies wins.

    out of scope (no academic keyword)   → REFUSE
    sensitive                            → SENSITIVE_HANDOVER
    unclear or low confidence            → CHOOSE_INTENT (or LOOKUP when it has academic keywords)
    status                               → STATUS
    required slots missing, not yet asked→ ASK_SLOTS
    several intents or a personal case   → AGENT (guests: LOOKUP)
    procedure / deadline / exception     → PROCEDURE / DEADLINE / EXCEPTION
    otherwise                            → LOOKUP

Each action also carries the old router label, so `route_decision` keeps its meaning.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum

from app.ai.intents.frame import OUT_OF_SCOPE, UNCLEAR, IntentFrame, IntentKind
from app.ai.intents.registry import IntentRegistry
from app.ai.routing.rules import RouteLabel

# Every slot question starts with this, so the next turn can tell it was already asked.
ASK_SLOTS_PREFIX = "Để trả lời đúng trường hợp của bạn"


class ActionType(StrEnum):
    REFUSE = "refuse"
    SENSITIVE_HANDOVER = "sensitive_handover"
    CHOOSE_INTENT = "choose_intent"
    ASK_SLOTS = "ask_slots"
    LOOKUP = "lookup"
    PROCEDURE = "procedure"
    DEADLINE = "deadline"
    AGENT = "agent"
    EXCEPTION = "exception"
    STATUS = "status"


@dataclass(frozen=True)
class Action:
    type: ActionType
    reason: str
    legacy_route: RouteLabel = RouteLabel.SIMPLE_RETRIEVAL
    ask_slots: tuple[str, ...] = ()
    # Intent ids offered as chips when the question is unclear.
    chips: tuple[str, ...] = field(default=())

    def describe(self) -> str:
        if self.type is ActionType.ASK_SLOTS:
            return f"{self.type.value}({', '.join(self.ask_slots)})"
        return self.type.value


def asked_for_slots(history: list[tuple[str, str]] | None) -> bool:
    """Whether the assistant's last message was a slot question."""
    for role, content in reversed(history or []):
        if role == "assistant":
            return content.startswith(ASK_SLOTS_PREFIX)
    return False


def decide(
    frame: IntentFrame,
    registry: IntentRegistry,
    *,
    signed_in: bool,
    has_academic_keywords: bool,
    asked_before: bool = False,
) -> Action:
    multi = bool(frame.secondary_intents) or frame.kind is IntentKind.PERSONAL_CASE
    multi_route = RouteLabel.MULTI_STEP_RETRIEVAL if multi else RouteLabel.SIMPLE_RETRIEVAL

    if frame.intent == OUT_OF_SCOPE:
        if not has_academic_keywords:
            return Action(ActionType.REFUSE, "Ngoài phạm vi học vụ", RouteLabel.OUT_OF_SCOPE)
        return Action(
            ActionType.LOOKUP,
            "Bị cho là ngoài phạm vi nhưng có từ khóa học vụ: vẫn tra cứu",
            RouteLabel.SIMPLE_RETRIEVAL,
        )

    if frame.sensitive:
        return Action(
            ActionType.SENSITIVE_HANDOVER,
            "Tình huống nhạy cảm: chuyển cán bộ hỗ trợ ngay",
            RouteLabel.SIMPLE_RETRIEVAL,
        )

    if frame.intent == UNCLEAR or frame.confidence == "low":
        chips = tuple(frame.candidate_intents)
        if frame.intent != UNCLEAR and frame.intent not in chips:
            chips = (frame.intent, *chips)
        if has_academic_keywords and not chips:
            return Action(
                ActionType.LOOKUP,
                "Chưa rõ ý định nhưng có từ khóa học vụ: vẫn tra cứu",
                RouteLabel.SIMPLE_RETRIEVAL,
            )
        return Action(
            ActionType.CHOOSE_INTENT,
            "Chưa rõ ý định: đề nghị chọn chủ đề",
            RouteLabel.UNCERTAIN,
            chips=chips[:3],
        )

    if frame.kind is IntentKind.STATUS:
        return Action(ActionType.STATUS, "Hỏi tình trạng hồ sơ", RouteLabel.SIMPLE_RETRIEVAL)

    if frame.missing_slots and not asked_before:
        return Action(
            ActionType.ASK_SLOTS,
            "Thiếu thông tin để xét trường hợp riêng",
            RouteLabel.UNCERTAIN,
            ask_slots=tuple(frame.missing_slots),
        )

    if multi:
        if signed_in:
            reason = "Câu gộp nhiều chủ đề" if frame.secondary_intents else "Trường hợp cá nhân"
            return Action(ActionType.AGENT, reason, multi_route)
        return Action(ActionType.LOOKUP, "Khách chưa đăng nhập: tra cứu thường", multi_route)

    by_kind = {
        IntentKind.PROCEDURE: (ActionType.PROCEDURE, "Hỏi thủ tục"),
        IntentKind.DEADLINE: (ActionType.DEADLINE, "Hỏi thời hạn"),
        IntentKind.EXCEPTION: (ActionType.EXCEPTION, "Trường hợp ngoại lệ"),
    }
    action_type, reason = by_kind.get(frame.kind, (ActionType.LOOKUP, "Tra cứu quy định"))
    return Action(action_type, reason, RouteLabel.SIMPLE_RETRIEVAL)


def slot_question(slots: tuple[str, ...] | list[str], registry: IntentRegistry, intent: str) -> str:
    """The question asking the student for the missing slots (starts with ASK_SLOTS_PREFIX)."""
    spec = registry.get(intent)
    if spec is not None and spec.clarify:
        return f"{ASK_SLOTS_PREFIX}, {spec.clarify}"
    labels = [registry.slots[name].label if name in registry.slots else name for name in slots]
    return (
        f"{ASK_SLOTS_PREFIX}, mình cần thêm: {', '.join(labels)}. "
        "Bạn cho mình biết nhé; nếu không tiện, mình sẽ trả lời theo quy định chung."
    )
