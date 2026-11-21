"""Unified Router Dispatcher with Graceful Fallback (Step B3.3).

Coordinates routing between:
- off: Standard RAG bypass
- rules: Rule-based regex & heuristic router
- phobert: PhoBERT ONNX classifier with automatic zero-downtime fallback to rules
"""

from __future__ import annotations

import logging

from app.ai.routing.phobert import get_phobert_router
from app.ai.routing.rules import RouteDecision, RouteLabel, classify_route
from app.core.config import settings

logger = logging.getLogger("router_dispatcher")


def route_academic_query(question: str) -> RouteDecision:
    """Dispatches query routing according to configured ROUTER_MODE with fail-safe fallback."""
    mode = settings.router_mode.lower()

    if mode == "off":
        return RouteDecision(
            label=RouteLabel.SIMPLE_RETRIEVAL,
            confidence=1.0,
            reason="Router tắt (mặc định Standard RAG)",
        )

    if mode == "rules":
        return classify_route(question)

    if mode == "phobert":
        router = get_phobert_router()
        if not router.is_ready():
            logger.warning(
                "PhoBERT model checkpoint not found at '%s' or dependencies missing; "
                "gracefully falling back to Rule-based Router",
                settings.phobert_model_path,
            )
            fallback_decision = classify_route(question)
            return RouteDecision(
                label=fallback_decision.label,
                confidence=fallback_decision.confidence,
                reason=f"{fallback_decision.reason} (PhoBERT fallback to rules)",
            )

        try:
            return router.classify(question)
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "PhoBERT inference error (%s); gracefully falling back to Rule-based Router",
                exc,
            )
            fallback_decision = classify_route(question)
            return RouteDecision(
                label=fallback_decision.label,
                confidence=fallback_decision.confidence,
                reason=f"{fallback_decision.reason} (PhoBERT error fallback to rules)",
            )

    # Unknown mode fallback
    logger.warning("Unknown router_mode '%s'; defaulting to Rule-based Router", mode)
    return classify_route(question)
