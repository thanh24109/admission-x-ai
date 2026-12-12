"""Academic ReAct Agent for EPU University Admissions & Academic Affairs (PLAN.md §Giai đoạn 2).

Implements a lightweight ReAct reasoning loop with:
- 3 safe tools (search_documents, get_document_section, get_document_metadata)
- Strict safety limits (max 3 steps, max 4 tool calls, max 6,000 tokens, 10s timeout)
- Infinite loop prevention (Duplicate tool call guard)
- Evidence Notebook with sequential numbering [1], [2], ...
- Strict citation verification and anti-hallucination guardrails
- Safe fallback to HANDOVER_ANSWER
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import time
import unicodedata
import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingProvider
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.vlm.pool import AllModelsBusy, ModelPool, NoUsableModel, VlmError
from app.core.config import settings
from app.services.agent_tools import AGENT_TOOLS, execute_tool
from app.services.rag.citations import build_citations
from app.services.rag.prompts import HANDOVER_ANSWER
from app.services.rag.retrieval import Source

logger = logging.getLogger(__name__)

AGENT_SYSTEM_PROMPT = """Bạn là Trợ lý Cố vấn Học vụ Thông minh của Trường Đại học Điện lực (EPU).
Nhiệm vụ của bạn là giải đáp các câu hỏi học vụ chuyên sâu, so sánh quy định hoặc điều kiện phức tạp (học bổng, cảnh báo học vụ, xét tốt nghiệp, đăng ký học phần,...) một cách chính xác tuyệt đối theo văn bản quy chế chính thức.

BỘ CÔNG CỤ ĐƯỢC CẤP:
1. `search_documents(query, top_k, filters)`: Tìm kiếm ngữ nghĩa trong kho quy chế EPU. Trả về các đoạn trích liên quan nhất kèm document_id và section_id.
2. `get_document_section(document_id, section_id)`: Đọc toàn văn một điều khoản hoặc mục quy chế cụ thể. Sử dụng công cụ này khi cần đọc chi tiết toàn bộ điều khoản để đối chiếu điều kiện kép, bảng biểu hoặc quy định chi tiết.
3. `get_document_metadata(document_id)`: Tra cứu metadata tài liệu (số hiệu, ngày ban hành, danh mục, hiệu lực).

QUY TẮC BẮT BUỘC (CRITICAL):
1. VÒNG LẶP SUY LUẬN (ReAct):
   - Bước 1: Phân tích kỹ câu hỏi, xác định các khái niệm/văn bản cần tìm kiếm và gọi `search_documents`.
   - Bước 2: Xem xét kết quả tìm kiếm. Nếu phát hiện điều khoản then chốt hoặc câu hỏi yêu cầu đối chiếu 2 điều khoản khác nhau, hãy gọi `get_document_section` để đọc toàn văn từng điều khoản.
   - Bước 3: Tổng hợp câu trả lời dựa trên các bằng chứng đã thu thập được.
2. NGUYÊN TẮC BẰNG CHỨNG & CHỐNG BỊA ĐẶT (ANTI-HALLUCINATION):
   - Tuyệt đối KHÔNG suy đoán hay tự đưa ra quy định ngoài các văn bản/điều khoản được trả về từ công cụ.
   - Mọi kết quả từ công cụ đều được gán mã bằng chứng `[1]`, `[2]`,... Khi đưa ra câu trả lời, bạn BẮT BUỘC phải trích dẫn số thứ tự bằng chứng dạng `[1]`, `[2]` ngay sau thông tin tương ứng.
   - Nếu qua các lần gọi công cụ mà không tìm thấy căn cứ quy chế trả lời được câu hỏi (kể cả khi chỉ tìm thấy văn bản của năm khác, đối tượng khác hoặc chủ đề gần giống), KHÔNG viết câu trả lời: chỉ trả về đúng một dòng `KHONG_DU_CAN_CU`. Hệ thống sẽ tự hướng dẫn sinh viên liên hệ cán bộ.
3. KHÔNG GỌI TRÙNG LẶP:
   - Tuyệt đối không gọi lại cùng một công cụ với cùng một tham số đã gọi trước đó.
4. NGÔN NGỮ:
   - Trả lời bằng tiếng Việt lịch sự, chuẩn mực, rõ ràng, sư phạm, tôn trọng tính pháp lý của quy chế đào tạo đại học.
"""


# The agent's whole answer when the tools found nothing to answer from (see the prompt).
NO_EVIDENCE_MARK = "KHONG_DU_CAN_CU"
CITE_OR_MARK_PROMPT = (
    "Câu trả lời trên chưa ghi số bằng chứng. Hãy viết lại câu trả lời, ghi [1], [2]… ngay sau "
    "mỗi thông tin lấy từ bằng chứng tương ứng. Nếu các bằng chứng không trả lời được câu hỏi, "
    f"chỉ trả về đúng một dòng {NO_EVIDENCE_MARK}."
)
_CITATION_MARKER = re.compile(r"\[(\d+)\]")
_TITLE_WORDS = 5


def _plain(text: str) -> str:
    """Lower case, no accents, single spaces: for matching a document title inside an answer."""
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return " ".join(re.sub(r"[^\w\s]", " ", text).split())


@dataclass
class EvidenceItem:
    index: int
    title: str
    heading_path: str
    content: str
    pages: list[int]
    document_id: uuid.UUID
    section_id: uuid.UUID | None
    chunk_id: uuid.UUID | None = None
    similarity: float = 1.0

    def to_source(self) -> Source:
        return Source(
            chunk_id=self.chunk_id or uuid.uuid4(),
            document_id=self.document_id,
            title=self.title,
            heading_path=self.heading_path,
            content=self.content,
            pages=self.pages,
            similarity=self.similarity,
            section_id=self.section_id,
        )


class EvidenceNotebook:
    """Stores retrieved passages and sections with sequential IDs [1], [2], ..."""

    def __init__(self) -> None:
        self._items: list[EvidenceItem] = []
        self._by_key: dict[tuple[str, str | None], int] = {}

    def has_items(self) -> bool:
        return len(self._items) > 0

    def all_indices(self) -> list[int]:
        return [item.index for item in self._items]

    def indices_named_in(self, text: str) -> list[int]:
        """Evidence whose document the answer names in words ("theo Quy định xét và công nhận
        tốt nghiệp…") instead of with an [n] marker: the first words of its title, without the
        "[Mẫu]" prefix, appear in the answer."""
        body = _plain(text)
        named = []
        for item in self._items:
            words = _plain(item.title.replace("[Mẫu]", "")).split()[:_TITLE_WORDS]
            if len(words) >= 3 and " ".join(words) in body:
                named.append(item.index)
        return named

    def all_sources(self) -> list[Source]:
        return [item.to_source() for item in self._items]

    def get_by_index(self, index: int) -> EvidenceItem | None:
        if 1 <= index <= len(self._items):
            return self._items[index - 1]
        return None

    def add_search_source(self, s: Source) -> int:
        key = (str(s.document_id), str(s.chunk_id) if s.chunk_id else str(s.section_id))
        if key in self._by_key:
            return self._by_key[key]
        idx = len(self._items) + 1
        item = EvidenceItem(
            index=idx,
            title=s.title,
            heading_path=s.heading_path,
            content=s.content,
            pages=s.pages,
            document_id=s.document_id,
            section_id=s.section_id,
            chunk_id=s.chunk_id,
            similarity=s.similarity,
        )
        self._items.append(item)
        self._by_key[key] = idx
        return idx

    def add_section(
        self,
        document_id: uuid.UUID,
        title: str,
        section_id: uuid.UUID,
        heading: str,
        parents: list[str],
        content: str,
        pages: list[int],
    ) -> int:
        key = (str(document_id), str(section_id))
        if key in self._by_key:
            return self._by_key[key]
        idx = len(self._items) + 1
        heading_path = " > ".join(parents + [heading]) if parents else heading
        item = EvidenceItem(
            index=idx,
            title=title,
            heading_path=heading_path,
            content=content,
            pages=pages,
            document_id=document_id,
            section_id=section_id,
            similarity=1.0,
        )
        self._items.append(item)
        self._by_key[key] = idx
        return idx

    def build_citations(self, indices: list[int]) -> list[dict[str, Any]]:
        sources: list[Source] = []
        for idx in dict.fromkeys(indices):
            item = self.get_by_index(idx)
            if item is not None:
                sources.append(item.to_source())
        if not sources:
            return []
        return build_citations(sources)


@dataclass
class AgentResult:
    answer: str
    handover: bool
    confidence: float
    citations: list[dict[str, Any]] = field(default_factory=list)
    tool_calls: list[dict[str, Any]] = field(default_factory=list)
    steps: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    latency_ms: int = 0
    reason: str = ""


async def run_academic_agent(
    db: AsyncSession,
    provider: EmbeddingProvider,
    llm: OpenAIChat,
    pool: ModelPool,
    question: str,
    *,
    history: list[tuple[str, str]] | None = None,
    max_steps: int | None = None,
    max_tool_calls: int | None = None,
    max_tokens: int | None = None,
    timeout_sec: float | None = None,
) -> AgentResult:
    """Run the academic ReAct agent turn."""
    effective_max_steps = max_steps or settings.agent_max_steps
    effective_max_tool_calls = max_tool_calls or settings.agent_max_tool_calls
    effective_max_tokens = max_tokens or settings.agent_max_tokens
    effective_timeout = timeout_sec or settings.agent_tool_timeout_seconds

    notebook = EvidenceNotebook()
    recorded_tool_calls: list[dict[str, Any]] = []
    called_tool_signatures: set[str] = set()

    start_prompt_tokens = llm.total_prompt_tokens
    start_completion_tokens = llm.total_completion_tokens
    start_total_tokens = llm.total_tokens
    start_time = time.perf_counter()

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": AGENT_SYSTEM_PROMPT},
    ]
    if history:
        for role, text in history[-4:]:
            messages.append({"role": role, "content": text})
    messages.append({"role": "user", "content": question})

    final_answer_text: str | None = None
    steps_taken = 0
    total_tool_calls_count = 0
    reason = "agent_completed"

    for step in range(1, effective_max_steps + 1):
        steps_taken = step
        # Only the agent's own calls count: llm.total_tokens also holds the earlier steps of the
        # turn (intent recognition, rewrite, FAQ check), which once cut the agent off early.
        tokens_used = llm.total_tokens - start_total_tokens
        if tokens_used >= effective_max_tokens:
            logger.warning(
                "Academic agent exceeded token budget: %d >= %d",
                tokens_used,
                effective_max_tokens,
            )
            reason = "token_budget_exceeded"
            break

        try:
            reply = await pool.generate(
                lambda model: llm.generate_with_tools(
                    model,
                    messages=messages,
                    tools=AGENT_TOOLS,
                    tool_choice="auto",
                )
            )
            content, tool_calls = reply.text
        except (AllModelsBusy, NoUsableModel, VlmError) as exc:
            logger.warning("Academic agent LLM call failed: %s", getattr(exc, "code", type(exc).__name__))
            reason = "llm_unavailable"
            break

        # If no tool calls produced, model decided it has the final answer
        if not tool_calls:
            final_answer_text = content or ""
            break

        messages.append({
            "role": "assistant",
            "content": content,
            "tool_calls": tool_calls,
        })

        for call in tool_calls:
            if total_tool_calls_count >= effective_max_tool_calls:
                logger.warning(
                    "Academic agent reached max tool calls: %d",
                    effective_max_tool_calls,
                )
                reason = "max_tool_calls_reached"
                break

            total_tool_calls_count += 1
            call_id = call.get("id") or str(uuid.uuid4())
            fn = call.get("function") or {}
            fn_name = fn.get("name") or ""
            fn_args_raw = fn.get("arguments") or "{}"
            try:
                fn_args = json.loads(fn_args_raw) if isinstance(fn_args_raw, str) else fn_args_raw
            except (json.JSONDecodeError, TypeError, ValueError):
                fn_args = {}

            # Duplicate call blocker
            sig = f"{fn_name}:{json.dumps(fn_args, sort_keys=True)}"
            if sig in called_tool_signatures:
                tool_result = {
                    "error": "Công cụ này đã được gọi với cùng tham số ở bước trước. Vui lòng sử dụng thông tin đã có để kết luận hoặc chọn công cụ/tham số khác."
                }
            else:
                called_tool_signatures.add(sig)
                try:
                    tool_result = await asyncio.wait_for(
                        execute_tool(fn_name, fn_args, db=db, provider=provider),
                        timeout=effective_timeout,
                    )
                except TimeoutError:
                    tool_result = {
                        "error": f"Hết thời gian chờ ({effective_timeout}s) khi thực thi công cụ {fn_name}."
                    }
                except (RuntimeError, ValueError, TypeError, OSError) as exc:
                    tool_result = {"error": f"Lỗi khi thực thi công cụ {fn_name}: {exc}"}

            # Update Evidence Notebook
            if fn_name == "search_documents" and isinstance(tool_result, dict) and "results" in tool_result:
                for r in tool_result["results"]:
                    try:
                        src = Source(
                            chunk_id=uuid.UUID(r["chunk_id"]) if r.get("chunk_id") else uuid.uuid4(),
                            document_id=uuid.UUID(r["document_id"]),
                            title=r.get("title", ""),
                            heading_path=r.get("heading_path", ""),
                            content=r.get("content", ""),
                            pages=r.get("pages") or [],
                            similarity=float(r.get("similarity") or 0.0),
                            section_id=uuid.UUID(r["section_id"]) if r.get("section_id") else None,
                        )
                        ev_id = notebook.add_search_source(src)
                        r["evidence_id"] = ev_id
                    except (ValueError, TypeError, KeyError) as parse_err:
                        logger.debug("Failed to parse search result into Evidence Notebook: %s", parse_err)

            elif fn_name == "get_document_section" and isinstance(tool_result, dict) and "content" in tool_result:
                try:
                    ev_id = notebook.add_section(
                        document_id=uuid.UUID(tool_result["document_id"]),
                        title=tool_result.get("document_title", ""),
                        section_id=uuid.UUID(tool_result["section_id"]),
                        heading=tool_result.get("heading", ""),
                        parents=tool_result.get("parents") or [],
                        content=tool_result.get("content", ""),
                        pages=tool_result.get("pages") or [],
                    )
                    tool_result["evidence_id"] = ev_id
                except (ValueError, TypeError, KeyError) as parse_err:
                    logger.debug("Failed to parse section result into Evidence Notebook: %s", parse_err)

            recorded_tool_calls.append({
                "id": call_id,
                "name": fn_name,
                "arguments": fn_args,
                "result_summary": str(tool_result)[:300],
            })

            messages.append({
                "role": "tool",
                "tool_call_id": call_id,
                "content": json.dumps(tool_result, ensure_ascii=False),
            })

        if total_tool_calls_count >= effective_max_tool_calls:
            break

    # If no final text generated yet (e.g. max steps reached after tool calls), ask for synthesis
    if final_answer_text is None and notebook.has_items():
        messages.append({
            "role": "user",
            "content": (
                "Dựa trên các bằng chứng quy chế đã thu thập ở các bước trên, hãy đưa ra câu trả lời "
                "hoàn chỉnh và rõ ràng cho câu hỏi ban đầu, trích dẫn số thứ tự bằng chứng dạng [1], [2] tương ứng."
            ),
        })
        try:
            reply = await pool.generate(
                lambda model: llm.generate_with_tools(
                    model,
                    messages=messages,
                    tools=None,
                )
            )
            content, _ = reply.text
            final_answer_text = content or ""
        except (AllModelsBusy, NoUsableModel, VlmError, RuntimeError, ValueError) as exc:
            logger.warning("Academic agent synthesis call failed: %s", exc)

    # An answer with no [n] marker and no "nothing found" mark does not say what it rests on:
    # ask once for the markers (or the mark) rather than guess its sources.
    if (
        final_answer_text
        and notebook.has_items()
        and NO_EVIDENCE_MARK not in final_answer_text
        and not _CITATION_MARKER.search(final_answer_text)
    ):
        messages.append({"role": "assistant", "content": final_answer_text})
        messages.append({"role": "user", "content": CITE_OR_MARK_PROMPT})
        try:
            reply = await pool.generate(
                lambda model: llm.generate_with_tools(model, messages=messages, tools=None)
            )
            content, _ = reply.text
            if content:
                final_answer_text = content
        except (AllModelsBusy, NoUsableModel, VlmError, RuntimeError, ValueError) as exc:
            logger.warning("Academic agent citation retry failed: %s", exc)

    # Citation extraction & verification
    handover = False
    confidence = 0.8
    citations: list[dict[str, Any]] = []

    if final_answer_text and NO_EVIDENCE_MARK in final_answer_text:
        final_answer_text = HANDOVER_ANSWER
        handover = True
        confidence = 0.2
        if reason == "agent_completed":
            reason = "no_evidence_found"
    elif not final_answer_text or not notebook.has_items():
        final_answer_text = HANDOVER_ANSWER
        handover = True
        confidence = 0.2
        citations = []
        if reason == "agent_completed":
            reason = "no_evidence_found"
    else:
        cited_indices = [int(x) for x in re.findall(r"\[(\d+)\]", final_answer_text)]
        valid_citations = notebook.build_citations(cited_indices)

        if valid_citations:
            citations = valid_citations
            handover = False
            confidence = min(0.95, 0.75 + len(valid_citations) * 0.05)
        elif named := notebook.indices_named_in(final_answer_text):
            # No [n] markers, but the answer names its documents: cite those, and only those.
            citations = notebook.build_citations(named)
            handover = False
            confidence = 0.7
        else:
            # Neither markers nor named documents: nothing shows what the answer rests on, so it
            # is not presented as grounded (it used to borrow the first sources it had read).
            final_answer_text = HANDOVER_ANSWER
            handover = True
            confidence = 0.2
            if reason == "agent_completed":
                reason = "uncited_answer"

    latency_ms = int((time.perf_counter() - start_time) * 1000)
    prompt_tokens = llm.total_prompt_tokens - start_prompt_tokens
    completion_tokens = llm.total_completion_tokens - start_completion_tokens
    total_tokens = llm.total_tokens - start_total_tokens

    return AgentResult(
        answer=final_answer_text,
        handover=handover,
        confidence=confidence,
        citations=citations,
        tool_calls=recorded_tool_calls,
        steps=steps_taken,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total_tokens,
        latency_ms=latency_ms,
        reason=reason,
    )
