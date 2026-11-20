"""Academic ReAct Agent module (PLAN.md §Giai đoạn 2)."""

from app.ai.agents.academic.agent import (
    AGENT_SYSTEM_PROMPT,
    AgentResult,
    EvidenceNotebook,
    run_academic_agent,
)

__all__ = [
    "AGENT_SYSTEM_PROMPT",
    "AgentResult",
    "EvidenceNotebook",
    "run_academic_agent",
]
