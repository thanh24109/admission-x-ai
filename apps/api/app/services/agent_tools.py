"""Agent Tools for Academic Affairs RAG (PLAN.md §Giai đoạn 2).

Provides 3 safe, validated tools for function calling:
- search_documents: Semantic retrieval in pgvector with optional filters.
- get_document_section: Reads full text of a specific curated section (decision == 'keep').
- get_document_metadata: Reads metadata (title, category, version, status, etc.).
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingProvider
from app.db.models.documents import DocumentCategory, DocumentStatus, KnowledgeDocument
from app.db.models.ingestion import DocumentVersion, ReviewStatus
from app.db.models.knowledge_index import DocumentSection, SectionDecision
from app.services.rag.retrieval import retrieve

logger = logging.getLogger(__name__)

AGENT_TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "search_documents",
            "description": "Tìm kiếm ngữ nghĩa các văn bản, quy chế đào tạo, sổ tay sinh viên EPU theo câu hỏi hoặc từ khóa. Trả về danh sách các đoạn trích liên quan nhất kèm document_id và section_id.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Nội dung tìm kiếm hoặc từ khóa cần tra cứu trong quy chế",
                    },
                    "top_k": {
                        "type": "integer",
                        "description": "Số lượng đoạn trích cần lấy (1 đến 5, mặc định 3)",
                        "default": 3,
                    },
                    "filters": {
                        "type": "object",
                        "description": "Bộ lọc nâng cao theo tài liệu hoặc danh mục nếu cần",
                        "properties": {
                            "document_id": {
                                "type": "string",
                                "description": "UUID của tài liệu cần thu hẹp phạm vi tìm kiếm",
                            },
                            "category_id": {
                                "type": "string",
                                "description": "UUID của danh mục tài liệu cần thu hẹp phạm vi",
                            },
                        },
                    },
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_document_section",
            "description": "Đọc toàn văn một điều, khoản hoặc mục quy chế cụ thể theo document_id và section_id để đối chiếu chi tiết các điều kiện.",
            "parameters": {
                "type": "object",
                "properties": {
                    "document_id": {
                        "type": "string",
                        "description": "UUID của văn bản quy chế",
                    },
                    "section_id": {
                        "type": "string",
                        "description": "UUID của điều khoản cần đọc toàn văn",
                    },
                },
                "required": ["document_id", "section_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_document_metadata",
            "description": "Tra cứu thông tin metadata của tài liệu quy chế (tên đầy đủ, danh mục, số hiệu văn bản, ngày ban hành, tình trạng hiệu lực, số trang).",
            "parameters": {
                "type": "object",
                "properties": {
                    "document_id": {
                        "type": "string",
                        "description": "UUID của tài liệu quy chế cần tra cứu thông tin",
                    },
                },
                "required": ["document_id"],
            },
        },
    },
]


async def execute_search_documents(
    db: AsyncSession,
    provider: EmbeddingProvider,
    query: str,
    *,
    top_k: int = 3,
    filters: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Execute semantic search over active, curated document chunks."""
    clean_query = query.strip() if query else ""
    if not clean_query:
        return {"error": "Tham số 'query' không được để trống."}

    clamped_k = max(1, min(5, top_k))
    clean_filters: dict[str, Any] | None = None
    if filters and isinstance(filters, dict):
        clean_filters = {}
        if "document_id" in filters:
            try:
                clean_filters["document_id"] = uuid.UUID(str(filters["document_id"]))
            except (ValueError, TypeError):
                pass
        if "category_id" in filters:
            try:
                clean_filters["category_id"] = uuid.UUID(str(filters["category_id"]))
            except (ValueError, TypeError):
                pass

    try:
        sources = await retrieve(
            db,
            provider,
            query,
            top_k=clamped_k,
            min_similarity=0.3,
            filters=clean_filters,
        )
    except (RuntimeError, ValueError, TypeError, OSError) as exc:
        logger.warning("Tool search_documents error: %s", exc)
        return {"error": f"Lỗi khi tìm kiếm văn bản: {exc}"}

    if not sources:
        return {
            "count": 0,
            "results": [],
            "message": "Không tìm thấy đoạn quy chế nào phù hợp với từ khóa.",
        }

    return {
        "count": len(sources),
        "results": [
            {
                "chunk_id": str(s.chunk_id),
                "document_id": str(s.document_id),
                "section_id": str(s.section_id) if s.section_id else None,
                "title": s.title,
                "heading_path": s.heading_path,
                "content": s.content,
                "pages": s.pages,
                "similarity": round(s.similarity, 3),
            }
            for s in sources
        ],
    }


async def execute_get_document_section(
    db: AsyncSession, document_id: str, section_id: str
) -> dict[str, Any]:
    """Read the full text of an approved, kept section."""
    try:
        doc_uuid = uuid.UUID(document_id)
        sec_uuid = uuid.UUID(section_id)
    except (ValueError, TypeError):
        return {"error": "document_id hoặc section_id không hợp lệ (cần định dạng UUID)."}

    stmt = (
        select(DocumentSection, KnowledgeDocument.title)
        .join(KnowledgeDocument, KnowledgeDocument.current_version_id == DocumentSection.version_id)
        .join(DocumentVersion, DocumentVersion.id == DocumentSection.version_id)
        .where(
            KnowledgeDocument.id == doc_uuid,
            DocumentSection.id == sec_uuid,
            KnowledgeDocument.status != DocumentStatus.ARCHIVED.value,
            DocumentVersion.review_status == ReviewStatus.CURATION_APPROVED.value,
            DocumentSection.decision == SectionDecision.KEEP.value,
        )
    )
    result = await db.execute(stmt)
    row = result.first()
    if row is None:
        return {
            "error": "Không tìm thấy điều khoản yêu cầu hoặc điều khoản đã bị loại trừ/chưa được phê duyệt."
        }
    section, title = row
    return {
        "document_id": str(doc_uuid),
        "document_title": title,
        "section_id": str(sec_uuid),
        "section_no": section.section_no,
        "heading": section.heading,
        "parents": section.parents or [],
        "pages": section.source_pages or [],
        "content": section.content,
    }


async def execute_get_document_metadata(
    db: AsyncSession, document_id: str
) -> dict[str, Any]:
    """Retrieve metadata about an active document."""
    try:
        doc_uuid = uuid.UUID(document_id)
    except (ValueError, TypeError):
        return {"error": "document_id không hợp lệ (cần định dạng UUID)."}

    stmt = (
        select(KnowledgeDocument, DocumentCategory.name, DocumentVersion.version_no)
        .join(DocumentCategory, DocumentCategory.id == KnowledgeDocument.category_id)
        .outerjoin(DocumentVersion, DocumentVersion.id == KnowledgeDocument.current_version_id)
        .where(
            KnowledgeDocument.id == doc_uuid,
            KnowledgeDocument.status != DocumentStatus.ARCHIVED.value,
        )
    )
    result = await db.execute(stmt)
    row = result.first()
    if row is None:
        return {"error": "Không tìm thấy tài liệu hoặc tài liệu đã bị lưu trữ."}
    doc, cat_name, version_no = row
    return {
        "document_id": str(doc.id),
        "title": doc.title,
        "category": cat_name,
        "status": doc.status,
        "file_type": doc.file_type,
        "page_count": doc.page_count,
        "version_no": version_no,
        "description": doc.description,
        "keywords": doc.keywords or [],
        "created_at": doc.created_at.isoformat() if doc.created_at else None,
    }


async def execute_tool(
    name: str,
    args: dict[str, Any],
    *,
    db: AsyncSession,
    provider: EmbeddingProvider,
) -> dict[str, Any]:
    """Dispatch tool execution by name with validation and error handling."""
    if name == "search_documents":
        query = str(args.get("query") or "").strip()
        if not query:
            return {"error": "Tham số 'query' không được để trống."}
        top_k = int(args.get("top_k") or 3)
        filters = args.get("filters") if isinstance(args.get("filters"), dict) else None
        return await execute_search_documents(db, provider, query, top_k=top_k, filters=filters)
    elif name == "get_document_section":
        document_id = str(args.get("document_id") or "").strip()
        section_id = str(args.get("section_id") or "").strip()
        if not document_id or not section_id:
            return {"error": "Cần cung cấp đầy đủ 'document_id' và 'section_id'."}
        return await execute_get_document_section(db, document_id, section_id)
    elif name == "get_document_metadata":
        document_id = str(args.get("document_id") or "").strip()
        if not document_id:
            return {"error": "Cần cung cấp 'document_id'."}
        return await execute_get_document_metadata(db, document_id)
    else:
        return {"error": f"Công cụ '{name}' không tồn tại trong hệ thống."}
