"""Intent catalogue (registry.yaml, glossary.yaml) and the keyword fallback (docs/intent/DESIGN.md)."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.ai.intents import IntentKind, IntentRegistryError, UserProfile, classify_by_rules
from app.ai.intents.registry import GLOSSARY_PATH, REGISTRY_PATH, get_registry, load_registry


def test_packaged_registry_loads() -> None:
    registry = get_registry()
    assert "he_thong.ngoai_pham_vi" in registry.ids()
    assert "he_thong.chua_ro" in registry.ids()
    assert len(registry.domain_intents()) >= 30
    assert registry.glossary


def _write(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "registry.yaml"
    path.write_text(text, encoding="utf-8")
    return path


_BASE = """
version: 1
slots:
  gpa: {type: number, label: GPA, min: 0, max: 4}
groups: {diem: Điểm, he_thong: Hệ thống}
intents:
  - {id: he_thong.ngoai_pham_vi, name: n, description: d, examples: [x]}
  - {id: he_thong.chua_ro, name: n, description: d, examples: [x]}
"""


def test_registry_rejects_undeclared_and_duplicate_entries(tmp_path: Path) -> None:
    bad = (
        _BASE
        + """
  - id: diem.gpa
    name: n
    description: d
    examples: [x]
    keywords: [gpa]
    slots: [gpa]
    required_slots: {personal_case: [diem_ren_luyen]}
  - {id: diem.gpa, name: n, description: d, examples: [x], keywords: [gpa]}
  - {id: hoc_bong.x, name: n, description: d, examples: [x], keywords: [y]}
"""
    )
    with pytest.raises(IntentRegistryError) as error:
        load_registry(_write(tmp_path, bad), GLOSSARY_PATH)
    message = str(error.value)
    assert "trùng mã ý định: diem.gpa" in message
    assert "diem_ren_luyen" in message
    assert "nhóm 'hoc_bong'" in message


def test_registry_requires_the_system_intents(tmp_path: Path) -> None:
    text = REGISTRY_PATH.read_text(encoding="utf-8").replace("he_thong.chua_ro", "he_thong.khac")
    with pytest.raises(IntentRegistryError, match="he_thong.chua_ro"):
        load_registry(_write(tmp_path, text), GLOSSARY_PATH)


@pytest.mark.parametrize(
    ("question", "intent", "kind"),
    [
        (
            "Em rớt 3 môn kỳ này rồi, có bị đuổi học không ạ?",
            "diem.canh_bao_thoi_hoc",
            "personal_case",
        ),
        ("Hạn nộp học phí kỳ này là khi nào?", "hoc_phi.han_nop", "deadline"),
        ("Thủ tục xin bảo lưu cần giấy tờ gì?", "bien_dong.bao_luu_tam_dung", "procedure"),
        ("Em ốm nằm viện đúng hôm thi thì làm sao?", "thi.hoan_thi", "exception"),
        ("Đơn phúc khảo của em đến đâu rồi?", "thi.phuc_khao", "status"),
        ("Khi nào thì bị cảnh báo học vụ?", "diem.canh_bao_thoi_hoc", "lookup"),
        ("Hôm nay thời tiết thế nào?", "he_thong.ngoai_pham_vi", "lookup"),
        ("cho em hỏi", "he_thong.chua_ro", "lookup"),
    ],
)
def test_rules_pick_intent_and_kind(question: str, intent: str, kind: str) -> None:
    frame = classify_by_rules(question, get_registry())
    assert (frame.intent, frame.kind.value) == (intent, kind)
    assert frame.source == "rules"


def test_rules_read_slots_and_expand_with_the_glossary() -> None:
    registry = get_registry()
    frame = classify_by_rules("GPA 3.3, rèn luyện 85 thì em có được học bổng không?", registry)
    assert frame.intent == "hoc_bong.dieu_kien"
    assert frame.kind is IntentKind.PERSONAL_CASE
    assert frame.slots == {"gpa": 3.3, "diem_ren_luyen": 85}
    assert frame.missing_slots == []

    frame = classify_by_rules("Em nợ môn có bị đuổi học không?", registry)
    assert frame.search_queries[0] == "Em nợ môn có bị đuổi học không?"
    assert "buộc thôi học" in frame.search_queries[1]
    assert "học phần chưa đạt" in frame.search_queries[1]


def test_profile_fills_slots_the_question_does_not_give() -> None:
    profile = UserProfile(academic_year="K17", department="Công nghệ thông tin")
    frame = classify_by_rules("Em nợ 3 môn có bị buộc thôi học không?", get_registry(), profile)
    assert frame.slots["khoa"] == "K17"
    assert frame.profile_slots == ["khoa"]
    assert frame.missing_slots == ["gpa"]


def test_intent_categories_are_categories_of_the_epu_corpus() -> None:
    """Categories name the corpus topics (slug of epu_corpus.TOPICS), the ones documents carry."""
    from app.core.slug import slugify
    from app.services.epu_corpus import TOPICS

    known = {slugify(name) for name in TOPICS.values()}
    registry = get_registry()
    for intent_id, spec in registry.intents.items():
        assert set(spec.categories) <= known, (intent_id, set(spec.categories) - known)
    for spec in registry.domain_intents():
        assert spec.categories, spec.id
