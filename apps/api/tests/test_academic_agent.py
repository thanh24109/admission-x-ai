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


async def test_academic_agent_token_budget_exceeded() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    pool = MagicMock(spec=ModelPool)
    llm = AsyncMock()
    # Simulate that token budget exceeds 6000
    llm.total_tokens = 7000
    llm.total_prompt_tokens = 5000
    llm.total_completion_tokens = 2000

    result = await run_academic_agent(
        db,
        provider,
        llm,
        pool,
        "Câu hỏi bất kỳ",
        max_tokens=6000,
    )
    assert result.reason == "token_budget_exceeded"
    assert result.handover is True
    assert result.answer == HANDOVER_ANSWER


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
