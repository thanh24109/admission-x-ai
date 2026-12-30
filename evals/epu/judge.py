"""LLM judge of the EPU benchmark: is the answer right, against the expected one?

Number matching misjudges wordings ("ba tháng" / "3 tháng") and extra details of the expected
answer, so each answer to an answerable question also gets a verdict from a stronger model than
the ones being compared:

    correct 1 · partial 0.5 (right but an essential part is missing) · wrong 0

The judge sees the question, the expected answer and the verbatim phrase of the regulation that
supports it, never which configuration answered. Questions that should not be answered (greeting,
refusal, asking back) are not judged: `outcome_ok` scores them.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from app.ai.llm.openai_chat import OpenAIChat
from app.core.config import settings

JUDGE_MODEL = "gpt-4.1"
SCORES = {"correct": 1.0, "partial": 0.5, "wrong": 0.0}

PROMPT = """Bạn chấm câu trả lời của trợ lý học vụ. Bạn có câu hỏi của sinh viên, đáp án mẫu (viết \
tắt), trích văn bản làm căn cứ và câu trả lời cần chấm. Chấm theo nghĩa, không theo câu chữ:
- correct: trả lời đúng và đủ điều sinh viên hỏi, không mâu thuẫn với đáp án mẫu. Đáp án mẫu có thể \
kèm chi tiết phụ mà câu hỏi không hỏi: thiếu chi tiết phụ vẫn là correct. Thêm thông tin khác không \
mâu thuẫn vẫn là correct.
- partial: đúng hướng nhưng thiếu một phần chính của điều được hỏi (thiếu mức, thiếu trường hợp, \
thiếu một vế).
- wrong: sai, mâu thuẫn với đáp án, trả lời chung chung không có nội dung được hỏi, hoặc không trả lời.
Viết reason một câu ngắn trước, rồi chọn verdict."""

SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["reason", "verdict"],
    "properties": {
        "reason": {"type": "string"},
        "verdict": {"type": "string", "enum": list(SCORES)},
    },
}


def judged(case: dict[str, Any]) -> bool:
    return "answer" in case["expect"] and bool(case["expected_answer"])


async def judge_cases(
    cases: list[dict[str, Any]],
    evidence: dict[str, list[str]],
    *,
    model: str = JUDGE_MODEL,
    concurrency: int = 12,
) -> None:
    """Adds `verdict` and `verdict_reason` to every judged case, in place."""
    semaphore = asyncio.Semaphore(concurrency)
    async with OpenAIChat(
        settings.openai_api_key, base_url=settings.openai_api_base, timeout=60
    ) as client:

        async def one(case: dict[str, Any]) -> None:
            if case["outcome"] != "answer":  # nothing answered: no call needed
                case["verdict"], case["verdict_reason"] = (
                    "wrong",
                    f"Không trả lời ({case['outcome']})",
                )
                return
            quotes = (
                "\n".join(f"- {q}" for q in evidence.get(case["id"], []))
                or "- (không có)"
            )
            async with semaphore:
                reply = await client.generate_json(
                    model,
                    system=PROMPT,
                    user=(
                        f"CÂU HỎI: {case['question']}\nĐÁP ÁN MẪU: {case['expected_answer']}\n"
                        f"TRÍCH VĂN BẢN:\n{quotes}\n\nCÂU TRẢ LỜI CẦN CHẤM:\n{case['answer']}"
                    ),
                    schema=SCHEMA,
                    name="verdict",
                )
            data = json.loads(reply)
            case["verdict"], case["verdict_reason"] = data["verdict"], data["reason"]

        await asyncio.gather(*(one(case) for case in cases if judged(case)))


def score(cases: list[dict[str, Any]]) -> float | None:
    values = [SCORES[c["verdict"]] for c in cases if c.get("verdict")]
    return round(sum(values) / len(values), 3) if values else None
