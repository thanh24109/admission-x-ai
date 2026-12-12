"""Unit tests for Academic ReAct Agent (PLAN.md §Giai đoạn 2)."""

from __future__ import annotations

import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.ai.agents.academic.agent import (
    EvidenceNotebook,
    run_academic_agent,
)
from app.ai.vlm.pool import ModelPool, PoolReply
from app.services.rag.prompts import HANDOVER_ANSWER
from app.services.rag.retrieval import Source

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def test_evidence_notebook_add_and_deduplicate() -> None:
    notebook = EvidenceNotebook()
    doc_id = uuid.uuid4()
    chunk_id = uuid.uuid4()
    sec_id = uuid.uuid4()

    s1 = Source(
        chunk_id=chunk_id,
        document_id=doc_id,
        title="Quy chế đào tạo",
        heading_path="Điều 15. Cảnh báo học tập",
        content="Nội dung điều 15",
        pages=[12],
        similarity=0.9,
        section_id=sec_id,
    )

    idx1 = notebook.add_search_source(s1)
    assert idx1 == 1

    # Adding exact same source again returns same index
    idx2 = notebook.add_search_source(s1)
    assert idx2 == 1

    # Add section from HITL 2
    sec_id2 = uuid.uuid4()
    idx3 = notebook.add_section(
        document_id=doc_id,
        title="Quy chế đào tạo",
        section_id=sec_id2,
        heading="Điều 16. Buộc thôi học",
        parents=["Chương 3"],
        content="Nội dung điều 16",
        pages=[14],
    )
    assert idx3 == 2

    # Check build_citations
    citations = notebook.build_citations([1, 2])
    assert len(citations) == 2
    assert citations[0]["title"] == "Quy chế đào tạo"
    assert citations[0]["relevance"] == 90
    assert "Trang 12" in (citations[0]["page"] or "")


async def test_academic_agent_full_loop() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    doc_id = uuid.uuid4()
    sec_id = uuid.uuid4()

    # Step 1: Model calls search_documents
    step1_reply = PoolReply(
        (
            None,
            [
                {
                    "id": "call_search_1",
                    "type": "function",
                    "function": {
                        "name": "search_documents",
                        "arguments": '{"query": "điều kiện xét học bổng khuyến khích"}',
                    },
                }
            ],
        ),
        "gpt-4o-mini",
    )

    # Step 2: Model calls get_document_section to read full section
    step2_reply = PoolReply(
        (
            None,
            [
                {
                    "id": "call_sec_1",
                    "type": "function",
                    "function": {
                        "name": "get_document_section",
                        "arguments": f'{{"document_id": "{doc_id}", "section_id": "{sec_id}"}}',
                    },
                }
            ],
        ),
        "gpt-4o-mini",
    )

    # Step 3: Model returns final answer citing [1] and [2]
    step3_reply = PoolReply(
        (
            "Căn cứ theo Điều 8 Quy chế đào tạo [1] và Quy định học bổng EPU [2], sinh viên cần có ĐRL từ 70 và GPA từ 2.5 trở lên.",
            [],
        ),
        "gpt-4o-mini",
    )

    pool = MagicMock(spec=ModelPool)
    pool.generate = AsyncMock(side_effect=[step1_reply, step2_reply, step3_reply])

    llm = AsyncMock()
    llm.total_prompt_tokens = 500
    llm.total_completion_tokens = 150
    llm.total_tokens = 650

    with (
        patch("app.ai.agents.academic.agent.execute_tool", new_callable=AsyncMock) as mock_exec_tool,
    ):
        mock_exec_tool.side_effect = [
            # result of search_documents
            {
                "count": 1,
                "results": [
                    {
                        "chunk_id": str(uuid.uuid4()),
                        "document_id": str(doc_id),
                        "section_id": str(sec_id),
                        "title": "Quy chế đào tạo",
                        "heading_path": "Điều 8. Tiêu chuẩn học bổng",
                        "content": "Sinh viên đạt GPA...",
                        "pages": [5],
                        "similarity": 0.85,
                    }
                ],
            },
            # result of get_document_section
            {
                "document_id": str(doc_id),
                "document_title": "Quy định học bổng EPU",
                "section_id": str(sec_id),
                "section_no": 8,
                "heading": "Điều 8. Chi tiết mức học bổng",
                "parents": ["Chương 2"],
                "pages": [6],
                "content": "Học bổng loại Khá: GPA >= 2.5 và ĐRL >= 70...",
            },
        ]

        result = await run_academic_agent(
            db,
            provider,
            llm,
            pool,
            "Điều kiện để được xét học bổng khuyến khích là gì?",
        )

        assert result.handover is False
        assert "Điều 8 Quy chế đào tạo [1]" in result.answer
        assert len(result.citations) >= 1
        assert len(result.tool_calls) == 2
        assert result.tool_calls[0]["name"] == "search_documents"
        assert result.tool_calls[1]["name"] == "get_document_section"


async def test_academic_agent_duplicate_call_guard() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    # Step 1: Model calls search_documents
    step1_reply = PoolReply(
        (
            None,
            [
                {
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "search_documents",
                        "arguments": '{"query": "cảnh báo học tập"}',
                    },
                }
            ],
        ),
        "gpt-4o-mini",
    )

    # Step 2: Model erroneously calls EXACT SAME search_documents with identical arguments
    step2_reply = PoolReply(
        (
            None,
            [
                {
                    "id": "call_2",
                    "type": "function",
                    "function": {
                        "name": "search_documents",
                        "arguments": '{"query": "cảnh báo học tập"}',
                    },
                }
            ],
        ),
        "gpt-4o-mini",
    )

    # Step 3: Model realizes it and outputs final answer citing [1]
    step3_reply = PoolReply(
        (
            "Sinh viên bị cảnh báo học tập theo Điều 15 [1].",
            [],
        ),
        "gpt-4o-mini",
    )

    pool = MagicMock(spec=ModelPool)
    pool.generate = AsyncMock(side_effect=[step1_reply, step2_reply, step3_reply])

    llm = AsyncMock()
    llm.total_prompt_tokens = 300
    llm.total_completion_tokens = 80
    llm.total_tokens = 380

    with patch("app.ai.agents.academic.agent.execute_tool", new_callable=AsyncMock) as mock_exec_tool:
        mock_exec_tool.return_value = {
            "count": 1,
            "results": [
                {
                    "chunk_id": str(uuid.uuid4()),
                    "document_id": str(uuid.uuid4()),
                    "section_id": str(uuid.uuid4()),
                    "title": "Quy chế đào tạo",
                    "heading_path": "Điều 15. Cảnh báo học tập",
                    "content": "Cảnh báo nếu GPA dưới 1.0",
                    "pages": [10],
                    "similarity": 0.9,
                }
            ],
        }

        result = await run_academic_agent(
            db,
            provider,
            llm,
            pool,
            "Khi nào bị cảnh báo học tập?",
        )

        # execute_tool should only have been called ONCE because step 2 was blocked by duplicate guard!
        assert mock_exec_tool.call_count == 1
        assert len(result.tool_calls) == 2
        assert "công cụ này đã được gọi với cùng tham số" in result.tool_calls[1]["result_summary"].lower()


def _search_call(call_id: str) -> PoolReply:
    return PoolReply(
        (
            None,
            [
                {
                    "id": call_id,
                    "type": "function",
                    "function": {
                        "name": "search_documents",
                        "arguments": f'{{"query": "{call_id}"}}',
                    },
                }
            ],
        ),
        "gpt-4o-mini",
    )


async def test_academic_agent_token_budget_exceeded() -> None:
    """The agent stops once its OWN calls have spent the budget."""
    llm = AsyncMock()
    llm.total_tokens = 0
    llm.total_prompt_tokens = 0
    llm.total_completion_tokens = 0

    def spend(*_args, **_kwargs) -> PoolReply:
        llm.total_tokens += 7000
        return _search_call(f"call_{llm.total_tokens}")

    pool = MagicMock(spec=ModelPool)
    pool.generate = AsyncMock(side_effect=spend)

    with patch(
        "app.ai.agents.academic.agent.execute_tool",
        new_callable=AsyncMock,
        return_value={"count": 0, "results": []},
    ):
        result = await run_academic_agent(
            AsyncMock(), AsyncMock(), llm, pool, "Câu hỏi bất kỳ", max_tokens=6000
        )
    assert result.reason == "token_budget_exceeded"
    assert pool.generate.await_count == 1
    assert result.handover is True
    assert result.answer == HANDOVER_ANSWER


async def test_academic_agent_budget_ignores_tokens_spent_before_it() -> None:
    """Tokens of earlier steps of the turn (intent, rewrite, FAQ check) are not the agent's:
    a turn that arrives with 7000 tokens spent still gets the agent's full budget."""
    llm = AsyncMock()
    llm.total_tokens = 7000
    llm.total_prompt_tokens = 5000
    llm.total_completion_tokens = 2000

    pool = MagicMock(spec=ModelPool)
    pool.generate = AsyncMock(
        side_effect=[_search_call("call_1"), PoolReply(("Không tìm thấy.", []), "gpt-4o-mini")]
    )

    with patch(
        "app.ai.agents.academic.agent.execute_tool",
        new_callable=AsyncMock,
        return_value={"count": 0, "results": []},
    ):
        result = await run_academic_agent(
            AsyncMock(), AsyncMock(), llm, pool, "Câu hỏi bất kỳ", max_tokens=6000
        )
    assert result.reason != "token_budget_exceeded"
    assert pool.generate.await_count == 2


async def test_academic_agent_no_evidence_fallback_to_handover() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    # Model tries searching but gets empty results
    step1_reply = PoolReply(
        (
            None,
            [
                {
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "search_documents",
                        "arguments": '{"query": "chính sách không tồn tại"}',
                    },
                }
            ],
        ),
        "gpt-4o-mini",
    )
    step2_reply = PoolReply(
        (
            "Tôi không tìm thấy thông tin trong các quy chế hiện hành.",
            [],
        ),
        "gpt-4o-mini",
    )

    pool = MagicMock(spec=ModelPool)
    pool.generate = AsyncMock(side_effect=[step1_reply, step2_reply])

    llm = AsyncMock()
    llm.total_prompt_tokens = 200
    llm.total_completion_tokens = 50
    llm.total_tokens = 250

    with patch("app.ai.agents.academic.agent.execute_tool", new_callable=AsyncMock) as mock_exec:
        mock_exec.return_value = {"count": 0, "results": [], "message": "Không tìm thấy"}

        result = await run_academic_agent(
            db,
            provider,
            llm,
            pool,
            "Chính sách bảo hiểm xe máy tại trường?",
        )
        assert result.handover is True
        assert result.answer == HANDOVER_ANSWER
        assert result.citations == []


def _hits(*titles: str) -> dict:
    return {
        "count": len(titles),
        "results": [
            {
                "chunk_id": str(uuid.uuid4()),
                "document_id": str(uuid.uuid4()),
                "section_id": str(uuid.uuid4()),
                "title": title,
                "heading_path": "Điều 3",
                "content": "…",
                "pages": [1],
                "similarity": 0.6,
            }
            for title in titles
        ],
    }


async def _agent_with_final(final_text: str, *titles: str, retry: str | None = None):
    """One search that finds `titles`, then `final_text` as the model's answer; `retry` is its
    answer when asked once more for [n] markers (default: the same text again)."""
    pool = MagicMock(spec=ModelPool)
    pool.generate = AsyncMock(
        side_effect=[
            _search_call("call_1"),
            PoolReply((final_text, []), "gpt-4o-mini"),
            PoolReply((retry if retry is not None else final_text, []), "gpt-4o-mini"),
        ]
    )
    llm = AsyncMock()
    llm.total_tokens = llm.total_prompt_tokens = llm.total_completion_tokens = 0
    with patch(
        "app.ai.agents.academic.agent.execute_tool",
        new_callable=AsyncMock,
        return_value=_hits(*titles),
    ):
        return await run_academic_agent(AsyncMock(), AsyncMock(), llm, pool, "Câu hỏi")


async def test_agent_no_evidence_mark_is_a_handover() -> None:
    result = await _agent_with_final(
        "KHONG_DU_CAN_CU", "[Mẫu] Quy định thu học phí và miễn, giảm học phí"
    )
    assert result.handover is True
    assert result.citations == []
    assert result.answer == HANDOVER_ANSWER
    assert result.reason == "no_evidence_found"


async def test_agent_answer_naming_its_document_cites_only_that_document() -> None:
    result = await _agent_with_final(
        "Theo Điều 3 Quy định xét và công nhận tốt nghiệp, sinh viên cần tích lũy đủ tín chỉ.",
        "[Mẫu] Quy định thu học phí và miễn, giảm học phí",
        "[Mẫu] Quy định xét và công nhận tốt nghiệp",
    )
    assert result.handover is False
    assert [c["title"] for c in result.citations] == ["[Mẫu] Quy định xét và công nhận tốt nghiệp"]


async def test_agent_uncited_answer_does_not_borrow_sources() -> None:
    """The model says it found nothing, in prose, with neither [n] nor a document name: no
    unrelated sources may be attached to it as if it were grounded."""
    result = await _agent_with_final(
        "Hiện tại, tôi không tìm thấy thông tin về ký túc xá và giá phòng.",
        "[Mẫu] Quy định thu học phí và miễn, giảm học phí",
        "[Mẫu] Bản tin: Phát động cuộc thi Sáng tạo năng lượng",
    )
    assert result.handover is True
    assert result.citations == []
    assert result.answer == HANDOVER_ANSWER
    assert result.reason == "uncited_answer"


async def test_agent_unmarked_answer_is_asked_once_for_markers() -> None:
    result = await _agent_with_final(
        "Theo quy chế đào tạo, sinh viên bị cảnh báo được đăng ký tối đa 14 tín chỉ.",
        "[Mẫu] Quy chế đào tạo trình độ đại học",
        retry="Sinh viên bị cảnh báo học vụ được đăng ký tối đa 14 tín chỉ [1].",
    )
    assert result.handover is False
    assert result.answer.endswith("[1].")
    assert [c["title"] for c in result.citations] == ["[Mẫu] Quy chế đào tạo trình độ đại học"]


async def test_agent_unmarked_answer_retry_may_say_nothing_found() -> None:
    result = await _agent_with_final(
        "Hiện tại chưa có thông tin về ký túc xá.",
        "[Mẫu] Quy định thu học phí và miễn, giảm học phí",
        retry="KHONG_DU_CAN_CU",
    )
    assert result.handover is True
    assert result.citations == []
