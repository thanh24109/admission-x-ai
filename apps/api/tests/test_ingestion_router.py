"""Extraction router on small generated files (no DB, no network)."""

from __future__ import annotations

import html
import io

import docx
import pymupdf
import pytest
from PIL import Image

from app.ai.ingestion.image import UnreadableImage
from app.ai.ingestion.models import (
    WARN_EMBEDDED_IMAGES,
    WARN_IMAGES_NOT_READ,
    WARN_MERGED_CELLS,
    WARN_NEEDS_VLM,
    WARN_UNREADABLE_TEXT_LAYER,
    WARN_VLM_NOT_SELECTED,
    ExtractionMode,
    ExtractionPlan,
    PageCategory,
)
from app.ai.ingestion.router import (
    EmptyDocument,
    InvalidPlan,
    NothingReadableWithoutVlm,
    UnsupportedForExtraction,
    build_markdown,
    count_pages,
    make_plan,
    open_source,
    overall_status,
    preview,
    warning_counts,
)
from app.ai.ingestion.text_quality import is_readable_vietnamese, vietnamese_ratio
from app.db.models import ExtractionStatus, PageKind, PageMethod, PageStatus

VIETNAMESE = (
    "Điều 5. Điều kiện xét học bổng\n"
    "Sinh viên có điểm trung bình học kỳ từ 3,2 trở lên và điểm rèn luyện đạt loại tốt."
)
LONG_ARTICLE = (
    "Điều 2. Quyết định này có hiệu lực kể từ ngày ký; những văn bản về quản lý sinh viên "
    "trước đây trái với nội dung của văn bản này đều bãi bỏ và không còn được áp dụng nữa."
)
BROKEN = (
    "TRUoNG BAI HOC BIEN LITe QUYCHE DAo T~O D~I HQC H~ CHiNH QUY THEO H~ THONG TiN "
    "Ban himh theo Quy€t djnh sa 1688/QD-DHDL ngay 25 tluing 12 niim 2019"
)


def _png(size=(40, 30)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, "white").save(buffer, format="PNG")
    return buffer.getvalue()


def _pdf(*pages: str) -> bytes:
    """One page per item: text, 'IMAGE' (a picture only) or '' (blank)."""
    doc = pymupdf.open()
    for content in pages:
        page = doc.new_page()
        if content == "IMAGE":
            page.insert_image(pymupdf.Rect(50, 50, 500, 700), stream=_png((400, 600)))
        elif content:
            # insert_htmlbox falls back to built-in fonts with Vietnamese glyphs.
            paragraphs = "".join(
                f"<p>{html.escape(line)}</p>" for line in content.splitlines() if line
            )
            page.insert_htmlbox(pymupdf.Rect(50, 50, 550, 800), paragraphs)
    return doc.tobytes()


def _docx(merged: bool) -> bytes:
    document = docx.Document()
    document.add_heading("Đơn xin cấp học bổng", level=1)
    document.add_paragraph("Kính gửi: Ban Giám hiệu Trường Đại học Điện lực")
    table = document.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Họ và tên"
    table.cell(1, 0).text = "Mã sinh viên"
    if merged:
        table.cell(0, 1).merge(table.cell(1, 1))
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


AUTO = ExtractionPlan()


def _extract(file_type: str, data: bytes, plan: ExtractionPlan = AUTO):
    source = open_source(file_type, data)
    try:
        return [source.extract_page(n, plan) for n in range(1, source.page_count + 1)]
    finally:
        source.close()


def test_text_quality_separates_vietnamese_from_a_broken_text_layer() -> None:
    assert vietnamese_ratio(VIETNAMESE) > 0.15
    assert vietnamese_ratio(BROKEN) == 0
    assert is_readable_vietnamese(VIETNAMESE)
    assert not is_readable_vietnamese(BROKEN)
    assert is_readable_vietnamese("Trang 3")  # too short to judge


def test_pdf_pages_are_routed_by_their_content() -> None:
    data = _pdf(VIETNAMESE + "\n" + LONG_ARTICLE, BROKEN, "IMAGE", "")
    assert count_pages("pdf", data) == 4
    text, broken, scan, blank = _extract("pdf", data)

    assert (text.kind, text.method, text.status) == (
        PageKind.TEXT,
        PageMethod.PYMUPDF,
        PageStatus.EXTRACTED,
    )
    assert "học bổng" in text.markdown
    assert broken.status == PageStatus.NEEDS_VLM and broken.kind == PageKind.SCAN
    assert broken.warnings == [WARN_UNREADABLE_TEXT_LAYER, WARN_NEEDS_VLM]
    assert broken.markdown == ""  # a broken text layer is never kept
    assert scan.status == PageStatus.NEEDS_VLM and scan.warnings == [WARN_NEEDS_VLM]
    assert blank.status == PageStatus.SKIPPED and blank.kind == PageKind.EMPTY

    pages = [text, broken, scan, blank]
    assert overall_status(pages) == ExtractionStatus.NEEDS_VLM
    assert warning_counts(pages) == {WARN_UNREADABLE_TEXT_LAYER: 1, WARN_NEEDS_VLM: 2}
    markdown = build_markdown("QĐ 543", pages)
    assert markdown.startswith("# QĐ 543\n\n<!-- page: 1 -->")
    assert "<!-- page: 2 | needs_vlm -->" in markdown
    assert "<!-- page: 4 -->" in markdown


def test_article_titles_become_headings_and_long_articles_stay_paragraphs() -> None:
    [page] = _extract("pdf", _pdf("Điều 5. Điều kiện xét học bổng\n\n\n" + LONG_ARTICLE))
    assert "### Điều 5. Điều kiện xét học bổng" in page.markdown
    assert "**Điều 2.** Quyết định này có hiệu lực" in page.markdown


def test_docx_is_converted_and_merged_cells_are_flagged() -> None:
    [plain] = _extract("docx", _docx(merged=False))
    assert (plain.kind, plain.method, plain.status) == (
        PageKind.DOCUMENT,
        PageMethod.DOCLING,
        PageStatus.EXTRACTED,
    )
    assert "## Đơn xin cấp học bổng" in plain.markdown and "| Họ và tên" in plain.markdown
    assert plain.warnings == []
    [merged] = _extract("docx", _docx(merged=True))
    assert merged.warnings == [WARN_MERGED_CELLS]


def test_docx_markdown_stays_clean_for_review_and_chunking() -> None:
    document = docx.Document()
    document.add_paragraph("Quỹ R&D, mã HB_01", style="List Bullet")
    table = document.add_table(rows=2, cols=1)
    table.cell(0, 0).text = "Mức"
    table.cell(1, 0).text = "3,20"
    picture = io.BytesIO(_png())
    document.add_picture(picture)
    buffer = io.BytesIO()
    document.save(buffer)

    [page] = _extract("docx", buffer.getvalue())
    assert page.warnings == [WARN_EMBEDDED_IMAGES]
    assert "R&D" in page.markdown and "HB_01" in page.markdown
    assert "<!--" not in page.markdown
    # The table is its own block, so a long one is cut by rows.
    assert any(block.startswith("| Mức") for block in page.markdown.split("\n\n"))


def test_empty_docx_is_skipped_and_a_broken_one_raises() -> None:
    buffer = io.BytesIO()
    docx.Document().save(buffer)
    [page] = _extract("docx", buffer.getvalue())
    assert page.status == PageStatus.SKIPPED and page.markdown == ""
    with pytest.raises(Exception, match="(?i)not valid|conversion"):
        _extract("docx", b"PK\x03\x04 broken")


def test_images_wait_for_gemini_and_broken_images_are_rejected() -> None:
    [image] = _extract("png", _png())
    assert (image.kind, image.status, image.warnings) == (
        PageKind.IMAGE,
        PageStatus.NEEDS_VLM,
        [WARN_NEEDS_VLM],
    )
    with pytest.raises(UnreadableImage):
        _extract("jpg", b"\xff\xd8\xff\xe0 not really a jpeg")


def test_only_pdf_docx_jpg_png_are_extracted() -> None:
    for file_type in ("doc", "pptx", "xlsx", None):
        with pytest.raises(UnsupportedForExtraction):
            open_source(file_type, b"x")
        with pytest.raises(UnsupportedForExtraction):
            count_pages(file_type, b"x")


def test_a_document_without_content_is_empty() -> None:
    with pytest.raises(EmptyDocument):
        overall_status(_extract("pdf", _pdf("", "")))


def _text_with_picture() -> bytes:
    """A readable text page whose lower half is a screenshot."""
    doc = pymupdf.open(stream=_pdf(VIETNAMESE), filetype="pdf")
    doc[0].insert_image(pymupdf.Rect(50, 300, 550, 800), stream=_png((500, 500)))
    return doc.tobytes()


def test_the_pre_check_classifies_pages_and_suggests_a_mode() -> None:
    mixed = preview("pdf", _pdf(VIETNAMESE, BROKEN, "IMAGE", ""))
    assert [c.category for c in mixed.checks] == [
        PageCategory.TEXT,
        PageCategory.UNREADABLE,
        PageCategory.SCAN,
        PageCategory.EMPTY,
    ]
    assert mixed.suggested_mode == ExtractionMode.AUTO
    assert mixed.suggested_vlm_pages == [2, 3]  # never the empty page

    text_only = preview("pdf", _pdf(VIETNAMESE, LONG_ARTICLE))
    assert text_only.suggested_mode == ExtractionMode.PARSER_ONLY
    assert text_only.suggested_vlm_pages == []

    screenshots = preview("pdf", _text_with_picture())
    assert screenshots.checks[0].category == PageCategory.TEXT_WITH_IMAGES
    assert screenshots.suggested_mode == ExtractionMode.BY_PAGE
    assert screenshots.suggested_vlm_pages == [1]

    assert preview("docx", _docx(merged=False)).allowed_modes == (
        ExtractionMode.AUTO,
        ExtractionMode.PARSER_ONLY,
    )
    image = preview("png", _png())
    assert image.allowed_modes == (ExtractionMode.VLM,)
    assert image.suggested_mode == ExtractionMode.VLM
    assert image.suggested_vlm_pages == [1]


def test_a_scan_without_gemini_is_not_reported_as_an_empty_document() -> None:
    plan = ExtractionPlan(ExtractionMode.PARSER_ONLY)
    with pytest.raises(NothingReadableWithoutVlm):
        overall_status(_extract("pdf", _pdf("IMAGE", "IMAGE"), plan))
    blank = _extract("pdf", _pdf("", ""), plan)
    with pytest.raises(EmptyDocument) as raised:
        overall_status(blank)
    assert not isinstance(raised.value, NothingReadableWithoutVlm)


def test_parser_only_never_sends_pages_to_gemini() -> None:
    plan = ExtractionPlan(ExtractionMode.PARSER_ONLY)
    text, broken, scan, blank = _extract("pdf", _pdf(VIETNAMESE, BROKEN, "IMAGE", ""), plan)
    assert text.status == PageStatus.EXTRACTED
    assert (broken.status, broken.markdown) == (PageStatus.SKIPPED, "")  # broken text never kept
    assert broken.warnings == [WARN_UNREADABLE_TEXT_LAYER, WARN_VLM_NOT_SELECTED]
    assert (scan.status, scan.warnings) == (PageStatus.SKIPPED, [WARN_VLM_NOT_SELECTED])
    assert blank.status == PageStatus.SKIPPED and blank.warnings == []
    # Skipped pages keep their warning; the version is extracted from the readable page.
    assert overall_status([text, broken, scan, blank]) == ExtractionStatus.EXTRACTED


def test_by_page_sends_only_the_listed_pages_to_gemini() -> None:
    plan = ExtractionPlan(ExtractionMode.BY_PAGE, frozenset({1, 3}))
    text, broken, scan = _extract("pdf", _pdf(VIETNAMESE, BROKEN, "IMAGE"), plan)
    # A readable page chosen by the ADMIN goes to Gemini too (e.g. a complex table).
    assert (text.kind, text.status, text.warnings) == (
        PageKind.TEXT,
        PageStatus.NEEDS_VLM,
        [WARN_NEEDS_VLM],
    )
    assert broken.status == PageStatus.SKIPPED
    assert broken.warnings == [WARN_UNREADABLE_TEXT_LAYER, WARN_VLM_NOT_SELECTED]
    assert scan.status == PageStatus.NEEDS_VLM

    [shot] = _extract(
        "pdf", _text_with_picture(), ExtractionPlan(ExtractionMode.BY_PAGE, frozenset({2}))
    )
    assert shot.status == PageStatus.EXTRACTED and shot.warnings == [WARN_IMAGES_NOT_READ]


def test_the_plan_must_fit_the_file() -> None:
    assert make_plan("pdf", ExtractionMode.BY_PAGE, [3, 1, 3], 5).vlm_pages == {1, 3}
    assert make_plan("docx", ExtractionMode.PARSER_ONLY, [], 1).mode == ExtractionMode.PARSER_ONLY
    for file_type, mode, pages, reason in (
        ("png", ExtractionMode.PARSER_ONLY, [], "mode_not_allowed"),
        ("docx", ExtractionMode.BY_PAGE, [1], "mode_not_allowed"),
        ("pdf", ExtractionMode.BY_PAGE, [], "no_pages_selected"),
        ("pdf", ExtractionMode.BY_PAGE, [0, 2], "page_out_of_range"),
        ("pdf", ExtractionMode.BY_PAGE, [6], "page_out_of_range"),
    ):
        with pytest.raises(InvalidPlan, match=reason):
            make_plan(file_type, mode, pages, 5)


def test_images_only_take_the_gemini_vlm_mode() -> None:
    assert make_plan("png", ExtractionMode.VLM, [], 1) == ExtractionPlan(ExtractionMode.VLM)
    for mode in (ExtractionMode.AUTO, ExtractionMode.PARSER_ONLY, ExtractionMode.BY_PAGE):
        with pytest.raises(InvalidPlan, match="mode_not_allowed"):
            make_plan("jpg", mode, [1], 1)
    with pytest.raises(InvalidPlan, match="mode_not_allowed"):
        make_plan("pdf", ExtractionMode.VLM, [], 3)
    page = open_source("png", _png()).extract_page(1, ExtractionPlan(ExtractionMode.VLM))
    assert page.status == PageStatus.NEEDS_VLM
