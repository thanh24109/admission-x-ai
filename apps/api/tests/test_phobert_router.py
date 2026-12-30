"""Unit tests for PhoBERT Router and Dispatcher (Step B3.4).

Verifies:
- Router readiness checks when weights missing.
- Zero-downtime fallback from PhoBERT to Rules when checkpoint is absent.
- Confidence threshold gating (< 0.75 -> UNCERTAIN).
- High confidence classification (>= 0.75 -> predicted label).
- Exception resilience in dispatcher.
"""

from __future__ import annotations

from unittest.mock import MagicMock, patch

from app.ai.routing.dispatcher import route_academic_query
from app.ai.routing.phobert import PhoBERTRouter
from app.ai.routing.rules import RouteLabel
from app.core.config import settings


def test_phobert_router_not_ready_when_files_missing(tmp_path):
    router = PhoBERTRouter(model_dir=tmp_path / "non_existent_model")
    assert not router.is_ready()


def test_dispatcher_phobert_fallback_when_weights_missing(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "router_mode", "phobert")
    monkeypatch.setattr(settings, "phobert_model_path", str(tmp_path / "no_model"))
    # The router is cached per process: an earlier test may have loaded the real weights.
    monkeypatch.setattr("app.ai.routing.phobert._ROUTER_INSTANCE", None)

    # Test out_of_scope query
    decision = route_academic_query("Thời tiết Hà Nội hôm nay thế nào?")
    assert decision.label == RouteLabel.OUT_OF_SCOPE
    assert "fallback to rules" in decision.reason

    # Test multi-step query
    decision_multi = route_academic_query(
        "Nếu bị cảnh báo học tập thì có được xét học bổng khuyến khích không?"
    )
    assert decision_multi.label == RouteLabel.MULTI_STEP_RETRIEVAL
    assert "fallback to rules" in decision_multi.reason


def test_dispatcher_mode_off(monkeypatch):
    monkeypatch.setattr(settings, "router_mode", "off")
    decision = route_academic_query("Viết cho tôi một đoạn code Python")
    assert decision.label == RouteLabel.SIMPLE_RETRIEVAL
    assert decision.confidence == 1.0
    assert "Router tắt" in decision.reason


def test_dispatcher_mode_rules(monkeypatch):
    monkeypatch.setattr(settings, "router_mode", "rules")
    decision = route_academic_query("Thời tiết hôm nay thế nào?")
    assert decision.label == RouteLabel.OUT_OF_SCOPE


def test_phobert_router_threshold_uncertain():
    router = PhoBERTRouter(threshold=0.75)
    # Mock predict_proba to return low confidence (highest = 0.50 < 0.75)
    mock_probs = {
        "simple_retrieval": 0.50,
        "multi_step_retrieval": 0.30,
        "out_of_scope": 0.20,
    }
    with patch.object(router, "predict_proba", return_value=mock_probs):
        decision = router.classify("câu hỏi ngắn")
        assert decision.label == RouteLabel.UNCERTAIN
        assert decision.confidence == 0.50
        assert "độ tự tin 0.50 < ngưỡng 0.75" in decision.reason


def test_phobert_router_high_confidence():
    router = PhoBERTRouter(threshold=0.75)
    mock_probs = {
        "simple_retrieval": 0.10,
        "multi_step_retrieval": 0.88,
        "out_of_scope": 0.02,
    }
    with patch.object(router, "predict_proba", return_value=mock_probs):
        decision = router.classify("học cùng lúc hai chương trình đào tạo song bằng")
        assert decision.label == RouteLabel.MULTI_STEP_RETRIEVAL
        assert decision.confidence == 0.88
        assert "nhãn 'multi_step_retrieval'" in decision.reason


def test_dispatcher_catches_inference_exception_and_falls_back(monkeypatch):
    monkeypatch.setattr(settings, "router_mode", "phobert")

    mock_router = MagicMock()
    mock_router.is_ready.return_value = True
    mock_router.classify.side_effect = RuntimeError("Simulated CUDA/ONNX runtime crash")

    with patch("app.ai.routing.dispatcher.get_phobert_router", return_value=mock_router):
        decision = route_academic_query("Thời tiết hôm nay?")
        assert decision.label == RouteLabel.OUT_OF_SCOPE
        assert "PhoBERT error fallback to rules" in decision.reason
