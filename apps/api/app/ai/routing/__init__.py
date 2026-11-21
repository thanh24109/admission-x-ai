"""Router package for Admission X AI academic query classification."""

from app.ai.routing.dispatcher import route_academic_query
from app.ai.routing.phobert import PhoBERTRouter, get_phobert_router
from app.ai.routing.rules import RouteDecision, RouteLabel, classify_route

__all__ = [
    "PhoBERTRouter",
    "RouteDecision",
    "RouteLabel",
    "classify_route",
    "get_phobert_router",
    "route_academic_query",
]
