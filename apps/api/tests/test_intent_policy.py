"""The dispatcher (app/ai/intents/policy.py): one case per rule, in order."""

from __future__ import annotations

import pytest

from app.ai.intents import (
    ActionType,
    IntentFrame,
    IntentKind,
    asked_for_slots,
    decide,
    slot_question,
)
from app.ai.intents.policy import ASK_SLOTS_PREFIX
from app.ai.intents.registry import get_registry
from app.ai.routing.rules import RouteLabel


def _frame(intent: str = "diem.canh_bao_thoi_hoc", kind: IntentKind = IntentKind.LOOKUP, **kw):
    return IntentFrame(standalone_question="q", intent=intent, kind=kind, **kw)


@pytest.mark.parametrize(
    ("frame", "options", "expected", "route"),
    [
        (_frame("he_thong.ngoai_pham_vi"), {}, ActionType.REFUSE, RouteLabel.OUT_OF_SCOPE),
        (
            _frame("he_thong.ngoai_pham_vi"),
            {"has_academic_keywords": True},
            ActionType.LOOKUP,
            RouteLabel.SIMPLE_RETRIEVAL,
        ),
        (_frame(sensitive=True), {}, ActionType.SENSITIVE_HANDOVER, RouteLabel.SIMPLE_RETRIEVAL),
        (
            _frame("he_thong.chua_ro", candidate_intents=["thi.hoan_thi"]),
            {},
            ActionType.CHOOSE_INTENT,
            RouteLabel.UNCERTAIN,
        ),
        (
            _frame("he_thong.chua_ro"),
            {"has_academic_keywords": True},
            ActionType.LOOKUP,
            RouteLabel.SIMPLE_RETRIEVAL,
        ),
        (_frame(kind=IntentKind.STATUS), {}, ActionType.STATUS, RouteLabel.SIMPLE_RETRIEVAL),
        (
            _frame(kind=IntentKind.PERSONAL_CASE, missing_slots=["gpa"]),
            {},
            ActionType.ASK_SLOTS,
            RouteLabel.UNCERTAIN,
        ),
        (
            _frame(kind=IntentKind.PERSONAL_CASE, missing_slots=["gpa"]),
            {"asked_before": True},
            ActionType.AGENT,
            RouteLabel.MULTI_STEP_RETRIEVAL,
        ),
        (
            _frame(kind=IntentKind.PERSONAL_CASE),
            {"signed_in": False},
            ActionType.LOOKUP,
            RouteLabel.MULTI_STEP_RETRIEVAL,
        ),
        (
            _frame(secondary_intents=["hoc_bong.dieu_kien"]),
            {},
            ActionType.AGENT,
            RouteLabel.MULTI_STEP_RETRIEVAL,
        ),
        (_frame(kind=IntentKind.PROCEDURE), {}, ActionType.PROCEDURE, RouteLabel.SIMPLE_RETRIEVAL),
        (_frame(kind=IntentKind.DEADLINE), {}, ActionType.DEADLINE, RouteLabel.SIMPLE_RETRIEVAL),
        (_frame(kind=IntentKind.EXCEPTION), {}, ActionType.EXCEPTION, RouteLabel.SIMPLE_RETRIEVAL),
        (_frame(), {}, ActionType.LOOKUP, RouteLabel.SIMPLE_RETRIEVAL),
    ],
)
def test_decide(frame: IntentFrame, options: dict, expected: ActionType, route: RouteLabel) -> None:
    kwargs = {"signed_in": True, "has_academic_keywords": False, **options}
    action = decide(frame, get_registry(), **kwargs)
    assert action.type is expected
    assert action.legacy_route is route


def test_low_confidence_offers_the_guess_first() -> None:
    frame = _frame(confidence="low", candidate_intents=["thi.hoan_thi"])
    action = decide(frame, get_registry(), signed_in=True, has_academic_keywords=False)
    assert action.chips == ("diem.canh_bao_thoi_hoc", "thi.hoan_thi")


def test_slot_question_is_asked_once() -> None:
    registry = get_registry()
    question = slot_question(["gpa"], registry, "diem.canh_bao_thoi_hoc")
    assert question.startswith(ASK_SLOTS_PREFIX)
    assert "điểm trung bình tích lũy" in question
    assert asked_for_slots([("user", "Em nợ 3 môn?"), ("assistant", question)])
    assert not asked_for_slots([("assistant", question), ("user", "?"), ("assistant", "Theo…")])
    assert not asked_for_slots(None)
