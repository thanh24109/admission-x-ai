"""Integration tests for pipeline agent routing (PLAN.md §Giai đoạn 2)."""

from __future__ import annotations

import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.ai.agents.academic.agent import AgentResult
from app.ai.intents import get_registry
from app.ai.intents.rules import classify_by_rules
from app.ai.routing.rules import RouteLabel
from app.ai.vlm.pool import ModelPool
from app.db.models import AnswerSource
from app.services.rag.pipeline import answer_turn

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture(autouse=True)
def default_routing():
    """The code defaults, whatever the local .env says (ROUTER_MODE=phobert, INTENT_MODE=shadow
    made the flows of these tests differ from machine to machine)."""
    with (
        patch("app.services.rag.pipeline.settings.router_mode", "rules"),
        patch("app.services.rag.pipeline.settings.intent_mode", "off"),
        patch("app.services.rag.pipeline.settings.agent_enabled", False),
    ):
        yield


# The agent tests below turn it on (AGENT_ENABLED=true); it is off by default.
AGENT_ON = patch("app.services.rag.pipeline.settings.agent_enabled", True)


async def test_guest_user_multi_step_falls_back_to_standard_rag() -> None:
    db = AsyncMock()
    provider = AsyncMock()
    provider.embed = AsyncMock(return_value=[[0.1] * 1536])
    generate = AsyncMock()
    pool = MagicMock(spec=ModelPool)

    question = "Nếu sinh viên bị cảnh báo học vụ mức 1 và muốn xin học bổng thì điều kiện là gì?"

    with (
        AGENT_ON,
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
        AGENT_ON,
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


def _agent_result(*, handover: bool) -> AgentResult:
    return AgentResult(
        answer="Theo Điều 16 [1], sinh viên bị buộc thôi học khi…" if not handover else "…",
        handover=handover,
        confidence=0.85 if not handover else 0.0,
        citations=[] if handover else [{"title": "Quy chế đào tạo", "source": "Điều 16 · trang 7"}],
        tool_calls=[{"name": "search_documents"}],
        steps=2,
        prompt_tokens=300,
        completion_tokens=80,
        total_tokens=380,
        latency_ms=900,
        reason="agent_completed",
    )


def _rag_miss() -> MagicMock:
    miss = MagicMock(
        answer="Chưa tìm thấy quy định phù hợp…",
        handover=True,
        confidence=0.0,
        citations=[],
        reason="no_sources",
    )
    miss.sources = []
    return miss


async def _simple_turn(*, user_id, rag, agent, llm=True, router_mode="rules", agent_enabled=True):
    """A simple question (router: simple_retrieval) with the given RAG result and agent mock."""
    provider = AsyncMock()
    provider.embed = AsyncMock(return_value=[[0.1] * 1536])
    with (
        patch("app.services.rag.pipeline.settings.router_mode", router_mode),
        patch("app.services.rag.pipeline.settings.agent_enabled", agent_enabled),
        patch("app.services.faq_service.match_exact", new_callable=AsyncMock, return_value=None),
        patch(
            "app.services.faq_service.semantic_candidates",
            new_callable=AsyncMock,
            return_value=[],
        ),
        patch(
            "app.services.rag.pipeline.answer_question", new_callable=AsyncMock, return_value=rag
        ),
        patch("app.services.rag.pipeline.run_academic_agent", agent),
    ):
        return await answer_turn(
            AsyncMock(),
            provider,
            AsyncMock(),
            MagicMock(spec=ModelPool),
            "Sinh viên bị buộc thôi học trong trường hợp nào?",
            user_id=user_id,
            llm=AsyncMock() if llm else None,
        )


async def test_safety_net_rag_miss_escalates_to_agent() -> None:
    agent = AsyncMock(return_value=_agent_result(handover=False))
    ans = await _simple_turn(user_id=uuid.uuid4(), rag=_rag_miss(), agent=agent)

    assert agent.await_count == 1
    assert ans.source == AnswerSource.AGENT
    assert ans.handover is False
    assert ans.route_decision == RouteLabel.MULTI_STEP_RETRIEVAL.value
    assert "chuyển Agent" in ans.route_reason
    assert [s["step"] for s in ans.flow][-3:] == ["retrieve", "faq_semantic", "agent_escalation"]
    assert ans.flow[-1]["status"] == "hit"


async def test_safety_net_agent_also_finds_nothing_keeps_the_rag_handover() -> None:
    agent = AsyncMock(return_value=_agent_result(handover=True))
    ans = await _simple_turn(user_id=uuid.uuid4(), rag=_rag_miss(), agent=agent)

    assert agent.await_count == 1
    assert ans.source == AnswerSource.HANDOVER
    assert ans.answer == "Chưa tìm thấy quy định phù hợp…"
    assert ans.flow[-1] == {
        "step": "agent_escalation",
        "status": "handover",
        "detail": "RAG không đủ căn cứ · 1 lần gọi công cụ",
    }


async def test_safety_net_agent_error_keeps_the_rag_answer() -> None:
    agent = AsyncMock(side_effect=KeyError("boom"))
    ans = await _simple_turn(user_id=uuid.uuid4(), rag=_rag_miss(), agent=agent)

    assert ans.source == AnswerSource.HANDOVER
    assert ans.answer == "Chưa tìm thấy quy định phù hợp…"
    assert ans.flow[-1]["step"] == "agent_escalation"
    assert ans.flow[-1]["status"] == "fail"


@pytest.mark.parametrize(
    ("case", "kwargs"),
    [
        ("guest", {"user_id": None}),
        ("no model client", {"user_id": uuid.uuid4(), "llm": False}),
        ("plain-RAG baseline", {"user_id": uuid.uuid4(), "router_mode": "off"}),
    ],
)
async def test_safety_net_skipped(case: str, kwargs: dict) -> None:
    agent = AsyncMock(return_value=_agent_result(handover=False))
    ans = await _simple_turn(rag=_rag_miss(), agent=agent, **kwargs)

    assert agent.await_count == 0, case
    assert ans.source == AnswerSource.HANDOVER
    assert "agent_escalation" not in [s["step"] for s in ans.flow]


@pytest.mark.parametrize("label", [RouteLabel.UNCERTAIN, RouteLabel.OUT_OF_SCOPE])
async def test_safety_net_skipped_when_the_router_did_not_pick_rag(label: RouteLabel) -> None:
    """Unclear or out-of-scope picks that a guard kept searching end as before (clarify or
    handover); the agent is not spent on them."""
    from app.ai.routing.rules import RouteDecision

    agent = AsyncMock(return_value=_agent_result(handover=False))
    with patch(
        "app.services.rag.pipeline.route_academic_query",
        return_value=RouteDecision(label=label, confidence=0.5, reason="test"),
    ):
        ans = await _simple_turn(user_id=uuid.uuid4(), rag=_rag_miss(), agent=agent)

    assert agent.await_count == 0
    assert ans.source in (AnswerSource.CLARIFY, AnswerSource.HANDOVER)
    assert "agent_escalation" not in [s["step"] for s in ans.flow]


async def test_safety_net_not_used_when_rag_answers() -> None:
    answered = MagicMock(
        answer="Theo Điều 16…", handover=False, confidence=0.8, citations=[], reason="answered"
    )
    answered.sources = [1]
    agent = AsyncMock(return_value=_agent_result(handover=False))
    ans = await _simple_turn(user_id=uuid.uuid4(), rag=answered, agent=agent)

    assert agent.await_count == 0
    assert ans.source == AnswerSource.RAG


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


# PhoBERT's grey zone: the intent step decides (refuse, ask back or search).


def _frame(intent: str, *, candidates: list[str] | None = None, confidence: str = "high"):
    from app.ai.intents import IntentFrame
    from app.ai.intents.frame import IntentKind

    return IntentFrame(
        standalone_question="câu hỏi",
        intent=intent,
        kind=IntentKind.LOOKUP,
        candidate_intents=candidates or [],
        confidence=confidence,
        source="llm",
    )


async def _grey_turn(question: str, label: RouteLabel, understood, *, found: bool = True):
    """A turn whose router says `label`; `understood` is the intent step's frame (or error);
    `found`: whether retrieval answers (False: nothing grounded, a handover)."""
    from app.ai.routing.rules import RouteDecision

    if found:
        answered = MagicMock(
            answer="Theo quy định…",
            handover=False,
            confidence=0.8,
            citations=[],
            reason="answered",
        )
        answered.sources = [1]
    else:
        answered = _rag_miss()
    understand = AsyncMock(side_effect=understood if isinstance(understood, Exception) else None)
    if not isinstance(understood, Exception):
        understand.return_value = understood
    rag = AsyncMock(return_value=answered)
    with (
        patch(
            "app.services.rag.pipeline.route_academic_query",
            return_value=RouteDecision(label=label, confidence=0.6, reason="PhoBERT"),
        ),
        patch("app.services.rag.pipeline.understand", understand),
        patch("app.services.faq_service.match_exact", new_callable=AsyncMock, return_value=None),
        patch(
            "app.services.faq_service.semantic_candidates",
            new_callable=AsyncMock,
            return_value=[],
        ),
        patch("app.services.rag.pipeline.answer_question", rag),
    ):
        provider = AsyncMock()
        provider.embed = AsyncMock(return_value=[[0.1] * 1536])
        ans = await answer_turn(
            AsyncMock(),
            provider,
            AsyncMock(),
            MagicMock(spec=ModelPool),
            question,
            user_id=uuid.uuid4(),
            llm=AsyncMock(),
        )
    return ans, understand, rag


async def test_grey_zone_out_of_scope_confirmed_by_intent_is_refused() -> None:
    from app.ai.intents.frame import OUT_OF_SCOPE

    ans, understand, rag = await _grey_turn(
        "Gợi ý quán cà phê yên tĩnh gần trường để học nhóm.",
        RouteLabel.OUT_OF_SCOPE,
        _frame(OUT_OF_SCOPE),
    )

    assert understand.await_count == 1
    assert rag.await_count == 0
    assert ans.source == AnswerSource.OUT_OF_SCOPE
    assert ans.route_decision == RouteLabel.OUT_OF_SCOPE.value
    assert [s["step"] for s in ans.flow][-2:] == ["intent_check", "out_of_scope"]


async def test_grey_zone_out_of_scope_that_is_academic_is_searched() -> None:
    ans, _, rag = await _grey_turn(
        "Bộ phận một cửa làm việc vào giờ nào?",
        RouteLabel.OUT_OF_SCOPE,
        _frame("dkhp.thoi_gian_dang_ky"),
    )

    assert rag.await_count == 1
    assert ans.source == AnswerSource.RAG
    assert ans.route_decision == RouteLabel.SIMPLE_RETRIEVAL.value
    assert "Ý định: dkhp.thoi_gian_dang_ky" in ans.route_reason
    check = next(s for s in ans.flow if s["step"] == "intent_check")
    assert check["status"] == "override"


async def test_grey_zone_unclear_question_is_asked_back_with_topics() -> None:
    from app.ai.intents.frame import UNCLEAR

    ans, _, rag = await _grey_turn(
        "Em muốn hỏi về điểm.",
        RouteLabel.UNCERTAIN,
        _frame(UNCLEAR, candidates=["dkhp.han_muc_tin_chi", "dkhp.rut_hoc_phan"]),
    )

    assert rag.await_count == 0
    assert ans.source == AnswerSource.CLARIFY
    assert "Số tín chỉ được đăng ký hay Rút học phần" in ans.answer
    assert [s["step"] for s in ans.flow][-2:] == ["intent_check", "clarify"]


async def test_grey_zone_clear_intent_is_searched_without_asking() -> None:
    ans, _, rag = await _grey_turn(
        "Rút học phần thì làm thế nào ạ?", RouteLabel.UNCERTAIN, _frame("dkhp.rut_hoc_phan")
    )

    assert rag.await_count == 1
    assert ans.source == AnswerSource.RAG
    assert "fail_open" not in [s["step"] for s in ans.flow]


async def test_grey_zone_intent_failure_keeps_the_router_path() -> None:
    ans, understand, rag = await _grey_turn(
        "Rút học phần thì làm thế nào ạ?", RouteLabel.UNCERTAIN, RuntimeError("boom")
    )

    assert understand.await_count == 1
    assert rag.await_count == 1
    assert "fail_open" in [s["step"] for s in ans.flow]


@pytest.mark.parametrize(
    ("question", "label"),
    [
        ("Giá vàng hôm nay là bao nhiêu?", RouteLabel.OUT_OF_SCOPE),  # on the out-of-scope list
        ("Kỷ luật cảnh cáo có hiệu lực bao lâu?", RouteLabel.OUT_OF_SCOPE),  # academic keyword
        ("Sinh viên bị buộc thôi học trong trường hợp nào?", RouteLabel.SIMPLE_RETRIEVAL),
    ],
)
async def test_intent_step_not_paid_outside_the_grey_zone(question: str, label: RouteLabel) -> None:
    _, understand, _ = await _grey_turn(question, label, _frame("dkhp.rut_hoc_phan"))

    assert understand.await_count == 0


async def test_grey_zone_unsure_router_is_not_refused_on_the_intent_alone() -> None:
    """PhoBERT unsure + intent "out of scope": searched as before (school topics outside the intent
    list, e.g. a contest, were refused otherwise)."""
    from app.ai.intents.frame import OUT_OF_SCOPE

    ans, _, rag = await _grey_turn(
        "Giải nhất cuộc thi Sáng tạo năng lượng xanh trị giá bao nhiêu?",
        RouteLabel.UNCERTAIN,
        _frame(OUT_OF_SCOPE),
    )

    assert rag.await_count == 1
    assert ans.source == AnswerSource.RAG
    steps = [s["step"] for s in ans.flow]
    assert "intent_check" in steps and "fail_open" in steps


async def test_agent_off_multi_step_question_takes_plain_rag() -> None:
    """AGENT_ENABLED=false (the default): a multi-step question is answered by RAG and
    the agent is never called."""
    agent = AsyncMock()
    answered = MagicMock(
        answer="Theo quy định…", handover=False, confidence=0.8, citations=[], reason="answered"
    )
    semantic = AsyncMock(return_value=[])
    with (
        patch("app.services.faq_service.match_exact", new_callable=AsyncMock, return_value=None),
        patch("app.services.faq_service.semantic_candidates", semantic),
        patch("app.services.rag.pipeline.answer_question", AsyncMock(return_value=answered)),
        patch("app.services.rag.pipeline.run_academic_agent", agent),
    ):
        provider = AsyncMock()
        provider.embed = AsyncMock(return_value=[[0.1] * 1024])
        ans = await answer_turn(
            AsyncMock(),
            provider,
            AsyncMock(),
            MagicMock(spec=ModelPool),
            "So sánh điều kiện cảnh báo học tập và xét học bổng khuyến khích",
            user_id=uuid.uuid4(),
            llm=AsyncMock(),
        )

    assert agent.await_count == 0
    assert semantic.await_count == 0  # the documents answered: no FAQ is looked up
    assert ans.source == AnswerSource.RAG
    assert ans.route_decision == RouteLabel.MULTI_STEP_RETRIEVAL.value
    skip = next(s for s in ans.flow if s["step"] == "agent")
    assert skip["status"] == "skip"


async def test_agent_off_no_safety_net() -> None:
    agent = AsyncMock(return_value=_agent_result(handover=False))
    ans = await _simple_turn(
        user_id=uuid.uuid4(), rag=_rag_miss(), agent=agent, agent_enabled=False
    )

    assert agent.await_count == 0
    assert ans.source == AnswerSource.HANDOVER
    assert "agent_escalation" not in [s["step"] for s in ans.flow]


async def test_grey_zone_short_unclear_question_is_asked_back_whatever_the_label() -> None:
    """PhoBERT leaned to out of scope, the intent step could not tell what was asked and the
    question is short ("Thế còn vụ kia?"): ask back at once, never search on a guess."""
    from app.ai.intents.frame import UNCLEAR

    ans, _, rag = await _grey_turn("Thế còn vụ kia?", RouteLabel.OUT_OF_SCOPE, _frame(UNCLEAR))

    assert rag.await_count == 0
    assert ans.source == AnswerSource.CLARIFY
    assert [s["step"] for s in ans.flow][-2:] == ["intent_check", "clarify"]


async def test_grey_zone_long_unclear_question_is_searched_first() -> None:
    """A longer question names something ("Quay cóp trong phòng thi bị trừ bao nhiêu điểm?"):
    an unclear intent does not stop the search, and the answer found is kept."""
    from app.ai.intents.frame import UNCLEAR

    ans, _, rag = await _grey_turn(
        "Quay cóp trong phòng thi bị trừ bao nhiêu điểm?", RouteLabel.UNCERTAIN, _frame(UNCLEAR)
    )

    assert rag.await_count == 1
    assert ans.source == AnswerSource.RAG
    assert "fail_open" in [s["step"] for s in ans.flow]


async def test_grey_zone_long_unclear_question_with_nothing_found_is_asked_back() -> None:
    from app.ai.intents.frame import UNCLEAR

    ans, _, rag = await _grey_turn(
        "Sau đây tôi sẽ đếm từ 1 đến 10 one two three four",
        RouteLabel.OUT_OF_SCOPE,
        _frame(UNCLEAR),
        found=False,
    )

    assert rag.await_count == 1
    assert ans.source == AnswerSource.CLARIFY
    assert ans.flow[-1]["step"] == "clarify"


@pytest.mark.parametrize(
    "text",
    [
        "Xin chào",
        "Xin chào cậu",
        "chào bạn nhé",
        "Hi ebot",
        "Xin chào thầy cô",
        "xin chao cau",
        "Bạn là ai?",
        "bạn giúp gì được",
    ],
)
def test_greetings_are_recognised(text: str) -> None:
    from app.services.rag.pipeline import is_greeting_or_intro

    assert is_greeting_or_intro(text)


@pytest.mark.parametrize(
    "text",
    [
        "chào bạn cho mình hỏi chút",
        "Chào, mình muốn hỏi",
        "chào bạn học phí bao nhiêu",
        "Xin chào Sau đây tôi sẽ đếm từ 1 đến 10 one two three",
    ],
)
def test_messages_that_ask_something_are_not_greetings(text: str) -> None:
    from app.services.rag.pipeline import is_greeting_or_intro

    assert not is_greeting_or_intro(text)


def test_greeting_answer_is_not_marked_as_a_faq_for_the_web() -> None:
    from app.services.rag.pipeline import greeting_answer

    assert greeting_answer().status == "greeting"


# --- INTENT_MODE=on: the intent step's queries reach the search ------------------------------------


async def _intent_on_turn(question: str, *, reason: str = "answered", router_mode: str = "rules"):
    frame = classify_by_rules(question, get_registry())
    frame.search_queries = ["điều kiện buộc thôi học"]
    understand = AsyncMock(return_value=frame)
    rag = AsyncMock(
        return_value=MagicMock(
            answer="…", handover=reason != "answered", confidence=0.8, citations=[], reason=reason
        )
    )
    provider = AsyncMock()
    provider.embed = AsyncMock(return_value=[[0.1] * 1024])
    with (
        patch("app.services.rag.pipeline.settings.intent_mode", "on"),
        patch("app.services.rag.pipeline.settings.router_mode", router_mode),
        patch("app.services.rag.pipeline.understand", understand),
        patch("app.services.faq_service.match_exact", AsyncMock(return_value=None)),
        patch("app.services.faq_service.semantic_candidates", AsyncMock(return_value=[])),
        patch("app.services.rag.pipeline.answer_question", rag),
    ):
        ans = await answer_turn(
            AsyncMock(), provider, AsyncMock(), MagicMock(spec=ModelPool), question, top_k=8
        )
    return ans, understand, rag


async def test_intent_on_searches_the_documents_terms_too() -> None:
    ans, understand, rag = await _intent_on_turn("Khi nào thì bị đuổi học?")
    assert understand.await_count == 1
    assert rag.await_args.kwargs["queries"] == ["điều kiện buộc thôi học"]
    assert ans.intent_frame is not None
    assert "understand" in [step["step"] for step in ans.flow]


async def test_intent_on_multi_step_question_reads_more_passages() -> None:
    _, _, rag = await _intent_on_turn(
        "So sánh điều kiện cảnh báo học tập và xét học bổng khuyến khích"
    )
    assert rag.await_args.kwargs["top_k"] == 12


async def test_intent_on_out_of_scope_costs_no_model_call() -> None:
    ans, understand, rag = await _intent_on_turn("Thời tiết Hà Nội hôm nay thế nào?")
    assert ans.source == AnswerSource.OUT_OF_SCOPE
    assert understand.await_count == 0
    assert rag.await_count == 0
