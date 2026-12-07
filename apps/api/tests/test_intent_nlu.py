"""The understanding step (app/ai/intents/nlu.py) with a fake model."""

from __future__ import annotations

import json
from typing import Any

import pytest

from app.ai.intents import UserProfile, understand
from app.ai.intents.nlu import build_schema
from app.ai.intents.registry import get_registry
from app.ai.vlm.pool import ModelPool, VlmModelUnavailable

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def _model(reply: dict[str, Any] | str, seen: list[dict[str, Any]] | None = None):
    async def generate(model: str, *, system: str, user: str, schema: dict, name: str) -> str:
        if seen is not None:
            seen.append({"system": system, "user": user, "schema": schema, "name": name})
        return reply if isinstance(reply, str) else json.dumps(reply, ensure_ascii=False)

    return generate


def _reply(**overrides: Any) -> dict[str, Any]:
    slots = {name: None for name in get_registry().slots}
    slots.update(overrides.pop("slots", {}))
    base = {
        "standalone_question": "Sinh viên GPA 2.1 nợ 3 học phần có bị buộc thôi học không?",
        "intent": "diem.canh_bao_thoi_hoc",
        "secondary_intents": [],
        "candidate_intents": [],
        "kind": "personal_case",
        "slots": slots,
        "search_queries": ["điều kiện buộc thôi học", "cảnh báo kết quả học tập"],
        "confidence": "high",
        "sensitive": False,
    }
    base.update(overrides)
    return base


def test_schema_limits_intents_to_the_registry() -> None:
    registry = get_registry()
    schema = build_schema(registry)
    assert schema["properties"]["intent"]["enum"] == registry.ids()
    assert set(schema["required"]) == set(schema["properties"])
    slots = schema["properties"]["slots"]
    assert set(slots["required"]) == set(registry.slots)
    assert slots["properties"]["gpa"] == {"type": ["number", "null"]}


async def test_understand_returns_the_checked_frame() -> None:
    seen: list[dict[str, Any]] = []
    reply = _reply(slots={"gpa": 2.1, "so_hoc_phan_no": 3, "diem_ren_luyen": 140})
    frame = await understand(
        _model(reply, seen),
        ModelPool(["m"]),
        get_registry(),
        "2.1 ạ",
        history=[("user", "Em nợ 3 môn có bị đuổi học không?"), ("assistant", "Để trả lời…")],
        profile=UserProfile(academic_year="K17"),
    )
    assert frame.source == "llm"
    assert frame.intent == "diem.canh_bao_thoi_hoc"
    # 140 is out of range for a conduct score: dropped. The cohort comes from the profile.
    assert frame.slots == {"gpa": 2.1, "so_hoc_phan_no": 3, "khoa": "K17"}
    assert frame.missing_slots == []
    assert frame.standalone_question.startswith("Sinh viên GPA 2.1")
    assert seen[0]["name"] == "intent_frame"
    assert "CÁC TIN TRƯỚC" in seen[0]["user"] and "khóa K17" in seen[0]["user"]
    assert "diem.canh_bao_thoi_hoc" in seen[0]["system"]


async def test_unknown_intents_are_dropped() -> None:
    reply = _reply(intent="bia.dat", secondary_intents=["hoc_bong.dieu_kien", "khong.co"])
    frame = await understand(_model(reply), ModelPool(["m"]), get_registry(), "x y z")
    assert frame.intent == "he_thong.chua_ro"
    assert frame.secondary_intents == ["hoc_bong.dieu_kien"]


async def test_sensitive_intent_is_always_sensitive() -> None:
    reply = _reply(intent="ho_tro.suc_khoe_tam_ly", kind="lookup", sensitive=False)
    frame = await understand(_model(reply), ModelPool(["m"]), get_registry(), "em áp lực quá")
    assert frame.sensitive is True


@pytest.mark.parametrize("failure", ["not json", "unavailable"])
async def test_model_failure_falls_back_to_rules(failure: str) -> None:
    if failure == "unavailable":

        async def generate(model: str, **_: Any) -> str:
            raise VlmModelUnavailable("down")

    else:
        generate = _model("{not json")
    frame = await understand(
        generate, ModelPool(["m"]), get_registry(), "Hạn nộp học phí kỳ này là khi nào?"
    )
    assert frame.source == "rules"
    assert frame.intent == "hoc_phi.han_nop"
