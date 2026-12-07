"""The question pipeline: one chat turn, from the user's message to the answer.

    message
      1. exact FAQ match (question_key: no accents, case, punctuation; no API call)  ─► FAQ answer
      2. follow-up rewritten as a standalone question (query.py), exact FAQ match again ─► FAQ
      3. question embedded; closest published FAQs, the model keeps the one that
         really answers it (faq_service.semantic_candidates + faq_match.py)          ─► FAQ
      4-5. retrieval + grounded answer (retrieval.py, generation.py)                 ─► RAG answer
                                                                                    or handover

A FAQ answer is returned verbatim; no model writes it. `answer_turn` is the pipeline with its
models passed in (tests give fakes). `run_turn` builds the configured models (OpenAI embedding
and chat models) and falls back without them: exact FAQ only, then the deterministic scaffold,
which always hands over.

Saving the turn (conversation, messages) is the job of `chat_service`; this module only answers.
"""

from __future__ import annotations

import logging
import re
import uuid
from dataclasses import dataclass, field
from typing import Any, Final

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agents.academic.agent import run_academic_agent
from app.ai.embeddings import EmbeddingError, EmbeddingProvider, embedding_provider_from_settings
from app.ai.graph.builder import run_admission_graph
from app.ai.guardrails.injection import check_prompt_injection
from app.ai.guardrails.pii import mask_pii
from app.ai.intents import (
    Action,
    IntentFrame,
    UserProfile,
    asked_for_slots,
    decide,
    get_registry,
    understand,
)
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.routing import RouteDecision, RouteLabel, is_explicit_out_of_scope, route_academic_query
from app.ai.vlm.pool import ModelPool, VlmError
from app.core.config import settings
from app.db.models import AnswerSource
from app.services import faq_service
from app.services.rag.faq_match import choose_faq
from app.services.rag.generation import answer_question
from app.services.rag.query import condense_question

logger = logging.getLogger(__name__)

FAQ_CITATION_TITLE = "Câu hỏi thường gặp"

# How a RAG outcome is recorded on the saved message.
RAG_REASON_SOURCE = {
    "answered": AnswerSource.RAG,
    "no_sources": AnswerSource.HANDOVER,
    "not_answerable": AnswerSource.HANDOVER,
}


@dataclass
class TurnAnswer:
    answer: str
    source: AnswerSource
    handover: bool
    confidence: float
    citations: list[dict[str, Any]] = field(default_factory=list)
    faq_id: uuid.UUID | None = None
    route_decision: str = "simple_retrieval"
    route_confidence: float = 1.0
    route_reason: str = ""
    latency_ms: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    tool_calls: list[dict[str, Any]] = field(default_factory=list)
    # The steps this turn really took, in order: {"step", "status", "detail"?} (see `Flow`).
    flow: list[dict[str, Any]] = field(default_factory=list)
    # What the understanding step made of the question (INTENT_MODE=shadow), with the action
    # the dispatcher would take; None when intent recognition is off or never ran.
    intent_frame: dict[str, Any] | None = None


class Flow:
    """Records each pipeline step as it runs, for the admin's flow graph.

    Steps: guardrail, faq_exact, greeting, understand, condense, faq_exact_rewritten, router,
    scope_guard, out_of_scope, clarify, fail_open, agent, embed, faq_semantic, retrieve.
    Statuses: pass, hit (the step answered), miss, skip, fail, blocked, handover, override.
    Details are short and hold no prompt or key.
    """

    def __init__(self) -> None:
        self.steps: list[dict[str, Any]] = []
        self.frame: dict[str, Any] | None = None

    def add(self, step: str, status: str, detail: str | None = None) -> None:
        item: dict[str, Any] = {"step": step, "status": status}
        if detail:
            item["detail"] = detail[:300]
        self.steps.append(item)


def faq_answer(match: faq_service.FaqMatch) -> TurnAnswer:
    return TurnAnswer(
        match.faq.answer,
        AnswerSource.FAQ,
        False,
        match.similarity,
        citations=[
            {
                "title": FAQ_CITATION_TITLE,
                "source": match.faq.question,
                "excerpt": match.faq.answer,
                "relevance": round(match.similarity * 100),
                "url": match.faq.source_url,
            }
        ],
        faq_id=match.faq.id,
        route_decision="faq",
        route_confidence=1.0,
        route_reason="Khớp câu hỏi thường gặp",
    )


EBOT_GREETING_ANSWER: Final[str] = (
    "Xin chào! Tôi là **Ebot** – Trợ lý AI tư vấn quy chế và học vụ chính thức của Trường Đại học Điện lực (EPU).\n\n"
    "Tôi có thể hỗ trợ bạn tra cứu và giải đáp các nội dung học vụ:\n"
    "- 📚 **Quy chế đào tạo & Học vụ:** Đăng ký tín chỉ, thang điểm GPA, điều kiện cảnh báo học vụ, buộc thôi học, xét công nhận tốt nghiệp.\n"
    "- 🏆 **Học bổng & Khen thưởng:** Điều kiện xét học bổng khuyến khích học tập, tiêu chuẩn kết hợp giữa điểm GPA và điểm rèn luyện.\n"
    "- 💰 **Học phí & Thủ tục hành chính:** Quy định nộp học phí, chính sách miễn giảm, thủ tục hoãn thi, thi bù và bảo lưu kết quả.\n"
    "- 🔍 **Đối chiếu quy định đa chiều:** Phân tích điều kiện phức tạp liên văn bản với căn cứ điều khoản rõ ràng.\n\n"
    "Bạn cần hỗ trợ giải đáp thông tin học vụ nào, hãy đặt câu hỏi cho tôi nhé!"
)

_GREETING_PATTERN: Final[re.Pattern[str]] = re.compile(
    r"^(?:xin\s+)?chào(?:\s+(?:bạn|ad|admin|bot|cô|thầy|anh|em|ebot))?[!.,?~]*$|"
    r"^(?:hello|hi|helo|alo|hế\s*lô)[!.,?~]*$|"
    r"\b(?:bạn\s+là\s+ai|bạn\s+giúp\s+gì\s+được|bạn\s+có\s+thể\s+làm\s+gì|chức\s+năng\s+của\s+bạn|giới\s+thiệu\s+(?:về\s+)?bản\s+thân|ebot\s+là\s+ai|bot\s+là\s+ai)\b|"
    r"^(?:xin\s+)?chao(?:\s+(?:ban|ad|admin|bot|ebot))?[!.,?~]*$|"
    r"\b(?:ban\s+la\s+ai|ban\s+giup\s+gi\s+duoc|ban\s+co\s+the\s+lam\s+gi)\b",
    re.IGNORECASE,
)

_ACADEMIC_KEYWORD_PATTERN: Final[re.Pattern[str]] = re.compile(
    r"\b(học phí|hoc phi|tín chỉ|tin chi|học phần|hoc phan|học lại|hoc lai|học cải thiện|hoc cai thien|"
    r"gpa|cpa|điểm chữ|diem chu|thang điểm|thang diem|điểm số|diem so|điểm rèn luyện|diem ren luyen|rèn luyện|ren luyen|"
    r"học bổng|hoc bong|khuyến khích|khuyen khich|tốt nghiệp|tot nghiep|chuẩn đầu ra|chuan dau ra|"
    r"thôi học|thoi hoc|cảnh báo|canh bao|cảnh cáo|canh cao|kỷ luật|ky luat|đình chỉ|dinh chi|"
    r"hoãn thi|hoan thi|thi bù|thi bu|phúc khảo|phuc khao|bảo lưu|bao luu|đăng ký|dang ky|nghỉ học|nghi hoc|"
    r"chuyển ngành|chuyen nganh|miễn giảm|mien giam|học kỳ|hoc ky|học vượt|hoc vuot|nợ môn|no mon|"
    r"điểm f|diem f|hệ số|he so|đơn giá|don gia|lịch thi|lich thi|thời khóa biểu|thoi khoa bieu)\b",
    re.IGNORECASE,
)


def frame_detail(frame: IntentFrame, action: Action) -> str:
    """ "diem.canh_bao_thoi_hoc · personal_case · gpa=2.1 → ask_slots(gpa)" for the flow graph."""
    slots = ", ".join(f"{name}={value}" for name, value in frame.slots.items())
    head = " · ".join(part for part in (frame.intent, frame.kind.value, slots) if part)
    detail = f"{head} → {action.describe()}"
    return f"{detail} (dự phòng: từ khóa)" if frame.source == "rules" else detail


def is_greeting_or_intro(text: str) -> bool:
    clean = text.strip()
    if not clean:
        return False
    # If the user asks a specific academic question, let it proceed to academic RAG
    if _ACADEMIC_KEYWORD_PATTERN.search(clean):
        return False
    return bool(_GREETING_PATTERN.search(clean))


def greeting_answer() -> TurnAnswer:
    return TurnAnswer(
        answer=EBOT_GREETING_ANSWER,
        source=AnswerSource.FAQ,
        handover=False,
        confidence=1.0,
        route_decision="greeting",
        route_confidence=1.0,
        route_reason="Chào hỏi và giới thiệu chức năng trợ lý học vụ Ebot EPU",
    )


async def answer_turn(
    db: AsyncSession,
    provider: EmbeddingProvider,
    generate,  # generate(model, *, system, user, schema, name) -> JSON text
    pool: ModelPool,
    message: str,
    *,
    user_id: uuid.UUID | None = None,
    history: list[tuple[str, str]] | None = None,
    top_k: int = 6,
    min_similarity: float = 0.3,
    faq_min_similarity: float = 0.45,
    filters: dict[str, Any] | None = None,
    llm: OpenAIChat | None = None,
    profile: UserProfile | None = None,
) -> TurnAnswer:
    """Steps 1 to 5. `history`: earlier (role, text) pairs, oldest first. `profile`: what the
    users table knows about a signed-in asker (cohort, department, class)."""
    flow = Flow()
    answer = await _answer_turn(
        db,
        provider,
        generate,
        pool,
        message,
        flow,
        user_id=user_id,
        history=history,
        top_k=top_k,
        min_similarity=min_similarity,
        faq_min_similarity=faq_min_similarity,
        filters=filters,
        llm=llm,
        profile=profile,
    )
    answer.flow = flow.steps
    answer.intent_frame = flow.frame
    return answer


async def _answer_turn(
    db: AsyncSession,
    provider: EmbeddingProvider,
    generate,
    pool: ModelPool,
    message: str,
    flow: Flow,
    *,
    user_id: uuid.UUID | None,
    history: list[tuple[str, str]] | None,
    top_k: int,
    min_similarity: float,
    faq_min_similarity: float,
    filters: dict[str, Any] | None,
    llm: OpenAIChat | None,
    profile: UserProfile | None,
) -> TurnAnswer:
    # 0. Input Guardrails: detect prompt injection
    injection = check_prompt_injection(message)
    if injection.is_injection:
        flow.add("guardrail", "blocked", injection.reason)
        return TurnAnswer(
            "Yêu cầu của bạn chứa câu lệnh không hợp lệ hoặc cố gắng can thiệp vào quy tắc hệ thống. "
            "Trợ lý chỉ hỗ trợ giải đáp quy chế và thủ tục học vụ chính thức của Trường Đại học Điện lực.",
            AnswerSource.UNAVAILABLE,
            False,
            1.0,
            route_decision="guardrail_blocked",
            route_confidence=1.0,
            route_reason=injection.reason or "Phát hiện chỉ thị prompt injection",
        )

    clean_message = mask_pii(message)
    flow.add("guardrail", "pass", "Đã che thông tin cá nhân" if clean_message != message else None)

    # 1. Exact FAQ match on the message as typed.
    match = await faq_service.match_exact(db, clean_message)
    flow.add("faq_exact", "hit" if match is not None else "miss")
    if match is not None:
        await faq_service.count_use(db, match.faq.id)
        ans = faq_answer(match)
        ans.route_decision = "exact_faq"
        ans.route_reason = "Khớp chính xác câu hỏi thường gặp"
        return ans

    # 1.1 Standalone greeting and assistant introduction
    if is_greeting_or_intro(clean_message):
        flow.add("greeting", "hit")
        return greeting_answer()

    # 2. Intent recognition (INTENT_MODE=shadow): the frame is traced and its standalone question
    # replaces the follow-up rewrite; the answer still takes the route below (docs/intent/).
    # Otherwise a follow-up becomes a standalone question.
    question = clean_message
    if settings.intent_mode != "off":
        registry = get_registry()
        frame = await understand(
            generate, pool, registry, clean_message, history=history, profile=profile
        )
        action = decide(
            frame,
            registry,
            signed_in=user_id is not None,
            has_academic_keywords=bool(_ACADEMIC_KEYWORD_PATTERN.search(frame.standalone_question)),
            asked_before=asked_for_slots(history),
        )
        flow.frame = {
            **frame.as_dict(),
            "action": action.type.value,
            "action_reason": action.reason,
            "ask_slots": list(action.ask_slots),
            "chips": list(action.chips),
        }
        flow.add("understand", "pass", frame_detail(frame, action))
        if history:
            question = frame.standalone_question
    elif history:
        question = await condense_question(generate, pool, history, clean_message)
        flow.add(
            "condense", "pass", question if question != clean_message else "Giữ nguyên câu hỏi"
        )
    if history:
        match = await faq_service.match_exact(db, question)
        flow.add("faq_exact_rewritten", "hit" if match is not None else "miss")
        if match is not None:
            await faq_service.count_use(db, match.faq.id)
            ans = faq_answer(match)
            ans.route_decision = "exact_faq_condensed"
            ans.route_reason = "Khớp chính xác câu hỏi thường gặp sau khi viết lại"
            return ans
        if is_greeting_or_intro(question):
            flow.add("greeting", "hit")
            return greeting_answer()

    # 3. Router decision
    route_decision = "simple_retrieval"
    route_confidence = 1.0
    route_reason = ""
    decision = route_academic_query(question)
    route_decision = decision.label.value
    route_confidence = decision.confidence
    route_reason = decision.reason
    flow.add("router", "pass", f"{decision.label.value} · {round(decision.confidence * 100)}%")

    # Academic Guardrail: If query contains explicit academic keywords or does NOT match confirmed out-of-scope topics
    has_academic_keywords = bool(_ACADEMIC_KEYWORD_PATTERN.search(question))
    is_confirmed_out_of_scope = is_explicit_out_of_scope(question)

    if decision.label == RouteLabel.OUT_OF_SCOPE:
        if has_academic_keywords or not is_confirmed_out_of_scope:
            logger.info(
                "Academic Guardrail triggered: Overriding false out_of_scope to simple_retrieval for '%s'",
                question[:50],
            )
            flow.add("scope_guard", "override", "out_of_scope → simple_retrieval")
            decision = RouteDecision(
                label=RouteLabel.SIMPLE_RETRIEVAL,
                confidence=0.88,
                reason=f"Lưới an toàn học vụ (bảo vệ câu hỏi tiềm năng): {decision.reason}",
            )
            route_decision = decision.label.value
            route_confidence = decision.confidence
            route_reason = decision.reason
        else:
            flow.add("out_of_scope", "hit")
            return TurnAnswer(
                "Xin lỗi, câu hỏi của bạn nằm ngoài phạm vi tư vấn quy chế và học vụ của Trường Đại học Điện lực. "
                "Bạn vui lòng đặt câu hỏi liên quan đến chương trình đào tạo, đăng ký tín chỉ, điểm rèn luyện, "
                "học phí hoặc xét tốt nghiệp nhé!",
                AnswerSource.OUT_OF_SCOPE,
                False,
                decision.confidence,
                route_decision=decision.label.value,
                route_confidence=decision.confidence,
                route_reason=decision.reason,
            )

    # Fail-Open to Search: If UNCERTAIN, do NOT reject immediately!
    # If the user has academic keywords or a multi-word inquiry, proceed to search (Pgvector).
    # If retrieval later finds zero sources, it will guide the user to clarify.
    is_uncertain_fail_open = False
    if decision.label == RouteLabel.UNCERTAIN:
        if has_academic_keywords or len(question.strip().split()) >= 3:
            is_uncertain_fail_open = True
            flow.add(
                "fail_open", "pass", "Câu chưa rõ nhưng đủ dài hoặc có từ khóa học vụ: vẫn tra cứu"
            )
            route_decision = "simple_retrieval"
            route_reason = f"{decision.reason} -> Mở luồng truy xuất tri thức (Fail-Open to Search)"
        else:
            flow.add("clarify", "hit", "Câu ngắn, không có từ khóa học vụ")
            return TurnAnswer(
                "Câu hỏi của bạn chưa đủ thông tin hoặc khá ngắn. Bạn có thể diễn đạt rõ hơn thắc mắc về học vụ "
                "hoặc quy chế mà bạn cần trợ giúp được không?",
                AnswerSource.CLARIFY,
                False,
                decision.confidence,
                route_decision=decision.label.value,
                route_confidence=decision.confidence,
                route_reason=decision.reason,
            )

    if decision.label == RouteLabel.MULTI_STEP_RETRIEVAL:
        if user_id is None:
            flow.add("agent", "skip", "Khách chưa đăng nhập: dùng RAG thường")
            route_reason = f"{decision.reason} (Khách vãng lai fallback sang Standard RAG)"
        else:
            route_reason = decision.reason
            if llm is not None:
                try:
                    agent_res = await run_academic_agent(
                        db,
                        provider,
                        llm,
                        pool,
                        question,
                        history=history,
                    )
                    flow.add(
                        "agent",
                        "handover" if agent_res.handover else "hit",
                        f"{len(agent_res.tool_calls)} lần gọi công cụ",
                    )
                    return TurnAnswer(
                        answer=agent_res.answer,
                        source=AnswerSource.AGENT
                        if not agent_res.handover
                        else AnswerSource.HANDOVER,
                        handover=agent_res.handover,
                        confidence=agent_res.confidence,
                        citations=agent_res.citations,
                        route_decision=route_decision,
                        route_confidence=route_confidence,
                        route_reason=route_reason or "Tác tử học vụ đa bước (Academic Agent)",
                        tool_calls=agent_res.tool_calls,
                        prompt_tokens=agent_res.prompt_tokens,
                        completion_tokens=agent_res.completion_tokens,
                        total_tokens=agent_res.total_tokens,
                        latency_ms=agent_res.latency_ms,
                    )
                except (RuntimeError, ValueError, TypeError, VlmError, OSError) as exc:
                    logger.warning("Academic agent error, falling back to Standard RAG: %s", exc)
                    flow.add("agent", "fail", "Agent lỗi: dùng RAG thường")
                    route_reason = f"{route_reason} (Agent lỗi, fallback Standard RAG)"

    # 4. Closest FAQs; the model keeps the one that answers (close is not enough).
    vector: list[float] | None = None
    try:
        [vector] = await provider.embed([question], task="query")
    except EmbeddingError:
        # Step 5 reports the failure as "not available" (no FAQ can be matched either).
        vector = None
        flow.add("embed", "fail", "Không tạo được embedding cho câu hỏi")
    if vector is not None and route_decision != RouteLabel.MULTI_STEP_RETRIEVAL.value:
        candidates = await faq_service.semantic_candidates(
            db, provider, vector, min_similarity=faq_min_similarity
        )
        chosen = (
            await choose_faq(
                generate, pool, question, [(c.faq.question, c.faq.answer) for c in candidates]
            )
            if candidates
            else None
        )
        flow.add(
            "faq_semantic",
            "hit" if chosen is not None else "miss",
            f"{len(candidates)} FAQ gần nghĩa",
        )
        if chosen is not None:
            await faq_service.count_use(db, candidates[chosen].faq.id)
            ans = faq_answer(candidates[chosen])
            ans.route_decision = route_decision
            ans.route_confidence = route_confidence
            ans.route_reason = route_reason or "Khớp ngữ nghĩa câu hỏi thường gặp"
            return ans

    # 5. Retrieval and grounded answer (the embedding of step 4 is reused).
    result = await answer_question(
        db,
        provider,
        generate,
        pool,
        question,
        top_k=top_k,
        min_similarity=min_similarity,
        vector=vector,
        filters=filters,
    )
    flow.add(
        "retrieve",
        "hit" if result.reason == "answered" else "handover",
        f"{len(result.sources)} đoạn tài liệu · {result.reason or 'unavailable'}",
    )
    if is_uncertain_fail_open and (
        result.handover or result.reason in ("no_sources", "not_answerable")
    ):
        flow.add("clarify", "hit", "Tra cứu không thấy căn cứ: hỏi lại")
        return TurnAnswer(
            "Hệ thống đã tra cứu cơ sở dữ liệu quy chế EPU nhưng chưa tìm thấy điều khoản phù hợp với câu hỏi này. "
            "Bạn có thể diễn đạt rõ hơn thắc mắc về học vụ hoặc quy chế mà bạn cần trợ giúp được không?",
            AnswerSource.CLARIFY,
            False,
            0.5,
            route_decision="uncertain",
            route_confidence=0.5,
            route_reason="Đã tra cứu nhưng chưa đủ căn cứ xác thực (Cần làm rõ thêm)",
        )

    return TurnAnswer(
        result.answer,
        RAG_REASON_SOURCE.get(result.reason, AnswerSource.UNAVAILABLE),
        result.handover,
        result.confidence,
        citations=result.citations,
        route_decision=route_decision,
        route_confidence=route_confidence,
        route_reason=route_reason or "Truy vấn tri thức quy chế (Standard RAG)",
    )


# --- configured models ---------------------------------------------------------------------------

# Remembers which chat models are over quota across requests (like the VLM pool of the worker).
_chat_pool: ModelPool | None = None


def models_configured() -> bool:
    """OpenAI answers and embeds the question: it needs its key and a model list."""
    return bool(settings.openai_api_key and settings.chat_models)


def _pool() -> ModelPool:
    global _chat_pool
    if _chat_pool is None or list(_chat_pool.models) != settings.chat_models:
        _chat_pool = ModelPool(settings.chat_models)
    return _chat_pool


def scaffold_answer(message: str, user_id: uuid.UUID | None) -> TurnAnswer:
    """No model keys: the deterministic scaffold (always a handover)."""
    result = run_admission_graph(message, candidate_id=str(user_id) if user_id else None)
    return TurnAnswer(
        result["answer"],
        AnswerSource.HANDOVER,
        bool(result["handover"]),
        float(result["confidence"]),
        route_decision="scaffold",
        route_confidence=float(result["confidence"]),
        route_reason="Hệ thống chạy chế độ scaffold",
    )


async def run_turn(
    db: AsyncSession,
    message: str,
    *,
    user_id: uuid.UUID | None,
    history: list[tuple[str, str]],
    filters: dict[str, Any] | None = None,
    profile: UserProfile | None = None,
) -> TurnAnswer:
    """The pipeline with the models from the settings, or its fallback without them."""
    if not models_configured():
        match = await faq_service.match_exact(db, message)
        if match is None:
            return scaffold_answer(message, user_id)
        await faq_service.count_use(db, match.faq.id)
        return faq_answer(match)
    provider = embedding_provider_from_settings(settings)
    try:
        async with OpenAIChat(
            settings.openai_api_key,
            base_url=settings.openai_api_base,
            timeout=settings.openai_timeout_seconds,
        ) as llm:
            answer = await answer_turn(
                db,
                provider,
                llm.generate_json,
                _pool(),
                message,
                user_id=user_id,
                history=history,
                top_k=settings.rag_top_k,
                min_similarity=settings.rag_min_similarity,
                faq_min_similarity=settings.faq_min_similarity,
                filters=filters,
                llm=llm,
                profile=profile,
            )
            answer.prompt_tokens = llm.total_prompt_tokens
            answer.completion_tokens = llm.total_completion_tokens
            answer.total_tokens = llm.total_tokens
            answer.latency_ms = llm.total_latency_ms
            return answer
    finally:
        await provider.aclose()
