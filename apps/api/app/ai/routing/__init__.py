"""Router package for Admission X AI academic query classification."""

from app.ai.routing.rules import RouteDecision, RouteLabel, classify_route

__all__ = ["RouteDecision", "RouteLabel", "classify_route"]
