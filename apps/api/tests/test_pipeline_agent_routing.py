"""Integration tests for pipeline agent routing (PLAN.md §Giai đoạn 2)."""

from __future__ import annotations

import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.ai.agents.academic.agent import AgentResult
from app.ai.routing.rules import RouteLabel
from app.ai.vlm.pool import ModelPool
from app.db.models import AnswerSource
from app.services.rag.pipeline import answer_turn

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def test_guest_user_multi_step_falls_back_to_standard_rag() -> None:
    db = AsyncMock()
    provider = AsyncMock()
    provider.embed = AsyncMock(return_value=[[0.1] * 1536])
    generate = AsyncMock()
    pool = MagicMock(spec=ModelPool)

    question = "Nếu sinh viên bị cảnh báo học vụ mức 1 và muốn xin học bổng thì điều kiện là gì?"

    with (
        patch("app.services.faq_service.match_exact", new_callable=AsyncMock, return_value=None),
        patch(
            "app.services.rag.pipeline.answer_question", new_callable=AsyncMock
        ) as mock_answer_rag,
    ):
        mock_answer = MagicMock()
        mock_answer.answer = "Quy định học bổng yêu cầu điểm rèn luyện tốt."
        mock_answer.handover = False
        mock_answer.confidence = 0.8
        mock_answer.citations = []
        mock_answer.reason = "answered"
        mock_answer_rag.return_value = mock_answer

        ans = await answer_turn(
            db,
            provider,
            generate,
            pool,
            question,
            user_id=None,  # Guest user
        )

        assert ans.route_decision == RouteLabel.MULTI_STEP_RETRIEVAL.value
        assert "Khách vãng lai fallback sang Standard RAG" in ans.route_reason
        assert ans.source == AnswerSource.RAG
        assert ans.answer == "Quy định học bổng yêu cầu điểm rèn luyện tốt."
        # The flow records the steps really taken, in order, for the admin graph.
        assert [step["step"] for step in ans.flow] == [
            "guardrail",
            "faq_exact",
            "router",
            "agent",
            "retrieve",
        ]
        assert ans.flow[3]["status"] == "skip"
        assert ans.flow[4]["status"] == "hit"


async def test_authenticated_user_multi_step_invokes_agent() -> None:
    db = AsyncMock()
    provider = AsyncMock()
    generate = AsyncMock()
    pool = MagicMock(spec=ModelPool)
    llm = AsyncMock()

    user_id = uuid.uuid4()
    question = "So sánh điều kiện cảnh báo học tập và xét học bổng khuyến khích"

    mock_agent_result = AgentResult(
        answer="Căn cứ theo Điều 15 [1] và Điều 8 [2], hai điều kiện khác nhau như sau...",
        handover=False,
        confidence=0.9,
        citations=[{"title": "Quy chế đào tạo", "relevance": 90}],
        tool_calls=[{"name": "search_documents"}, {"name": "get_document_section"}],
        steps=2,
        prompt_tokens=400,
        completion_tokens=100,
        total_tokens=500,
        latency_ms=1200,
        reason="agent_completed",
    )

    with (
        patch("app.services.faq_service.match_exact", new_callable=AsyncMock, return_value=None),
        patch(
            "app.services.rag.pipeline.run_academic_agent",
            new_callable=AsyncMock,
            return_value=mock_agent_result,
        ) as mock_agent_call,
    ):
        ans = await answer_turn(
            db,
            provider,
            generate,
            pool,
            question,
            user_id=user_id,  # Authenticated user
            llm=llm,
        )

        assert mock_agent_call.call_count == 1
        assert ans.route_decision == RouteLabel.MULTI_STEP_RETRIEVAL.value
        assert ans.source == AnswerSource.AGENT
        assert ans.handover is False
        assert "Căn cứ theo Điều 15" in ans.answer
        assert len(ans.tool_calls) == 2
        assert ans.total_tokens == 500
        assert ans.latency_ms == 1200
        assert [step["step"] for step in ans.flow] == ["guardrail", "faq_exact", "router", "agent"]
        assert ans.flow[-1] == {"step": "agent", "status": "hit", "detail": "2 lần gọi công cụ"}


async def test_shadow_intent_mode_traces_the_frame_without_changing_the_route() -> None:
    """INTENT_MODE=shadow: the understanding step runs and is traced; the old route answers."""
    import json

    from app.ai.intents.frame import UserProfile
    from app.ai.intents.registry import get_registry

    db = AsyncMock()
    provider = AsyncMock()
    provider.embed = AsyncMock(return_value=[[0.1] * 1536])
    slots = {name: None for name in get_registry().slots}
    slots["so_hoc_phan_no"] = 3
    frame = {
        "standalone_question": "Sinh viên nợ 3 học phần có bị buộc thôi học không?",
        "intent": "diem.canh_bao_thoi_hoc",
        "secondary_intents": [],
        "candidate_intents": [],
        "kind": "personal_case",
        "slots": slots,
        "search_queries": ["điều kiện buộc thôi học"],
        "confidence": "high",
        "sensitive": False,
    }
    calls: list[str] = []

    async def generate(model: str, *, system: str, user: str, schema: dict, name: str) -> str:
        calls.append(name)
        return json.dumps(frame, ensure_ascii=False)

    question = "Nếu sinh viên bị cảnh báo học vụ mức 1 và muốn xin học bổng thì điều kiện là gì?"

    async def run(mode: str):
        with (
            patch("app.services.rag.pipeline.settings.intent_mode", mode),
            patch(
                "app.services.faq_service.match_exact", new_callable=AsyncMock, return_value=None
            ),
            patch(
                "app.services.faq_service.semantic_candidates",
                new_callable=AsyncMock,
                return_value=[],
            ),
            patch(
                "app.services.rag.pipeline.answer_question", new_callable=AsyncMock
            ) as mock_answer_rag,
        ):
            mock_answer = MagicMock(
                answer="Theo quy chế…",
                handover=False,
                confidence=0.8,
                citations=[],
                reason="answered",
            )
            mock_answer.sources = [1, 2]
            mock_answer_rag.return_value = mock_answer
            ans = await answer_turn(
                db,
                provider,
                generate,
                ModelPool(["m"]),
                question,
                user_id=None,
                profile=UserProfile(academic_year="K17"),
            )
            return ans, mock_answer_rag.call_args.args[4]

    before, _ = await run("off")
    assert calls == [] and before.intent_frame is None
    ans, searched = await run("shadow")

    assert calls == ["intent_frame"]
    # Same route and answer as without intent recognition.
    assert (ans.route_decision, ans.source, ans.answer) == (
        before.route_decision,
        before.source,
        before.answer,
    )
    # First question: the rewrite is traced but the message itself is searched.
    assert searched == question
    steps = [step["step"] for step in ans.flow]
    assert steps == ["guardrail", "faq_exact", "understand"] + [
        step["step"] for step in before.flow[2:]
    ]
    assert ans.flow[2]["detail"].startswith("diem.canh_bao_thoi_hoc · personal_case")
    assert ans.intent_frame is not None
    assert ans.intent_frame["intent"] == "diem.canh_bao_thoi_hoc"
    assert ans.intent_frame["slots"] == {"so_hoc_phan_no": 3, "khoa": "K17"}
    # A guest with a personal case and no GPA: the dispatcher would ask for it.
    assert ans.intent_frame["action"] == "ask_slots"
    assert ans.intent_frame["ask_slots"] == ["gpa"]
