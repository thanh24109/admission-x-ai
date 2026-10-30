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
    WARN_MERGED_CELLS,
    WARN_NEEDS_VLM,
    WARN_UNREADABLE_TEXT_LAYER,
)
from app.ai.ingestion.router import (
    EmptyDocument,
    UnsupportedForExtraction,
    build_markdown,
    count_pages,
    open_source,
    overall_status,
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


def _extract(file_type: str, data: bytes):
    source = open_source(file_type, data)
    try:
        return [source.extract_page(n) for n in range(1, source.page_count + 1)]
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
        PageMethod.MARKITDOWN,
        PageStatus.EXTRACTED,
    )
    assert "Đơn xin cấp học bổng" in plain.markdown and "| Họ và tên" in plain.markdown
    assert plain.warnings == []
    [merged] = _extract("docx", _docx(merged=True))
    assert merged.warnings == [WARN_MERGED_CELLS]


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
