"""Rule-based Router for academic affairs query classification (Step B1.3).

Classifies Vietnamese queries into four canonical labels:
- simple_retrieval: single-fact/single-policy lookups handled via Standard RAG / FAQ.
- multi_step_retrieval: cross-regulation, comparative, or conditional queries requiring Agent.
- out_of_scope: non-academic queries (weather, chit-chat, programming, entertainment).
- uncertain: excessively brief, unparseable, or ambiguous inputs requiring clarification.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from enum import StrEnum
from typing import Final


class RouteLabel(StrEnum):
    SIMPLE_RETRIEVAL = "simple_retrieval"
    MULTI_STEP_RETRIEVAL = "multi_step_retrieval"
    OUT_OF_SCOPE = "out_of_scope"
    UNCERTAIN = "uncertain"


@dataclass(frozen=True)
class RouteDecision:
    label: RouteLabel
    confidence: float
    reason: str


# Patterns indicating out-of-scope non-academic intent
_OUT_OF_SCOPE_PATTERNS: Final[tuple[re.Pattern[str], ...]] = (
    re.compile(
        r"\b(thời tiết|dự báo thời tiết|nhiệt độ hôm nay|mưa hay nắng)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(viết (?:cho tôi )?(?:một )?(?:bài )?(?:thơ|văn|truyện|code|đoạn code)|lập trình (?:python|c\+\+|java)|sửa lỗi code)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(giá vàng|giá xăng|chứng khoán|cổ phiếu|tiền ảo|bitcoin|crypto|đầu tư bất động sản)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(nấu ăn|món ngon|công thức nấu|cách nấu|món ăn|nấu món|tập gym|giảm cân|thực đơn ăn kiêng)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(bóng đá|ngoại hạng anh|world cup|euro|ca sĩ|diễn viên|showbiz|phim chiếu rạp)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(kể chuyện cười|kể chuyện ma|bói toán|tử vi|cung hoàng đạo|bói bài tarrot)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(mua điện thoại|iphone 1[4-9]|laptop gaming|săn sale shopee|mã giảm giá lazada)\b",
        re.IGNORECASE,
    ),
)

# Comparison patterns across regulations or categories
_COMPARISON_PATTERNS: Final[tuple[re.Pattern[str], ...]] = (
    re.compile(r"\b(so sánh|khác nhau(?: như thế nào)? giữa|điểm khác biệt giữa)\b", re.IGNORECASE),
    re.compile(r"\b(cao hơn hay thấp hơn|mức nào cao hơn|mức nào thấp hơn)\b", re.IGNORECASE),
    re.compile(r"\b(nên chọn|ưu điểm và nhược điểm)\b", re.IGNORECASE),
)

# Multi-step conjunctions (asking 2 distinct questions in 1 sentence or conditional queries)
_CONJUNCTION_PATTERNS: Final[tuple[re.Pattern[str], ...]] = (
    re.compile(
        r"\b(?:nếu|khi)\b.+\b(?:thì\s+có\s+được|có\s+được|được\s+(?:hưởng|xét|cấp)|bị|phải\s+làm)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bvà\s+(?:có\s+được|được\s+(?:hưởng|xét|cấp)|bị|phải\s+làm|cần\s+điều\s+kiện)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bđồng thời\s+(?:có|được|bị|phải)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bvừa\b.+\bvừa\b",
        re.IGNORECASE,
    ),
)

# Calculation requiring multiple rules (e.g. scholarship rate * tuition fee)
_CALCULATION_PATTERNS: Final[tuple[re.Pattern[str], ...]] = (
    re.compile(
        r"\b(học bổng).+(bao nhiêu tiền|tổng cộng bao nhiêu|được bao nhiêu tiền)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(bao nhiêu tiền).+(học bổng)\b",
        re.IGNORECASE,
    ),
)

# Topic identifiers for cross-regulation co-occurrence detection
_TOPIC_DISCIPLINE: Final[re.Pattern[str]] = re.compile(
    r"\b(cảnh báo học vụ|cảnh báo học tập|cảnh cáo học vụ|cảnh cáo học tập|buộc thôi học|khiển trách|kỷ luật|đình chỉ|điểm f|nợ môn|nợ học phần|nợ tín chỉ|học lại)\b",
    re.IGNORECASE,
)
_TOPIC_SCHOLARSHIP: Final[re.Pattern[str]] = re.compile(
    r"\b(học bổng|khuyến khích học tập|trợ cấp xã hội|miễn giảm học phí|khen thưởng)\b",
    re.IGNORECASE,
)
_TOPIC_CREDIT_REGISTRATION: Final[re.Pattern[str]] = re.compile(
    r"\b(đăng ký (?:tối đa|tối thiểu|học phần|tín chỉ)|rút bớt học phần|học vượt|hạn mức tín chỉ)\b",
    re.IGNORECASE,
)
_TOPIC_CONDUCT_SCORE: Final[re.Pattern[str]] = re.compile(
    r"\b(điểm rèn luyện|xếp loại rèn luyện|đánh giá rèn luyện|rèn luyện \d+)\b",
    re.IGNORECASE,
)
_TOPIC_GRADUATION: Final[re.Pattern[str]] = re.compile(
    r"\b(xét tốt nghiệp|công nhận tốt nghiệp|đồ án tốt nghiệp|khóa luận tốt nghiệp|chuẩn đầu ra)\b",
    re.IGNORECASE,
)
_TOPIC_GPA: Final[re.Pattern[str]] = re.compile(
    r"\b(điểm trung bình|gpa|điểm chữ|thang điểm 4|xếp loại học lực)\b",
    re.IGNORECASE,
)
_TOPIC_ABSENCE_EXAM: Final[re.Pattern[str]] = re.compile(
    r"\b(hoãn thi|vắng thi|thi bù|bảo lưu điểm|điểm i)\b",
    re.IGNORECASE,
)

_TOPICS: Final[tuple[re.Pattern[str], ...]] = (
    _TOPIC_DISCIPLINE,
    _TOPIC_SCHOLARSHIP,
    _TOPIC_CREDIT_REGISTRATION,
    _TOPIC_CONDUCT_SCORE,
    _TOPIC_GRADUATION,
    _TOPIC_GPA,
    _TOPIC_ABSENCE_EXAM,
)


def is_explicit_out_of_scope(question: str) -> bool:
    """Checks if the query explicitly matches unambiguous out-of-scope patterns."""
    return any(pattern.search(question) for pattern in _OUT_OF_SCOPE_PATTERNS)


def classify_route(question: str) -> RouteDecision:
    """Classify user query into one of the 4 routing labels using deterministic rules.

    Args:
        question: Cleaned query text (or condensed question).

    Returns:
        RouteDecision with selected label, confidence score, and human-readable reason.
    """
    raw = question.strip()
    if not raw:
        return RouteDecision(
            label=RouteLabel.UNCERTAIN,
            confidence=1.0,
            reason="Câu hỏi rỗng hoặc chỉ chứa khoảng trắng.",
        )

    words = re.findall(r"\w+", raw, re.UNICODE)
    if len(words) < 2 and len(raw) < 5:
        return RouteDecision(
            label=RouteLabel.UNCERTAIN,
            confidence=0.95,
            reason="Câu hỏi quá ngắn hoặc không rõ ý nghĩa (dưới 2 từ).",
        )

    # 1. Out of scope detection
    for pattern in _OUT_OF_SCOPE_PATTERNS:
        match = pattern.search(raw)
        if match:
            return RouteDecision(
                label=RouteLabel.OUT_OF_SCOPE,
                confidence=0.95,
                reason=f"Chứa chủ đề nằm ngoài phạm vi học vụ: '{match.group(0)}'.",
            )

    # 2. Multi-step: Calculation cross-matching
    for pattern in _CALCULATION_PATTERNS:
        if pattern.search(raw):
            return RouteDecision(
                label=RouteLabel.MULTI_STEP_RETRIEVAL,
                confidence=0.90,
                reason="Yêu cầu tính toán kết hợp định mức và đơn vị tiền tệ/học phí.",
            )

    # 3. Multi-step: Comparisons across items
    for pattern in _COMPARISON_PATTERNS:
        match = pattern.search(raw)
        if match:
            return RouteDecision(
                label=RouteLabel.MULTI_STEP_RETRIEVAL,
                confidence=0.90,
                reason=f"Yêu cầu so sánh, đối chiếu đa chiều: '{match.group(0)}'.",
            )

    # 4. Multi-step: Conjunction of two questions in one
    for pattern in _CONJUNCTION_PATTERNS:
        match = pattern.search(raw)
        if match:
            return RouteDecision(
                label=RouteLabel.MULTI_STEP_RETRIEVAL,
                confidence=0.88,
                reason=f"Mệnh đề liên từ kết hợp nhiều câu hỏi: '{match.group(0)}'.",
            )

    # 5. Multi-step: Cross-regulation topic co-occurrence
    matched_topics = sum(1 for topic in _TOPICS if topic.search(raw))
    if matched_topics >= 2:
        return RouteDecision(
            label=RouteLabel.MULTI_STEP_RETRIEVAL,
            confidence=0.85,
            reason=f"Câu hỏi kết hợp {matched_topics} chủ đề quy chế học vụ độc lập.",
        )

    # 6. Default to simple_retrieval
    return RouteDecision(
        label=RouteLabel.SIMPLE_RETRIEVAL,
        confidence=0.85,
        reason="Tra cứu một điều khoản hoặc định nghĩa học vụ đơn lẻ.",
    )
