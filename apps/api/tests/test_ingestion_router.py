"""Extraction router on small generated files (no DB, no network; Tesseract runs locally)."""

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
    ExtractionMode,
    ExtractionPlan,
    PageCategory,
)
from app.ai.ingestion.router import (
    EmptyDocument,
    InvalidPlan,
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


def _rendered(text: str) -> bytes:
    """PNG of a page carrying `text`, as a scanner would give it."""
    return pymupdf.open(stream=_pdf(text), filetype="pdf")[0].get_pixmap(dpi=200).tobytes("png")


def _scan(text: str) -> bytes:
    """A PDF page that is only a picture of `text` (no text layer)."""
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_image(page.rect, stream=_rendered(text))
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


def test_pdf_pages_are_read_by_their_text_layer_or_by_tesseract() -> None:
    scanned = pymupdf.open(stream=_scan(VIETNAMESE), filetype="pdf")
    doc = pymupdf.open(stream=_pdf(VIETNAMESE + "\n" + LONG_ARTICLE, BROKEN), filetype="pdf")
    doc.insert_pdf(scanned)
    doc.new_page()
    data = doc.tobytes()
    assert count_pages("pdf", data) == 4
    text, broken, scan, blank = _extract("pdf", data)

    assert (text.kind, text.method, text.status) == (
        PageKind.TEXT,
        PageMethod.PYMUPDF,
        PageStatus.EXTRACTED,
    )
    assert "học bổng" in text.markdown and text.confidence is None
    # A broken text layer is never kept: the page is read again by Tesseract.
    assert broken.method == PageMethod.TESSERACT and broken.kind == PageKind.SCAN
    assert WARN_UNREADABLE_TEXT_LAYER in broken.warnings
    assert (scan.method, scan.status) == (PageMethod.TESSERACT, PageStatus.EXTRACTED)
    assert "học bổng" in scan.markdown and scan.confidence and scan.confidence > 50
    assert blank.status == PageStatus.SKIPPED and blank.kind == PageKind.EMPTY

    pages = [text, broken, scan, blank]
    assert overall_status(pages) == ExtractionStatus.EXTRACTED
    markdown = build_markdown("QĐ 543", pages)
    assert markdown.startswith("# QĐ 543\n\n<!-- page: 1 -->")
    assert "<!-- page: 4 -->" in markdown


def test_text_is_kept_as_lines_for_the_chunker() -> None:
    [page] = _extract("pdf", _pdf("Điều 5. Điều kiện xét học bổng\n\n\n" + LONG_ARTICLE))
    # No Markdown headings: the corpus rules recognise "Điều" when the text is cut.
    assert "#" not in page.markdown
    assert page.markdown.splitlines()[0] == "Điều 5. Điều kiện xét học bổng"
    assert "  " not in page.markdown


def test_docx_is_read_as_lines_and_merged_cells_are_flagged() -> None:
    [plain] = _extract("docx", _docx(merged=False))
    assert (plain.kind, plain.method, plain.status) == (
        PageKind.DOCUMENT,
        PageMethod.NATIVE,
        PageStatus.EXTRACTED,
    )
    lines = plain.markdown.splitlines()
    assert lines[0] == "Đơn xin cấp học bổng" and "Họ và tên" in lines
    assert plain.warnings == []
    [merged] = _extract("docx", _docx(merged=True))
    assert merged.warnings == [WARN_MERGED_CELLS]


def test_docx_text_stays_clean_for_review_and_chunking() -> None:
    document = docx.Document()
    document.add_paragraph("Quỹ R&D, mã HB_01", style="List Bullet")
    table = document.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Mức"
    table.cell(0, 1).text = "Điểm"
    table.cell(1, 0).text = "Giỏi"
    table.cell(1, 1).text = "3,20"
    document.add_picture(io.BytesIO(_png()))
    buffer = io.BytesIO()
    document.save(buffer)

    [page] = _extract("docx", buffer.getvalue())
    assert page.warnings == [WARN_EMBEDDED_IMAGES]
    assert "R&D" in page.markdown and "HB_01" in page.markdown
    assert "<!--" not in page.markdown
    # Table rows as "a | b" lines, as in the corpus.
    assert "Mức | Điểm" in page.markdown.splitlines()


def test_empty_docx_is_skipped_and_a_broken_one_raises() -> None:
    buffer = io.BytesIO()
    docx.Document().save(buffer)
    [page] = _extract("docx", buffer.getvalue())
    assert page.status == PageStatus.SKIPPED and page.markdown == ""
    with pytest.raises(Exception):  # noqa: B017 - python-docx raises zipfile/package errors
        _extract("docx", b"PK\x03\x04 broken")


def test_images_are_read_by_tesseract_or_left_to_gemini() -> None:
    [image] = _extract("png", _rendered(VIETNAMESE))
    assert (image.kind, image.method, image.status) == (
        PageKind.IMAGE,
        PageMethod.TESSERACT,
        PageStatus.EXTRACTED,
    )
    assert "học bổng" in image.markdown and image.confidence is not None
    [blank] = _extract("png", _png())
    assert blank.status == PageStatus.SKIPPED
    [gemini] = _extract("png", _png(), ExtractionPlan(ExtractionMode.VLM))
    assert (gemini.status, gemini.warnings) == (PageStatus.NEEDS_VLM, [WARN_NEEDS_VLM])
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


def test_the_pre_check_classifies_pages_and_suggests_reading_on_this_machine() -> None:
    mixed = preview("pdf", _pdf(VIETNAMESE, BROKEN, "IMAGE", ""))
    assert [c.category for c in mixed.checks] == [
        PageCategory.TEXT,
        PageCategory.UNREADABLE,
        PageCategory.SCAN,
        PageCategory.EMPTY,
    ]
    assert mixed.suggested_mode == ExtractionMode.AUTO
    assert mixed.suggested_vlm_pages == []  # Tesseract reads the scans

    screenshots = preview("pdf", _text_with_picture())
    assert screenshots.checks[0].category == PageCategory.TEXT_WITH_IMAGES
    assert screenshots.suggested_mode == ExtractionMode.AUTO
    assert screenshots.suggested_vlm_pages == [1]  # text in the pictures: Gemini may help

    assert preview("pdf", _pdf(VIETNAMESE)).allowed_modes == (
        ExtractionMode.AUTO,
        ExtractionMode.BY_PAGE,
    )
    assert preview("docx", _docx(merged=False)).allowed_modes == (ExtractionMode.AUTO,)
    image = preview("png", _png())
    assert image.allowed_modes == (ExtractionMode.AUTO, ExtractionMode.VLM)
    assert image.suggested_mode == ExtractionMode.AUTO


def test_older_parser_only_jobs_run_on_this_machine() -> None:
    assert make_plan("pdf", ExtractionMode.PARSER_ONLY, [], 3).mode == ExtractionMode.AUTO
    assert not ExtractionPlan(ExtractionMode.PARSER_ONLY).uses_vlm(1)
    assert not AUTO.uses_vlm(1)


def test_by_page_sends_only_the_listed_pages_to_gemini() -> None:
    plan = ExtractionPlan(ExtractionMode.BY_PAGE, frozenset({1, 3}))
    text, broken, scan = _extract("pdf", _pdf(VIETNAMESE, BROKEN, "IMAGE"), plan)
    # A readable page chosen by the ADMIN goes to Gemini too (e.g. a complex table).
    assert (text.kind, text.status, text.warnings) == (
        PageKind.TEXT,
        PageStatus.NEEDS_VLM,
        [WARN_NEEDS_VLM],
    )
    assert broken.method == PageMethod.TESSERACT  # not listed: read on this machine
    assert scan.status == PageStatus.NEEDS_VLM
    pages = [text, broken, scan]
    assert overall_status(pages) == ExtractionStatus.NEEDS_VLM
    assert warning_counts(pages)[WARN_NEEDS_VLM] == 2
    assert "<!-- page: 1 | needs_vlm -->" in build_markdown("QĐ", pages)

    [shot] = _extract(
        "pdf", _text_with_picture(), ExtractionPlan(ExtractionMode.BY_PAGE, frozenset({2}))
    )
    assert shot.status == PageStatus.EXTRACTED and shot.warnings == [WARN_IMAGES_NOT_READ]


def test_the_plan_must_fit_the_file() -> None:
    assert make_plan("pdf", ExtractionMode.BY_PAGE, [3, 1, 3], 5).vlm_pages == {1, 3}
    assert make_plan("png", ExtractionMode.VLM, [], 1) == ExtractionPlan(ExtractionMode.VLM)
    assert make_plan("jpg", ExtractionMode.AUTO, [], 1) == AUTO
    for file_type, mode, pages, reason in (
        ("png", ExtractionMode.BY_PAGE, [1], "mode_not_allowed"),
        ("docx", ExtractionMode.BY_PAGE, [1], "mode_not_allowed"),
        ("docx", ExtractionMode.VLM, [], "mode_not_allowed"),
        ("pdf", ExtractionMode.VLM, [], "mode_not_allowed"),
        ("pdf", ExtractionMode.BY_PAGE, [], "no_pages_selected"),
        ("pdf", ExtractionMode.BY_PAGE, [0, 2], "page_out_of_range"),
        ("pdf", ExtractionMode.BY_PAGE, [6], "page_out_of_range"),
    ):
        with pytest.raises(InvalidPlan, match=reason):
            make_plan(file_type, mode, pages, 5)
