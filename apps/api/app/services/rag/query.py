"""Step 2 of the question pipeline: rewrite a follow-up as a standalone question.

"thế loại giỏi thì sao?" means nothing to retrieval on its own; with the earlier messages the
model rewrites it as "Điều kiện học bổng loại giỏi là gì?". When the model cannot be reached the
message is used as it is: the turn continues, only less precisely.
"""

from __future__ import annotations

import json
import logging

from app.ai.vlm.pool import AllModelsBusy, ModelPool, NoUsableModel, VlmError
from app.services.rag.prompts import CONDENSE_PROMPT, CONDENSE_SCHEMA, HISTORY_CHARS

logger = logging.getLogger(__name__)


async def condense_question(
    generate, pool: ModelPool, history: list[tuple[str, str]], message: str
) -> str:
    """`history`: earlier (role, text) pairs, oldest first. Returns the standalone question."""
    lines = [
        f"{'Người dùng' if role == 'user' else 'Trợ lý'}: {content[:HISTORY_CHARS]}"
        for role, content in history
    ]
    user = "CÁC TIN TRƯỚC:\n" + "\n".join(lines) + f"\n\nCÂU HỎI MỚI NHẤT: {message}"
    try:
        reply = await pool.generate(
            lambda model: generate(
                model,
                system=CONDENSE_PROMPT,
                user=user,
                schema=CONDENSE_SCHEMA,
                name="standalone_question",
            )
        )
        question = str(json.loads(reply.text).get("question") or "").strip()
    except (AllModelsBusy, NoUsableModel, VlmError, ValueError) as exc:
        logger.warning("Question rewrite failed: %s", getattr(exc, "code", type(exc).__name__))
        return message
    return question or message
