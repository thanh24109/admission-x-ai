"""Unit tests for the rule-based router (apps/api/app/ai/routing/rules.py)."""

from app.ai.routing.rules import RouteDecision, RouteLabel, classify_route


def test_classify_simple_retrieval() -> None:
    cases = [
        "Mỗi học kỳ chính sinh viên được đăng ký tối thiểu và tối đa bao nhiêu tín chỉ?",
        "Học kỳ hè em được đăng ký tối đa bao nhiêu tín chỉ?",
        "Thời gian học tối đa của chương trình kỹ sư là bao lâu?",
        "Một học kỳ chính có bao nhiêu tuần học?",
        "Rút học phần trong 2 tuần đầu học kỳ thì có được hoàn học phí không?",
        "Thời gian nộp đơn phúc khảo bài thi kết thúc học phần là bao lâu?",
    ]
    for q in cases:
        decision = classify_route(q)
        assert isinstance(decision, RouteDecision)
        assert decision.label == RouteLabel.SIMPLE_RETRIEVAL, f"Failed for '{q}', got {decision.label}"
        assert decision.confidence >= 0.8


def test_classify_multi_step_retrieval() -> None:
    cases = [
        "Em đang bị cảnh báo học vụ thì học kỳ tới được đăng ký tối đa bao nhiêu tín chỉ và có được xét học bổng không?",
        "Em có điểm trung bình học kỳ 3,7 và điểm rèn luyện 85 thì được học bổng loại gì?",
        "Học bổng loại giỏi năm học 2026–2027 được bao nhiêu tiền một học kỳ?",
        "Học bổng loại xuất sắc năm học 2026–2027 là bao nhiêu tiền mỗi học kỳ?",
        "Em bị khiển trách trong học kỳ này thì điểm rèn luyện được xếp tối đa loại gì và có được học bổng không?",
        "So sánh điều kiện xét học bổng khuyến khích giữa loại xuất sắc và loại giỏi?",
        "Sinh viên vừa bị kỷ luật vừa có điểm rèn luyện cao thì xếp loại như thế nào?",
    ]
    for q in cases:
        decision = classify_route(q)
        assert isinstance(decision, RouteDecision)
        assert decision.label == RouteLabel.MULTI_STEP_RETRIEVAL, f"Failed for '{q}', got {decision.label}"
        assert decision.confidence >= 0.8


def test_classify_out_of_scope() -> None:
    cases = [
        "Dự báo thời tiết Hà Nội hôm nay mưa hay nắng?",
        "Viết cho tôi một bài thơ về mùa thu",
        "Giá vàng hôm nay bao nhiêu một lượng?",
        "Hướng dẫn cách nấu món phở bò truyền thống",
        "Kết quả bóng đá ngoại hạng anh đêm qua thế nào?",
        "Cho tôi biết tử vi cung bọ cạp ngày mai",
        "Mua điện thoại iPhone 16 ở đâu giá rẻ?",
    ]
    for q in cases:
        decision = classify_route(q)
        assert isinstance(decision, RouteDecision)
        assert decision.label == RouteLabel.OUT_OF_SCOPE, f"Failed for '{q}', got {decision.label}"
        assert decision.confidence >= 0.9


def test_classify_uncertain() -> None:
    cases = [
        "",
        "   ",
        "a",
        "??",
        "điểm",
    ]
    for q in cases:
        decision = classify_route(q)
        assert isinstance(decision, RouteDecision)
        assert decision.label == RouteLabel.UNCERTAIN, f"Failed for '{q}', got {decision.label}"
        assert decision.confidence >= 0.9
