"""Intent recognition for the academic chat (docs/intent/DESIGN.md).

    registry.yaml + glossary.yaml  the catalogue (runtime configuration)
    registry.py                    loads and checks it
    frame.py                       IntentFrame, UserProfile, post-check (build_frame)
    nlu.py                         understand(): one model call → IntentFrame
    rules.py                       keyword fallback when the model is unavailable
    policy.py                      decide(): IntentFrame → Action

Pure apart from the model call `nlu.understand` makes through the generate function it is given.
"""

from app.ai.intents.frame import IntentFrame, IntentKind, UserProfile
from app.ai.intents.nlu import understand
from app.ai.intents.policy import Action, ActionType, asked_for_slots, decide, slot_question
from app.ai.intents.registry import IntentRegistry, IntentRegistryError, get_registry, load_registry
from app.ai.intents.rules import classify_by_rules

__all__ = [
    "Action",
    "ActionType",
    "IntentFrame",
    "IntentKind",
    "IntentRegistry",
    "IntentRegistryError",
    "UserProfile",
    "asked_for_slots",
    "classify_by_rules",
    "decide",
    "get_registry",
    "load_registry",
    "slot_question",
    "understand",
]
