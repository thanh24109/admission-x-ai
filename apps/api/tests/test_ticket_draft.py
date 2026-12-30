"""The support request the chatbot drafts (docs/tickets/PLAN.md §7.1): pure, no model."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.ai.intents import get_registry
from app.schemas.chat import TicketDraft
from app.services.tickets.catalog import get_catalog
from app.services.tickets.draft import build_ticket_draft, matches

DATASETS = Path(__file__).resolve().parents[3] / "evals" / "datasets"


def draft(message: str, status: str = "answered", handover: bool = False, **kwargs):
    result = build_ticket_draft(
        message,
        status=status,
        handover=handover,
        catalog=get_catalog(),
        registry=get_registry(),
        **kwargs,
    )
    if result is not None:
        TicketDraft.model_validate(result)
    return result


def types(result) -> list[str]:
    return [option["request_type"] for option in result["options"]]


@pytest.mark.parametrize(
    ("message", "expected"),
    [
        ("Em bị mất thẻ sinh viên", ["ctsv.the_sinh_vien"]),
        ("em lam mat cai the sinh vien roi", ["ctsv.the_sinh_vien"]),
        ("Điểm giữa kỳ môn Giải tích của em bị thiếu", ["hoc_vu.diem_sai"]),
        ("Điểm rèn luyện của em bị sai", ["ctsv.diem_ren_luyen"]),
        ("Em quên mật khẩu email trường", ["cntt.email"]),
        ("Em quên mật khẩu cổng sinh viên", ["cntt.tai_khoan"]),
        ("Em không kết nối được wifi ở nhà A", ["cntt.wifi"]),
    ],
)
def test_a_need_for_staff_picks_its_type(message, expected):
    result = draft(message)
    assert types(result) == expected
    assert result["reason"] == "request"
    assert result["body"] == message


def test_boundaries_ask_which_unit():
    result = draft("Em không đăng ký được học phần")
    assert types(result) == ["cntt.loi_dang_ky_hoc_phan", "hoc_vu.dang_ky_hoc_phan"]
    assert result["question"]
    assert len({o["unit_code"] for o in draft("em không đăng nhập được")["options"]}) == 2


def test_fields_come_only_from_the_students_words():
    [option] = draft("Em bị mất thẻ sinh viên")["options"]
    assert option["fields"] == {"ly_do": "Mất thẻ"}
    assert option["missing_fields"] == []
    [option] = draft("Điểm thi của em bị sai ở học kỳ 1 năm học 2026-2027")["options"]
    assert option["fields"] == {"hoc_ky": "HK1 2026-2027"}
    assert option["missing_fields"] == ["Mã học phần"]


def test_unanswered_question_goes_to_the_unit_of_its_topic():
    assert types(draft("Trường có dạy bơi không?", "not_found", True)) == ["hoc_vu.khac"]
    result = draft("Học bổng doanh nghiệp xét thế nào?", "not_found", True)
    assert types(result) == ["ctsv.khac"]
    assert result["reason"] == "no_answer"


def test_personal_question_uses_the_types_of_its_intent():
    result = draft("Em có được xét học bổng kỳ này không?", "personal")
    assert types(result) == ["ctsv.hoc_bong"]


def test_sensitive_words_add_the_emergency_note_and_respect_accents():
    result = draft("Dạo này em bị trầm cảm, không muốn sống nữa")
    assert types(result) == ["ctsv.tu_van_ca_nhan"]
    assert "115" in result["note"]
    assert result["options"][0]["confidential"]
    assert not matches("Bạn cứ giải thích từ từ giúp mình", "tự tử")


def test_short_follow_up_keeps_the_earlier_question():
    result = draft(
        "Vậy em phải làm sao?",
        question="Mất thẻ sinh viên thì phải làm sao?",
        history=[("user", "Em bị mất thẻ sinh viên"), ("assistant", "…")],
    )
    assert types(result) == ["ctsv.the_sinh_vien"]
    assert result["body"] == "Em bị mất thẻ sinh viên\nVậy em phải làm sao?"


def test_long_message_is_kept_whole_with_a_short_subject():
    message = "Em bị mất thẻ sinh viên " + "rất lâu rồi " * 40
    result = draft(message)
    assert result["body"] == message.strip()
    assert len(result["subject"]) <= 120


def test_answered_lookups_get_no_draft():
    assert draft("Học phí ngành Điện là bao nhiêu?") is None
    offered = []
    for name in ("epu_rag_v1.jsonl", "epu_routing_v1.jsonl"):
        for line in (DATASETS / name).read_text(encoding="utf-8").splitlines():
            question = json.loads(line)["question"]
            if (result := draft(question)) is not None:
                offered.append((question, types(result)))
    print(*offered, sep="\n")
    # Of 132 benchmark questions only those that do describe such a need may get a card.
    assert len(offered) <= 8
