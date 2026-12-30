"""Markdown of a draft (Gemini pages, ADMIN edits) turned into the chunker's form."""

from __future__ import annotations

from app.ai.ingestion.epu_chunks import DraftPage
from app.ai.ingestion.markdown_norm import normalize_pages
from app.services.review_service import plan_chunks


def _lines(*texts: str) -> list[str]:
    pages = [DraftPage(n, text, raw=True, vlm=True) for n, text in enumerate(texts, start=1)]
    return [line for page in normalize_pages(pages) for line in page.text.split("\n")]


def test_headings_keep_their_rank_in_two_levels() -> None:
    lines = _lines("### II. PHƯƠNG THỨC\nchữ\n#### 1. Phương thức 1\nchữ\n##### a) Hồ sơ\nchữ")
    assert "## II. PHƯƠNG THỨC" in lines
    assert "## II. PHƯƠNG THỨC > 1. Phương thức 1" in lines
    assert "## 1. Phương thức 1 > a) Hồ sơ" in lines  # two nearest levels only


def test_a_bold_numbered_line_is_a_sub_heading_across_pages() -> None:
    lines = _lines("## II. PHƯƠNG THỨC\n**1. Học bạ**\nchữ", "**2. Điểm thi**\nchữ")
    assert "## II. PHƯƠNG THỨC > 1. Học bạ" in lines
    assert "## II. PHƯƠNG THỨC > 2. Điểm thi" in lines
    # Bold text that is not numbered stays text.
    assert _lines("## A\n**Lưu ý quan trọng**")[-1] == "Lưu ý quan trọng"


def test_no_heading_line_is_lost() -> None:
    # The document's own title (nothing later ranks as high) joins the opening text.
    lines = _lines("Số: 1/TB\n## THÔNG TIN TUYỂN SINH\n### I. CHUNG\nchữ\n### II. RIÊNG\nchữ")
    assert "THÔNG TIN TUYỂN SINH" in lines
    assert "## I. CHUNG" in lines
    # Further down, a heading without text of its own is the parent of the next one.
    lines = _lines("## A\nchữ\n## B\n### B1\nchữ")
    assert "## B > B1" in lines


def test_marks_bullets_and_tables_are_cleaned() -> None:
    lines = _lines(
        "## Mục\n- 1. Tên: **ĐHĐL** và *in nghiêng*\n* gạch đầu dòng\n"
        "| Môn | Hệ số |\n|---|:---:|\n| Toán | 2 |\n---\nchỗ [?] chưa rõ"
    )
    assert lines[1:] == [
        "1. Tên: ĐHĐL và in nghiêng",
        "- gạch đầu dòng",
        "Môn | Hệ số",
        "Toán | 2",
        "chỗ [?] chưa rõ",
    ]


def test_plain_text_passes_unchanged() -> None:
    pages = [
        DraftPage(1, "Điều 1. Phạm vi\n- a) điểm 3*2 = 6\nMôn | Hệ số", ocr=True),
        DraftPage(2, "Chương II\n1. Tên cơ sở"),
    ]
    assert normalize_pages(pages) == pages


def test_gemini_markdown_is_cut_by_its_headings_into_clean_chunks() -> None:
    md = (
        "# Tuyển sinh 2026\n\n<!-- page: 1 -->\n\nSố: 466/TB-ĐHĐL\n\n"
        "## THÔNG TIN TUYỂN SINH NĂM 2026\n\n(Hình thức đào tạo: Chính quy)\n\n"
        "### I. THÔNG TIN CHUNG\n\n- 1. Tên cơ sở đào tạo: TRƯỜNG ĐẠI HỌC ĐIỆN LỰC\n\n"
        "### II. PHƯƠNG THỨC TUYỂN SINH\n\n**1. Phương thức 1: Xét học bạ**\n\n"
        "| Môn xét tuyển | Hệ số |\n|---|---|\n| Toán học | 2 |\n| Ngữ văn | 1 |\n\n<!-- page: 2 -->\n\n"
        "**2. Phương thức 2: Xét điểm thi tốt nghiệp**\n\n- Điểm xét tuyển = tổng điểm 3 môn thi cộng điểm ưu tiên\n"
    )
    plan = plan_chunks(md, file_type="pdf", doc_type=None, methods={1: "gemini", 2: "gemini"})
    assert plan.structure == "theo_de_muc"
    assert [chunk.label for chunk in plan.chunks] == [
        "",
        "I. THÔNG TIN CHUNG",
        "II. PHƯƠNG THỨC TUYỂN SINH > 1. Phương thức 1: Xét học bạ",
        "II. PHƯƠNG THỨC TUYỂN SINH > 2. Phương thức 2: Xét điểm thi tốt nghiệp",
    ]
    assert "THÔNG TIN TUYỂN SINH NĂM 2026" in plan.chunks[0].body
    assert plan.chunks[2].body == "Môn xét tuyển | Hệ số\nToán học | 2\nNgữ văn | 1"
    assert (plan.chunks[3].page_from, plan.chunks[3].page_to) == (2, 2)
    assert not any("**" in chunk.body or "|---" in chunk.body for chunk in plan.chunks)


def test_a_numbered_document_is_ranked_by_its_numbering_not_by_hashes() -> None:
    # Gemini reads each page on its own: "9." got `###` and "10." got `####`.
    lines = _lines("## I. CHUNG\nchữ\n### 9. Cam kết\nchữ", "#### 10. Thông tin\nchữ\n## 5")
    assert "## I. CHUNG > 10. Thông tin" in lines  # a sibling of 9., not its child
    assert "## 5" not in lines and "5" not in lines  # a page number, not a heading


def test_numbered_text_lines_that_continue_the_headings_become_headings() -> None:
    lines = _lines(
        "## II. TUYỂN SINH\n#### 1. Đối tượng\n1.1. Đối tượng dự tuyển:\nchữ\n"
        "- 1. mục liệt kê\n2. Các phương thức: có 04 phương thức\n2.1. Phương thức 1\n"
        "| 3. | 75803 | Luật |\n|---|---|---|\n7. Một câu không nối tiếp"
    )
    assert "## 1. Đối tượng > 1.1. Đối tượng dự tuyển:" in lines
    assert "## II. TUYỂN SINH > 2. Các phương thức: có 04 phương thức" in lines
    assert "## 2. Các phương thức: có 04 phương thức > 2.1. Phương thức 1" in lines
    assert "1. mục liệt kê" in lines  # a list item stays text
    assert "3. | 75803 | Luật" in lines  # a table row stays text
    assert "7. Một câu không nối tiếp" in lines  # does not continue the numbering


def test_pages_written_by_a_person_keep_their_own_headings() -> None:
    page = DraftPage(1, "## VI. HIỆU LỰC\n1. Quy định này áp dụng từ 2026.", raw=True)
    assert normalize_pages([page])[0].text.split("\n") == [
        "## VI. HIỆU LỰC",
        "1. Quy định này áp dụng từ 2026.",
    ]
