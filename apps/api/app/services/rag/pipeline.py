"""The question pipeline: one chat turn, from the user's message to the answer.

    message
      1. guardrails, exact FAQ (no API call), greeting
      2. follow-up rewritten as a standalone question; a document asked for ─► document cards
      3. ROUTER_MODE=phobert: out of scope ─► refusal; unsure ─► the intent step decides
      4. INTENT_MODE=on: intent, slots and search queries in the documents' terms
      5. retrieval (question + queries) and a grounded answer with checked quotes ─► RAG answer
         nothing found ─► the closest FAQ that really answers, else handover

Plain RAG (benchmark config A) is ROUTER_MODE=off, INTENT_MODE=off: steps 3 and 4 do nothing.

A FAQ answer is returned verbatim; no model writes it. `answer_turn` is the pipeline with its
models passed in (tests give fakes). `run_turn` builds the configured models (BGE-M3 embedding
on this machine, OpenAI then Gemini answer models) and falls back without them: exact FAQ only, then the deterministic scaffold,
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
    ActionType,
    IntentFrame,
    UserProfile,
    asked_for_slots,
    decide,
    get_registry,
    slot_question,
    understand,
)
from app.ai.llm.chat_models import ChatModels
from app.ai.llm.openai_chat import OpenAIChat
from app.ai.routing import RouteDecision, RouteLabel, is_explicit_out_of_scope, route_academic_query
from app.ai.vlm.gemini import GeminiClient
from app.ai.vlm.pool import ModelPool, VlmError
from app.core.config import settings
from app.db.models import AnswerSource
from app.services import faq_service
from app.services.rag.documents import find_documents, wants_document
from app.services.rag.faq_match import choose_faq
from app.services.rag.generation import answer_question
from app.services.rag.keywords import cohort_in, cohort_of_profile
from app.services.rag.prompts import DOCUMENTS_ANSWER, NO_DOCUMENTS_ANSWER, OUT_OF_SCOPE_ANSWER
from app.services.rag.query import condense_question
from app.services.rag.retrieval import Retrieval
from app.services.tickets.catalog import get_catalog
from app.services.tickets.draft import build_ticket_draft

logger = logging.getLogger(__name__)

FAQ_CITATION_TITLE = "Câu hỏi thường gặp"

# How a RAG outcome is recorded on the saved message.
RAG_REASON_SOURCE = {
    "answered": AnswerSource.RAG,
    "no_sources": AnswerSource.HANDOVER,
    "not_answerable": AnswerSource.HANDOVER,
    "personal": AnswerSource.PERSONAL,
    "document_request": AnswerSource.DOCUMENTS,
    "out_of_scope": AnswerSource.OUT_OF_SCOPE,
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
    # What kind of answer this is (docs/rag-epu/PLAN.md R3): answered, not_found, personal,
    # document_request, out_of_scope, clarify, unavailable; "" for FAQ and greeting answers.
    status: str = ""
    # {text, citations: [n…]} per checked point of a RAG answer.
    points: list[dict[str, Any]] = field(default_factory=list)
    # Document cards: asked-for documents, or the closest ones when nothing answered.
    documents: list[dict[str, Any]] = field(default_factory=list)
    # {kind: cohort | cohort_unknown | to_verify, text, …}
    notices: list[dict[str, Any]] = field(default_factory=list)
    # A support request the student may review and send (services/tickets/draft.py), or None.
    ticket_draft: dict[str, Any] | None = None


def _list(value: Any) -> list[Any]:
    """A list field of a RAG result (test doubles may leave it out)."""
    return value if isinstance(value, list) else []


class Flow:
    """Records each pipeline step as it runs, for the admin's flow graph.

    Steps: guardrail, faq_exact, greeting, understand, condense, faq_exact_rewritten, router,
    intent_check (PhoBERT's grey zone: the intent step decides), scope_guard, out_of_scope,
    clarify, fail_open, agent, embed, faq_semantic, document_request (only a document asked for),
    retrieve, verify (the quote check of the answer),
    agent_escalation (the safety net: RAG found nothing, the agent tried).
    Statuses: pass, hit (the step answered), miss, skip, fail, blocked, handover, override.
    Details are short and hold no prompt or key.
    """

    def __init__(self) -> None:
        self.steps: list[dict[str, Any]] = []
        self.frame: dict[str, Any] | None = None
        # The message rewritten as a standalone question (follow-ups only).
        self.question: str | None = None

    def add(self, step: str, status: str, detail: str | None = None) -> None:
        item: dict[str, Any] = {"step": step, "status": status}
        if detail:
            item["detail"] = detail[:300]
        self.steps.append(item)


def student_cohort(
    question: str,
    message: str,
    history: list[tuple[str, str]] | None,
    profile: UserProfile | None,
) -> int | None:
    """Cohort (Dxx) of the student: the question, then their earlier messages, then the profile."""
    for text in (question, message):
        if (cohort := cohort_in(text)) is not None:
            return cohort
    for role, text in reversed(history or []):
        if role == "user" and (cohort := cohort_in(text)) is not None:
            return cohort
    return cohort_of_profile(profile.academic_year if profile else None)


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
    # A greeting word followed by at most three short words: "Xin chào cậu", "chào bạn nhé",
    # "hi ebot", "chào buổi sáng". A message asking for something is not one (_ASKING_PATTERN).
    r"^(?:xin\s+)?(?:chào|chao|hello|hi|helo|hey|alo|hế\s*lô|he\s*lo)(?:[\s,]+\w+){0,3}[\s!.,?~]*$",
    re.IGNORECASE,
)

# "Bạn là ai", "bạn giúp gì được": the assistant introduction.
_INTRO_PATTERN: Final[re.Pattern[str]] = re.compile(
    r"\b(?:bạn\s+là\s+ai|bạn\s+giúp\s+gì\s+được|bạn\s+có\s+thể\s+làm\s+gì|chức\s+năng\s+của\s+bạn|giới\s+thiệu\s+(?:về\s+)?bản\s+thân|ebot\s+là\s+ai|bot\s+là\s+ai)\b|"
    r"\b(?:ban\s+la\s+ai|ban\s+giup\s+gi\s+duoc|ban\s+co\s+the\s+lam\s+gi)\b",
    re.IGNORECASE,
)

# A message that asks for something is not a bare greeting, however it starts.
_ASKING_PATTERN: Final[re.Pattern[str]] = re.compile(
    r"\b(?:hỏi|hoi|giúp|giup|muốn|muon|cần|can|làm sao|lam sao|thế nào|the nao|như nào|"
    r"bao nhiêu|bao nhieu|khi nào|khi nao|ở đâu|o dau)\b",
    re.IGNORECASE,
)

# An unclear question (intent step: choose intent / ask slots) this short is asked back at once;
# a longer one is searched first and asked back only when nothing answers it.
CLARIFY_MAX_WORDS: Final = 5

# Passages added for a question PhoBERT sees as multi-step (INTENT_MODE=on).
MULTI_STEP_EXTRA_PASSAGES: Final = 4

_ACADEMIC_KEYWORD_PATTERN: Final[re.Pattern[str]] = re.compile(
    r"\b(học phí|hoc phi|tín chỉ|tin chi|học phần|hoc phan|học lại|hoc lai|học cải thiện|hoc cai thien|"
    r"gpa|cpa|điểm chữ|diem chu|thang điểm|thang diem|điểm số|diem so|điểm rèn luyện|diem ren luyen|rèn luyện|ren luyen|"
    r"học bổng|hoc bong|khuyến khích|khuyen khich|tốt nghiệp|tot nghiep|chuẩn đầu ra|chuan dau ra|"
    r"thôi học|thoi hoc|cảnh báo|canh bao|cảnh cáo|canh cao|kỷ luật|ky luat|đình chỉ|dinh chi|"
    r"hoãn thi|hoan thi|thi bù|thi bu|phúc khảo|phuc khao|bảo lưu|bao luu|đăng ký|dang ky|nghỉ học|nghi hoc|"
    r"chuyển ngành|chuyen nganh|miễn giảm|mien giam|học kỳ|hoc ky|học vượt|hoc vuot|nợ môn|no mon|"
    r"điểm f|diem f|hệ số|he so|đơn giá|don gia|lịch thi|lich thi|thời khóa biểu|thoi khoa bieu|"
    # Student services and apps of the school (EPU corpus topics), never out of scope.
    r"oneuni|vssid|vneid|cổng thông tin|cong thong tin|cổng sinh viên|cong sinh vien|"
    r"điểm danh|diem danh|mật khẩu|mat khau|bảo hiểm y tế|bao hiem y te|bhyt|ký túc xá|ky tuc xa|"
    r"thư viện|thu vien|đồng phục|dong phuc|học trực tuyến|hoc truc tuyen|thẻ sinh viên|the sinh vien|"
    r"giấy xác nhận|giay xac nhan|email trường|email truong)\b",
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
    if _INTRO_PATTERN.search(clean):
        return True
    return bool(_GREETING_PATTERN.search(clean)) and not _ASKING_PATTERN.search(clean)


def greeting_answer() -> TurnAnswer:
    return TurnAnswer(
        answer=EBOT_GREETING_ANSWER,
        source=AnswerSource.FAQ,
        handover=False,
        confidence=1.0,
        route_decision="greeting",
        route_confidence=1.0,
        route_reason="Chào hỏi và giới thiệu chức năng trợ lý học vụ Ebot EPU",
        # Kept as a FAQ-like fixed answer (no model); the status tells the web it is a greeting,
        # so it shows no "Câu hỏi thường gặp" chip.
        status="greeting",
    )


def _out_of_scope_answer(confidence: float, reason: str) -> TurnAnswer:
    return TurnAnswer(
        OUT_OF_SCOPE_ANSWER,
        AnswerSource.OUT_OF_SCOPE,
        False,
        confidence,
        route_decision=RouteLabel.OUT_OF_SCOPE.value,
        route_confidence=confidence,
        route_reason=reason,
        status="out_of_scope",
    )


def _clarify_text(frame: IntentFrame, action: Action) -> str:
    """Ask back: the missing details, or the topics the question could be about."""
    registry = get_registry()
    if action.type is ActionType.ASK_SLOTS:
        return slot_question(action.ask_slots, registry, frame.intent)
    names = [spec.name for spec in map(registry.get, action.chips) if spec is not None]
    if names:
        options = ", ".join(names[:-1]) + f" hay {names[-1]}" if len(names) > 1 else names[0]
        return (
            f"Bạn muốn hỏi về {options}? "
            "Bạn nói rõ hơn giúp mình (ví dụ học kỳ, học phần hoặc tình huống cụ thể) nhé."
        )
    return (
        "Câu hỏi của bạn chưa đủ rõ để mình tra đúng quy định. Bạn nói rõ hơn giúp mình "
        "bạn đang hỏi về việc gì (ví dụ học phí, điểm, học bổng, đăng ký học phần) nhé."
    )


def _record_frame(flow: Flow, frame: IntentFrame, action: Action) -> None:
    flow.frame = {
        **frame.as_dict(),
        "action": action.type.value,
        "action_reason": action.reason,
        "ask_slots": list(action.ask_slots),
        "chips": list(action.chips),
    }
    flow.add("understand", "pass", frame_detail(frame, action))


async def _judge_intent(
    generate,
    pool: ModelPool,
    message: str,
    history: list[tuple[str, str]] | None,
    profile: UserProfile | None,
    *,
    user_id: uuid.UUID | None,
) -> tuple[IntentFrame, Action] | None:
    """The intent frame and action for PhoBERT's grey zone; None if it cannot be had."""
    try:
        registry = get_registry()
        frame = await understand(
            generate, pool, registry, message, history=history, profile=profile
        )
        action = decide(
            frame,
            registry,
            signed_in=user_id is not None,
            has_academic_keywords=bool(_ACADEMIC_KEYWORD_PATTERN.search(frame.standalone_question)),
            asked_before=asked_for_slots(history),
        )
    except Exception:
        logger.exception("Intent check failed; keeping the router's decision")
        return None
    return frame, action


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
    agent_pool: ModelPool | None = None,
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
        agent_pool=agent_pool or pool,
    )
    answer.flow = flow.steps
    answer.intent_frame = flow.frame
    if not filters:  # not when an admin tries one document
        answer.ticket_draft = _ticket_draft(answer, message, flow.question, history)
    return answer


# Turns that never lead to a support request.
_NO_DRAFT_STATUSES: Final = frozenset({"greeting", "out_of_scope"})


def _ticket_draft(
    answer: TurnAnswer,
    message: str,
    question: str | None,
    history: list[tuple[str, str]] | None,
) -> dict[str, Any] | None:
    if answer.status in _NO_DRAFT_STATUSES or answer.route_decision == "guardrail_blocked":
        return None
    try:
        return build_ticket_draft(
            message,
            status=answer.status,
            handover=answer.handover,
            catalog=get_catalog(),
            registry=get_registry(),
            question=question,
            history=history,
        )
    except Exception:
        logger.exception("Ticket draft failed; the answer goes out without it")
        return None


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
    agent_pool: ModelPool,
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
    judged: tuple[IntentFrame, Action] | None = None
    if settings.intent_mode == "shadow" or (settings.intent_mode == "on" and history):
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
        _record_frame(flow, frame, action)
        judged = (frame, action)
        if history:
            question = frame.standalone_question
    elif history:
        question = await condense_question(generate, pool, history, clean_message)
        flow.add(
            "condense", "pass", question if question != clean_message else "Giữ nguyên câu hỏi"
        )
    if history:
        flow.question = question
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

    # 2.1 Only a document, a form or a file is asked for: document cards, no model call
    # (crawldataepu `muon_tai_lieu`). Not inside one document (filters) or the admin's tests.
    if not filters and wants_document(question):
        documents = await _find_documents(db, provider, question)
        flow.add("document_request", "hit", f"{len(documents)} tài liệu")
        return TurnAnswer(
            DOCUMENTS_ANSWER if documents else NO_DOCUMENTS_ANSWER,
            AnswerSource.DOCUMENTS,
            False,
            0.8 if documents else 0.3,
            route_decision="document_request",
            route_confidence=1.0,
            route_reason="Sinh viên chỉ xin tài liệu, mẫu đơn hoặc file",
            status="document_request",
            documents=documents,
        )

    # 3. Router decision
    route_decision = "simple_retrieval"
    route_confidence = 1.0
    route_reason = ""
    decision = route_academic_query(question)
    # The router's own pick, before the scope guard or fail-open below change the route.
    router_label = decision.label
    route_decision = decision.label.value
    route_confidence = decision.confidence
    route_reason = decision.reason
    flow.add("router", "pass", f"{decision.label.value} · {round(decision.confidence * 100)}%")

    # Academic Guardrail: If query contains explicit academic keywords or does NOT match confirmed out-of-scope topics
    has_academic_keywords = bool(_ACADEMIC_KEYWORD_PATTERN.search(question))
    is_confirmed_out_of_scope = is_explicit_out_of_scope(question)

    # 3.1 PhoBERT's grey zone: unsure, or "out of scope" that neither an academic keyword nor the
    # out-of-scope list settles. The intent step (one model call) decides: refuse, ask the student
    # to say more, or search. Questions PhoBERT is sure about never pay for it.
    # Set when an unclear question is searched anyway: no grounded answer turns into asking back.
    is_uncertain_fail_open = False
    understood = judged
    grey_zone = decision.label == RouteLabel.UNCERTAIN or (
        decision.label == RouteLabel.OUT_OF_SCOPE
        and not has_academic_keywords
        and not is_confirmed_out_of_scope
    )
    if grey_zone:
        if judged is None:
            judged = await _judge_intent(
                generate, pool, clean_message, history, profile, user_id=user_id
            )
            understood = judged
        if judged is not None:
            frame, action = judged
            detail = f"{frame.intent} → {action.describe()}"
            # Refuse only when PhoBERT and the intent step agree; an unsure PhoBERT keeps the
            # fail-open below (the intent list misses school topics outside its intents).
            if action.type is ActionType.REFUSE and decision.label != RouteLabel.OUT_OF_SCOPE:
                flow.add("intent_check", "pass", f"{detail}: PhoBERT chưa chắc, vẫn tra cứu")
                judged = None
            elif action.type is ActionType.REFUSE:
                flow.add("intent_check", "pass", detail)
                flow.add("out_of_scope", "hit")
                return _out_of_scope_answer(
                    0.9, f"{decision.reason} → Ý định: ngoài phạm vi học vụ ({frame.intent})"
                )
            elif (
                action.type
                in (
                    ActionType.CHOOSE_INTENT,
                    ActionType.ASK_SLOTS,
                )
                and len(question.split()) <= CLARIFY_MAX_WORDS
            ):
                # A short unclear question ("Cho em hỏi cái đó"): ask back at once, whether
                # PhoBERT was unsure or leaned to out of scope.
                flow.add("intent_check", "pass", detail)
                flow.add("clarify", "hit", action.reason)
                return TurnAnswer(
                    _clarify_text(frame, action),
                    AnswerSource.CLARIFY,
                    False,
                    decision.confidence,
                    route_decision=RouteLabel.UNCERTAIN.value,
                    route_confidence=decision.confidence,
                    route_reason=f"{decision.reason} → Ý định: {action.reason}",
                )
            elif action.type in (ActionType.CHOOSE_INTENT, ActionType.ASK_SLOTS):
                # A longer one names something ("Quay cóp bị trừ bao nhiêu điểm?"): search first,
                # ask back only if nothing in the documents answers it.
                flow.add("intent_check", "pass", f"{detail}: câu đủ dài, vẫn tra cứu")
                flow.add("fail_open", "pass", "Chưa rõ ý nhưng câu nêu việc cụ thể: tra trước")
                is_uncertain_fail_open = True
                decision = RouteDecision(
                    label=RouteLabel.SIMPLE_RETRIEVAL,
                    confidence=decision.confidence,
                    reason=f"{decision.reason} → Ý định chưa rõ: tra cứu trước, không thấy thì hỏi lại",
                )
                route_decision = decision.label.value
                route_confidence = decision.confidence
                route_reason = decision.reason
            else:
                flow.add("intent_check", "override", detail)
                label = (
                    RouteLabel.MULTI_STEP_RETRIEVAL
                    if action.legacy_route == RouteLabel.MULTI_STEP_RETRIEVAL
                    else RouteLabel.SIMPLE_RETRIEVAL
                )
                decision = RouteDecision(
                    label=label,
                    confidence=decision.confidence,
                    reason=f"{decision.reason} → Ý định: {frame.intent} ({action.reason})",
                )
                route_decision = decision.label.value
                route_confidence = decision.confidence
                route_reason = decision.reason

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
            return _out_of_scope_answer(decision.confidence, decision.reason)

    # Fail-Open to Search: If UNCERTAIN, do NOT reject immediately!
    # If the user has academic keywords or a multi-word inquiry, proceed to search (Pgvector).
    # If retrieval later finds zero sources, it will guide the user to clarify.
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

    agent_attempted = False
    if decision.label == RouteLabel.MULTI_STEP_RETRIEVAL:
        if not settings.agent_enabled:
            flow.add("agent", "skip", "Agent đang tắt: dùng RAG thường")
        elif user_id is None:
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
                        agent_pool,
                        question,
                        history=history,
                    )
                    agent_attempted = True
                    flow.add(
                        "agent",
                        "handover" if agent_res.handover else "hit",
                        f"{len(agent_res.tool_calls)} lần gọi công cụ",
                    )
                    return _agent_turn(
                        agent_res,
                        route_decision=route_decision,
                        route_confidence=route_confidence,
                        route_reason=route_reason or "Tác tử học vụ đa bước (Academic Agent)",
                    )
                except (RuntimeError, ValueError, TypeError, VlmError, OSError) as exc:
                    agent_attempted = True
                    logger.warning("Academic agent error, falling back to Standard RAG: %s", exc)
                    flow.add("agent", "fail", "Agent lỗi: dùng RAG thường")
                    route_reason = f"{route_reason} (Agent lỗi, fallback Standard RAG)"

    # 4. INTENT_MODE=on: the intent step writes the question in the documents' terms ("đuổi học" →
    # "buộc thôi học"); PhoBERT has already turned away what is out of scope without this call.
    # A question of several parts (PhoBERT: multi_step) gets more passages.
    queries: list[str] = []
    if settings.intent_mode == "on" and not filters:
        if understood is None:
            understood = await _judge_intent(
                generate, pool, clean_message, history, profile, user_id=user_id
            )
        if understood is not None:
            if flow.frame is None:
                _record_frame(flow, *understood)
            queries = understood[0].search_queries
        if router_label == RouteLabel.MULTI_STEP_RETRIEVAL:
            top_k += MULTI_STEP_EXTRA_PASSAGES

    vector: list[float] | None = None
    try:
        [vector] = await provider.embed([question], task="query")
    except EmbeddingError:
        # Step 5 reports the failure as "not available" (no FAQ can be matched either).
        flow.add("embed", "fail", "Không tạo được embedding cho câu hỏi")

    # 5. Retrieval and grounded answer (the embedding of step 4 is reused). The cohort decides
    # which training regulation applies: named in the question, earlier in the conversation, or
    # in the student's profile; unknown, the default cohort is assumed (retrieval.search).
    cohort = student_cohort(question, clean_message, history, profile)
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
        cohort=cohort,
        queries=queries,
    )
    found = result.retrieval if isinstance(result.retrieval, Retrieval) else None
    flow.add(
        "retrieve",
        "hit" if result.reason == "answered" else "handover",
        " · ".join(
            part
            for part in (
                f"{len(result.sources)} đoạn tài liệu",
                result.reason or "unavailable",
                found.mode if found else "",
                (
                    f"khóa D{cohort}"
                    if cohort is not None
                    else f"chưa biết khóa (giả định D{found.assumed_cohort})"
                    if found and found.needs_cohort
                    else ""
                ),
                *(found.notes if found else []),
            )
            if part
        ),
    )

    check = result.check if isinstance(getattr(result, "check", None), dict) else {}
    # The quote check ran on proposed points (not for personal or out-of-scope questions).
    if check.get("proposed") or check.get("attempts", 0) > 1:
        flow.add(
            "verify",
            "pass" if result.reason == "answered" else "handover",
            f"giữ {check.get('kept', 0)}/{check.get('proposed', 0)} ý"
            + (" · đã cho AI sửa 1 lần" if check.get("attempts", 0) > 1 else "")
            + (f" · {result.model}" if isinstance(result.model, str) else ""),
        )

    # 5.1 Nothing in the documents: the closest FAQs; the model keeps the one that answers (close
    # is not enough). Documents go first because their answers are specific and cited.
    if vector is not None and result.reason in ("no_sources", "not_answerable"):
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

    # 6. Safety net: one search found nothing to answer from, so the agent (several searches,
    # whole sections) tries once before the student is told nothing was found. Only for questions
    # the router itself sent to RAG (not out-of-scope or unclear ones a guard kept searching),
    # signed-in users, not after the agent already ran, not when a model or the embedding is
    # down, and not with ROUTER_MODE=off (the plain-RAG benchmark baseline).
    if (
        result.reason in ("no_sources", "not_answerable")
        and router_label == RouteLabel.SIMPLE_RETRIEVAL
        and user_id is not None
        and llm is not None
        and not agent_attempted
        and settings.router_mode != "off"
        and settings.agent_enabled
    ):
        try:
            agent_res = await run_academic_agent(
                db, provider, llm, agent_pool, question, history=history
            )
        except Exception as exc:  # noqa: BLE001 - the net must never cost the RAG answer
            logger.warning("Agent escalation failed, keeping the RAG answer: %s", exc)
            flow.add("agent_escalation", "fail", "Agent lỗi: giữ kết quả RAG")
        else:
            flow.add(
                "agent_escalation",
                "handover" if agent_res.handover else "hit",
                f"RAG không đủ căn cứ · {len(agent_res.tool_calls)} lần gọi công cụ",
            )
            if not agent_res.handover:
                return _agent_turn(
                    agent_res,
                    route_decision=RouteLabel.MULTI_STEP_RETRIEVAL.value,
                    route_confidence=route_confidence,
                    route_reason=f"{route_reason} → RAG không đủ căn cứ, chuyển Agent",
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

    status = getattr(result, "status", None)
    return TurnAnswer(
        result.answer,
        RAG_REASON_SOURCE.get(result.reason, AnswerSource.UNAVAILABLE),
        result.handover,
        result.confidence,
        citations=result.citations,
        route_decision=route_decision,
        route_confidence=route_confidence,
        route_reason=route_reason or "Truy vấn tri thức quy chế (Standard RAG)",
        status=status if isinstance(status, str) else "",
        points=_list(getattr(result, "points", None)),
        documents=_list(getattr(result, "documents", None)),
        notices=_list(getattr(result, "notices", None)),
    )


async def _find_documents(
    db: AsyncSession, provider: EmbeddingProvider, question: str
) -> list[dict[str, Any]]:
    try:
        cards = await find_documents(
            db,
            provider,
            question,
            min_similarity=settings.rag_min_similarity,
            default_cohort=settings.rag_default_cohort,
            new_cohort=settings.rag_new_cohort,
            mode=settings.rag_retrieval_mode,
            vector_weight=settings.rag_vector_weight,
            vector_unaccented=settings.rag_vector_unaccented,
        )
    except EmbeddingError:
        logger.warning("Document search failed: embedding unavailable")
        return []
    return [card.as_dict() for card in cards]


def _agent_turn(
    agent_res: Any, *, route_decision: str, route_confidence: float, route_reason: str
) -> TurnAnswer:
    return TurnAnswer(
        answer=agent_res.answer,
        source=AnswerSource.HANDOVER if agent_res.handover else AnswerSource.AGENT,
        handover=agent_res.handover,
        confidence=agent_res.confidence,
        citations=agent_res.citations,
        route_decision=route_decision,
        route_confidence=route_confidence,
        route_reason=route_reason,
        tool_calls=agent_res.tool_calls,
        prompt_tokens=agent_res.prompt_tokens,
        completion_tokens=agent_res.completion_tokens,
        total_tokens=agent_res.total_tokens,
        latency_ms=agent_res.latency_ms,
    )


# --- configured models ---------------------------------------------------------------------------

# Remember which chat models are over quota across requests (like the VLM pool of the worker):
# one pool for the answers (OpenAI and Gemini), one for the agent's tool calls (OpenAI only).
_pools: dict[str, ModelPool] = {}


def models_configured() -> bool:
    """An answer model with its key (OpenAI or Gemini); BGE-M3 needs neither."""
    return bool(settings.chat_models)


def _pool_of(name: str, models: list[str]) -> ModelPool:
    pool = _pools.get(name)
    if pool is None or list(pool.models) != models:
        pool = _pools[name] = ModelPool(models)
    return pool


def _pool() -> ModelPool:
    return _pool_of("answer", settings.chat_models)


def _agent_pool() -> ModelPool | None:
    return _pool_of("agent", settings.openai_models) if settings.openai_models else None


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
    openai = (
        OpenAIChat(
            settings.openai_api_key,
            base_url=settings.openai_api_base,
            timeout=settings.openai_timeout_seconds,
        )
        if settings.openai_models
        else None
    )
    gemini = (
        GeminiClient(
            settings.gemini_api_key or "",
            base_url=settings.gemini_api_base,
            timeout=settings.gemini_chat_timeout_seconds,
        )
        if settings.gemini_chat_model_list
        else None
    )
    agent_pool = _agent_pool()
    try:
        async with ChatModels(openai, gemini) as models:
            answer = await answer_turn(
                db,
                provider,
                models.generate_json,
                _pool(),
                message,
                user_id=user_id,
                history=history,
                top_k=settings.rag_top_k,
                min_similarity=settings.rag_min_similarity,
                faq_min_similarity=settings.faq_min_similarity,
                filters=filters,
                # The agent calls tools, which only the OpenAI models do here.
                llm=openai if agent_pool is not None else None,
                profile=profile,
                agent_pool=agent_pool,
            )
            # Every model call of the turn (the agent's tool calls go through `openai` too).
            answer.prompt_tokens = models.total_prompt_tokens
            answer.completion_tokens = models.total_completion_tokens
            answer.total_tokens = models.total_tokens
            answer.latency_ms = models.total_latency_ms
            return answer
    finally:
        await provider.aclose()
