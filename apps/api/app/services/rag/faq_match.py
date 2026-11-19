"""Step 3 of the question pipeline: decide whether a published FAQ really answers the question.

`faq_service.semantic_candidates` returns the closest FAQs by embedding, but similarity cannot
tell "...loại giỏi?" from "...loại xuất sắc?" (one word apart, scored like a paraphrase) and
scores colloquial wording low. So the model reads the candidates' answers and picks the one that
answers the question, or none. It only chooses: the FAQ answer is returned verbatim.
"""

from __future__ import annotations

import json
import logging

from app.ai.vlm.pool import AllModelsBusy, ModelPool, NoUsableModel, VlmError
from app.services.rag.prompts import FAQ_CHOICE_PROMPT, FAQ_CHOICE_SCHEMA

logger = logging.getLogger(__name__)


async def choose_faq(
    generate, pool: ModelPool, asked: str, candidates: list[tuple[str, str]]
) -> int | None:
    """Index of the (question, answer) that really answers `asked`; None if none or unknown."""
    blocks = [
        f"[{i}] Câu hỏi: {question}\nCâu trả lời: {answer}"
        for i, (question, answer) in enumerate(candidates, start=1)
    ]
    try:
        reply = await pool.generate(
            lambda model: generate(
                model,
                system=FAQ_CHOICE_PROMPT,
                user="CÁC MỤC:\n\n" + "\n\n".join(blocks) + f"\n\nNGƯỜI DÙNG HỎI: {asked}",
                schema=FAQ_CHOICE_SCHEMA,
                name="faq_choice",
            )
        )
        choice = json.loads(reply.text).get("choice")
    except (AllModelsBusy, NoUsableModel, VlmError, ValueError) as exc:
        logger.warning("FAQ check failed: %s", getattr(exc, "code", type(exc).__name__))
        return None
    if isinstance(choice, int) and not isinstance(choice, bool) and 1 <= choice <= len(candidates):
        return choice - 1
    return None
