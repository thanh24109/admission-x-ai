"""R3 of docs/rag-epu/PLAN.md: quote check, answer statuses, notices, models (no DB, no model)."""

from __future__ import annotations

import json
import uuid
from unittest.mock import AsyncMock, patch

import pytest

from app.ai.llm.chat_models import ChatModels, gemini_schema, is_gemini
from app.ai.vlm.pool import AllModelsBusy, ModelPool
from app.core.config import Settings
from app.services.rag import generation
from app.services.rag.citations import answer_text, quote_citations, short_name
from app.services.rag.documents import rank_documents, wants_document
from app.services.rag.prompts import (
    ANSWER_SCHEMA,
    DOCUMENTS_ANSWER,
    HANDOVER_ANSWER,
    PASSAGES_ONLY_ANSWER,
    PERSONAL_ANSWER,
)
from app.services.rag.quote_check import (
    check_points,
    drop_list_numbers,
    find_quote,
    numbers_in,
)
from app.services.rag.retrieval import Retrieval, Source

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


HEADER = (
    "Quy chế đào tạo trình độ đại học (số 1835/QĐ-ĐHĐL)\n"
    "[Lưu ý hiệu lực: Đang áp dụng cho khóa D16 đến D21.]\n"
    "Chương III > Điều 24. Cảnh báo học tập"
)
WARNING = (
    f"{HEADER}\n\n"
    "1. Cảnh báo học tập được thực hiện theo từng học kỳ chính.\n"
    "2. Sinh viên bị cảnh báo khi điểm trung bình học kỳ đạt dưới 0,8 đối với học kỳ đầu "
    "của khóa học, dưới 1,0 đối với các học kỳ tiếp theo."
)
TABLE = (
    "Mức thu học phí năm học 2026-2027\n\n"
    "| Ngành | Đơn giá |\n| Kỹ thuật điện | 520.000 đồng/tín chỉ |\n| Kinh tế | 480.000 đồng/tín chỉ |"
)


def _source(content: str, **extra) -> Source:
    defaults = {
        "chunk_id": uuid.uuid4(),
        "document_id": uuid.uuid4(),
        "title": "Quy chế đào tạo trình độ đại học",
        "heading_path": "Chương III › Điều 24. Cảnh báo học tập",
        "content": content,
        "pages": [34, 35],
        "similarity": 0.7,
        "doc_code": "qd-1835",
        "issuing_number": "1835/QĐ-ĐHĐL",
    }
    return Source(**{**defaults, **extra})


# --- quote check -----------------------------------------------------------------------------------


def test_quotes_are_found_ignoring_accents_case_and_punctuation() -> None:
    assert find_quote("diem trung binh hoc ky dat duoi 0,8", WARNING) == (
        "điểm trung bình học kỳ đạt dưới 0,8"
    )
    assert find_quote("Cảnh báo học tập ... theo từng học kỳ chính", WARNING) == (
        "Cảnh báo học tập … theo từng học kỳ chính"
    )
    assert find_quote("sinh viên được miễn học phí toàn khóa", WARNING) is None
    # Pieces of one table row, in order.
    assert find_quote("Kỹ thuật điện | 520.000 đồng/tín chỉ", TABLE) is not None
    # As in crawldataepu, pieces may come from different rows: the number check catches that.


def test_numbers_and_list_numbering() -> None:
    assert numbers_in("1.500.000 đồng, 3,5 điểm, khóa D18") == {1500000.0, 3.5}
    assert numbers_in("ba học kỳ", with_words=True) == {3.0}
    assert drop_list_numbers("1. Vào cổng 2. Chọn mục") == "Vào cổng Chọn mục"


def test_check_keeps_true_points_and_explains_the_wrong_ones() -> None:
    passages = [WARNING, TABLE]
    raw = [
        {
            "text": "Bị cảnh báo khi điểm trung bình học kỳ dưới 0,8 ở học kỳ đầu.",
            "quotes": [{"passage": 1, "quote": "điểm trung bình học kỳ đạt dưới 0,8"}],
        },
        {
            "text": "Ngành Kỹ thuật điện đóng 600.000 đồng một tín chỉ.",
            "quotes": [{"passage": 2, "quote": "Kỹ thuật điện | 520.000 đồng/tín chỉ"}],
        },
        {"text": "Có thể xin miễn cảnh báo.", "quotes": [{"passage": 1, "quote": "xin miễn"}]},
    ]
    good, errors = check_points(raw, passages, "Khi nào bị cảnh báo học tập?")
    assert [p.text for p in good] == [raw[0]["text"]]
    assert good[0].evidence[0].quote == "điểm trung bình học kỳ đạt dưới 0,8"
    assert any("600000" in e for e in errors)
    assert any("không có trích dẫn hợp lệ" in e for e in errors)


def test_check_finds_a_long_quote_under_the_wrong_passage_number() -> None:
    raw = [
        {
            "text": "Cảnh báo theo từng học kỳ chính.",
            "quotes": [{"passage": 2, "quote": "Cảnh báo học tập được thực hiện theo từng học kỳ"}],
        }
    ]
    good, errors = check_points(raw, [TABLE, WARNING], "cảnh báo")
    assert errors == []
    assert good[0].evidence[0].passage == 2


def test_header_numbers_and_question_numbers_are_allowed() -> None:
    raw = [
        {
            "text": "Theo Quyết định 1835, đây là Điều 24 cho khóa D18 năm 2026.",
            "quotes": [{"passage": 1, "quote": "Cảnh báo học tập được thực hiện"}],
        }
    ]
    good, errors = check_points(raw, [WARNING], "năm 2026 thì sao")
    assert errors == [] and len(good) == 1


# --- citations -------------------------------------------------------------------------------------


def test_citations_are_numbered_by_first_use() -> None:
    sources = [_source(WARNING), _source(TABLE, issuing_number=None, doc_code=None)]
    raw = [
        {
            "text": "Một.",
            "quotes": [{"passage": 2, "quote": "Kỹ thuật điện | 520.000 đồng/tín chỉ"}],
        },
        {"text": "Hai.", "quotes": [{"passage": 1, "quote": "theo từng học kỳ chính"}]},
    ]
    good, _ = check_points(raw, [s.content for s in sources], "")
    citations, points = quote_citations(good, sources)
    assert [c["number"] for c in citations] == [1, 2]
    assert citations[1]["short_name"] == "QĐ 1835"
    assert citations[1]["page"] == "Trang 34–35"
    assert citations[1]["excerpt"].startswith("1. Cảnh báo")  # header left out
    assert citations[1]["document_id"] == str(sources[0].document_id)
    assert "url" not in citations[1]  # files are signed on demand, never saved
    assert answer_text(points) == "- Một. [1]\n- Hai. [2]"
    assert short_name(_source("x", issuing_number="98/HD-ĐHĐL")) == "HD 98"


# --- documents -------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("message", "expected"),
    [
        ("Cho em xin mẫu đơn xin thôi học", True),
        ("file quy che dao tao", True),
        ("Quyết định 1835", True),
        ("Mẫu đơn xin thôi học nộp ở đâu?", False),
        ("Điều kiện bị cảnh báo học tập là gì?", False),
    ],
)
def test_wants_document(message: str, expected: bool) -> None:
    assert wants_document(message) is expected


def test_documents_are_ranked_by_description_and_chunks() -> None:
    class Row:
        def __init__(self, title, doc_type, validity="in_force"):
            self.id = uuid.uuid4()
            self.title, self.doc_type, self.validity = title, doc_type, validity
            self.issuing_number, self.issued_on = None, None

    form = Row("Đơn xin thôi học", "form")
    guide = Row("Hướng dẫn thủ tục thôi học", "guide")
    other = Row("Quy định học phí", "regulation", "to_verify")
    ranked = rank_documents([other, guide, form], "mẫu đơn xin thôi học", [guide.id], limit=3)
    # The guide also has matching chunks, so it may lead; the fee regulation only shares "học".
    assert set(ranked[:2]) == {form, guide} and ranked[-1] is other


# --- answer_question -------------------------------------------------------------------------------


def _pool() -> ModelPool:
    return ModelPool(["model-a"])


def _reply(status: str, points: list | None = None) -> str:
    return json.dumps({"status": status, "points": points or []})


async def _answer(replies, sources, *, cohort=None, needs_cohort=False, pool=None):
    generate = AsyncMock(side_effect=replies)
    found = Retrieval(sources, cohort, needs_cohort=needs_cohort)
    with (
        patch.object(generation, "search", AsyncMock(return_value=found)),
        patch.object(generation, "find_documents", AsyncMock(return_value=[])),
    ):
        result = await generation.answer_question(
            AsyncMock(), AsyncMock(), generate, pool or _pool(), "cảnh báo học tập?", cohort=cohort
        )
    return result, generate


GOOD_POINT = {
    "text": "Bị cảnh báo khi điểm trung bình học kỳ dưới 0,8 ở học kỳ đầu.",
    "quotes": [{"passage": 1, "quote": "điểm trung bình học kỳ đạt dưới 0,8"}],
}
BAD_POINT = {
    "text": "Bị cảnh báo khi điểm dưới 2,0.",
    "quotes": [{"passage": 1, "quote": "điểm trung bình học kỳ đạt dưới 0,8"}],
}


async def test_answer_with_checked_points_citations_and_cohort_notice() -> None:
    source = _source(WARNING, cohort_from=16, cohort_to=21)
    result, generate = await _answer([_reply("answered", [GOOD_POINT])], [source], cohort=18)
    assert result.reason == "answered" and result.status == "answered"
    assert result.points == [{"text": GOOD_POINT["text"], "citations": [1]}]
    assert result.citations[0]["quote"] == "điểm trung bình học kỳ đạt dưới 0,8"
    assert result.notices == [
        {
            "kind": "cohort",
            "text": "Áp dụng cho khóa D18 · QĐ 1835",
            "cohort": 18,
            "document_id": str(source.document_id),
        }
    ]
    prompt = generate.call_args.kwargs["user"]
    assert "=== ĐOẠN 1 ===" in prompt and "Khóa của sinh viên: D18" in prompt
    assert generate.call_args.kwargs["schema"] is ANSWER_SCHEMA


async def test_a_wrong_point_is_corrected_once_then_dropped() -> None:
    sources = [_source(WARNING, validity="to_verify", validity_note="Đang rà soát.")]
    result, generate = await _answer(
        [_reply("answered", [GOOD_POINT, BAD_POINT]), _reply("answered", [GOOD_POINT, BAD_POINT])],
        sources,
    )
    assert generate.await_count == 2
    assert "Lần trả lời trước có lỗi" in generate.call_args.kwargs["user"]
    assert [p["text"] for p in result.points] == [GOOD_POINT["text"]]
    assert result.check == {"attempts": 2, "proposed": 2, "kept": 1, "errors": 1}
    assert [n["kind"] for n in result.notices] == ["to_verify"]


async def test_unknown_cohort_notice_offers_the_cohort_groups() -> None:
    source = _source(WARNING, cohort_from=16, cohort_to=21)
    result, _ = await _answer([_reply("answered", [GOOD_POINT])], [source], needs_cohort=True)
    [notice] = result.notices
    assert notice["kind"] == "cohort_unknown" and "QĐ 1835" in notice["text"]
    assert [o["cohort"] for o in notice["options"]] == [15, 16, 22]


@pytest.mark.parametrize(
    ("status", "answer", "handover"),
    [
        ("personal", PERSONAL_ANSWER, False),
        ("not_found", HANDOVER_ANSWER, True),
        ("document_request", "Mình không tìm thấy tài liệu phù hợp", False),
    ],
)
async def test_statuses_other_than_answered(status, answer, handover) -> None:
    result, _ = await _answer([_reply(status)], [_source(WARNING)])
    assert result.answer.startswith(answer) and result.handover is handover
    assert result.points == [] and result.citations == []


async def test_no_point_left_is_not_found() -> None:
    result, _ = await _answer([_reply("answered", [BAD_POINT])] * 2, [_source(WARNING)])
    assert result.reason == "not_answerable" and result.answer == HANDOVER_ANSWER


async def test_model_down_shows_the_passages() -> None:
    pool = _pool()
    pool.generate = AsyncMock(side_effect=AllModelsBusy(30.0, [], ["quota"]))
    result, _ = await _answer([], [_source(WARNING), _source(TABLE)], pool=pool)
    assert result.answer == PASSAGES_ONLY_ANSWER and result.reason == "llm_unavailable"
    assert [c["number"] for c in result.citations] == [1, 2]
    assert DOCUMENTS_ANSWER  # (imported for the pipeline test below)


# --- models ----------------------------------------------------------------------------------------


def test_chat_models_follow_the_provider_order_and_keys() -> None:
    both = Settings(
        _env_file=None,
        openai_api_key="k",
        gemini_api_key="g",
        openai_chat_models="gpt-a,gpt-b",
        gemini_chat_models="gemini-x",
        chat_model_order="openai,gemini",
    )
    assert both.chat_models == ["gpt-a", "gpt-b", "gemini-x"]
    assert both.openai_models == ["gpt-a", "gpt-b"]
    assert both.model_copy(update={"chat_model_order": "gemini"}).chat_models == [
        "gemini-x",
        "gpt-a",
        "gpt-b",
    ]
    gemini_only = both.model_copy(update={"openai_api_key": None})
    assert gemini_only.chat_models == ["gemini-x"] and gemini_only.openai_models == []


def test_gemini_schema_drops_what_gemini_rejects() -> None:
    cleaned = gemini_schema(ANSWER_SCHEMA)
    assert "additionalProperties" not in json.dumps(cleaned)
    assert cleaned["properties"]["status"]["enum"][0] == "answered"
    assert is_gemini("gemini-3.1-flash-lite") and not is_gemini("gpt-6-luna")


async def test_chat_models_send_each_model_to_its_provider() -> None:
    openai, gemini = AsyncMock(), AsyncMock()
    openai.generate_json.return_value = "{}"
    gemini.generate_json.return_value = "{}"
    openai.total_tokens, gemini.total_tokens = 5, 7
    models = ChatModels(openai, gemini)
    await models.generate_json("gpt-6-luna", system="s", user="u", schema={}, name="n")
    await models.generate_json("gemini-3.1-flash-lite", system="s", user="u", schema={}, name="n")
    assert openai.generate_json.await_args.kwargs["user"] == "u"
    assert gemini.generate_json.await_args.kwargs["prompt"] == "u"
    assert models.total_tokens == 12


def test_a_lead_in_without_content_is_refused() -> None:
    passage = "Quy chế\n\nSinh viên bị cảnh báo học tập nếu thuộc một trong các trường hợp sau"
    quote = "bị cảnh báo học tập nếu thuộc một trong các trường hợp sau"
    good, errors = check_points(
        [{"text": "Bạn bị cảnh báo khi:", "quotes": [{"passage": 1, "quote": quote}]}],
        [passage],
        "Bị cảnh báo khi nào?",
    )
    assert good == []
    assert "câu dẫn" in errors[0]
