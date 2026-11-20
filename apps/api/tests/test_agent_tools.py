"""Unit tests for Academic Agent Tools (PLAN.md §Giai đoạn 2)."""

from __future__ import annotations

import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.agent_tools import (
    AGENT_TOOLS,
    execute_get_document_metadata,
    execute_get_document_section,
    execute_search_documents,
    execute_tool,
)
from app.services.rag.retrieval import Source

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def test_agent_tools_schema_definitions() -> None:
    tool_names = [t["function"]["name"] for t in AGENT_TOOLS]
    assert "search_documents" in tool_names
    assert "get_document_section" in tool_names
    assert "get_document_metadata" in tool_names


async def test_search_documents_requires_query() -> None:
    db = AsyncMock()
    provider = AsyncMock()
    res = await execute_search_documents(db, provider, "")
    assert "error" in res
    assert "query" in res["error"]


async def test_search_documents_top_k_clamped() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    with patch("app.services.agent_tools.retrieve", new_callable=AsyncMock) as mock_retrieve:
        mock_retrieve.return_value = []
        await execute_search_documents(db, provider, "học bổng", top_k=20)
        # Check top_k was clamped to 5
        assert mock_retrieve.call_args.kwargs["top_k"] == 5

        await execute_search_documents(db, provider, "học bổng", top_k=-2)
        # Check top_k was clamped to 1
        assert mock_retrieve.call_args.kwargs["top_k"] == 1


async def test_search_documents_returns_formatted_sources() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    doc_id = uuid.uuid4()
    sec_id = uuid.uuid4()
    chunk_id = uuid.uuid4()
    mock_source = Source(
        chunk_id=chunk_id,
        document_id=doc_id,
        title="Quy chế đào tạo",
        heading_path="Điều 15. Cảnh báo học tập",
        content="Sinh viên bị cảnh báo học tập nếu...",
        pages=[12, 13],
        similarity=0.88,
        section_id=sec_id,
    )

    with patch("app.services.agent_tools.retrieve", new_callable=AsyncMock) as mock_retrieve:
        mock_retrieve.return_value = [mock_source]
        res = await execute_search_documents(db, provider, "cảnh báo học tập")
        assert res["count"] == 1
        item = res["results"][0]
        assert item["document_id"] == str(doc_id)
        assert item["section_id"] == str(sec_id)
        assert item["title"] == "Quy chế đào tạo"
        assert item["similarity"] == 0.88


async def test_get_document_section_invalid_uuid() -> None:
    db = AsyncMock()
    res = await execute_get_document_section(db, "invalid-uuid", "not-a-uuid")
    assert "error" in res
    assert "UUID" in res["error"]


async def test_get_document_section_found() -> None:
    db = AsyncMock()
    doc_id = uuid.uuid4()
    sec_id = uuid.uuid4()

    mock_section = MagicMock()
    mock_section.section_no = 15
    mock_section.heading = "Điều 15. Cảnh báo học tập"
    mock_section.parents = ["Chương 3"]
    mock_section.source_pages = [12]
    mock_section.content = "Toàn văn Điều 15 về cảnh báo học tập..."

    mock_execute = MagicMock()
    mock_execute.first.return_value = (mock_section, "Quy chế đào tạo ĐH")
    db.execute.return_value = mock_execute

    res = await execute_get_document_section(db, str(doc_id), str(sec_id))
    assert "error" not in res
    assert res["document_id"] == str(doc_id)
    assert res["section_id"] == str(sec_id)
    assert res["document_title"] == "Quy chế đào tạo ĐH"
    assert res["section_no"] == 15
    assert res["heading"] == "Điều 15. Cảnh báo học tập"
    assert res["content"] == "Toàn văn Điều 15 về cảnh báo học tập..."


async def test_get_document_section_not_found_or_excluded() -> None:
    db = AsyncMock()
    mock_execute = MagicMock()
    mock_execute.first.return_value = None
    db.execute.return_value = mock_execute

    res = await execute_get_document_section(db, str(uuid.uuid4()), str(uuid.uuid4()))
    assert "error" in res
    assert "Không tìm thấy" in res["error"]


async def test_get_document_metadata_success() -> None:
    db = AsyncMock()
    doc_id = uuid.uuid4()

    mock_doc = MagicMock()
    mock_doc.id = doc_id
    mock_doc.title = "Quy chế đào tạo đại học chính quy 2024"
    mock_doc.status = "published"
    mock_doc.file_type = "pdf"
    mock_doc.page_count = 45
    mock_doc.description = "Quy chế đào tạo tín chỉ EPU"
    mock_doc.keywords = ["đào tạo", "tín chỉ"]
    mock_doc.created_at = None

    mock_execute = MagicMock()
    mock_execute.first.return_value = (mock_doc, "Quy chế chung", 1)
    db.execute.return_value = mock_execute

    res = await execute_get_document_metadata(db, str(doc_id))
    assert res["document_id"] == str(doc_id)
    assert res["title"] == "Quy chế đào tạo đại học chính quy 2024"
    assert res["category"] == "Quy chế chung"
    assert res["version_no"] == 1


async def test_execute_tool_dispatcher() -> None:
    db = AsyncMock()
    provider = AsyncMock()

    # Unknown tool
    res = await execute_tool("unknown_tool", {}, db=db, provider=provider)
    assert "error" in res
    assert "không tồn tại" in res["error"]

    # Valid tool dispatch
    with patch("app.services.agent_tools.execute_search_documents", new_callable=AsyncMock) as mock_search:
        mock_search.return_value = {"count": 0, "results": []}
        await execute_tool("search_documents", {"query": "điểm rèn luyện"}, db=db, provider=provider)
        assert mock_search.call_count == 1
