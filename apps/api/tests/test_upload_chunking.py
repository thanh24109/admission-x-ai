"""Uploaded documents are cleaned and cut like the EPU corpus (no DB, no network)."""

from __future__ import annotations

import csv
import json
import uuid
from collections import defaultdict
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.ai.ingestion import document_info
from app.ai.ingestion.epu_chunks import (
    DraftPage,
    build_chunks,
    chunk_text,
    clean_page,
    draft_lines,
    draft_pages,
)
from app.ai.ingestion.models import PageResult
from app.ai.ingestion.router import build_markdown
from app.db.models import (
    DocumentType,
    DocumentValidity,
    PageKind,
    PageMethod,
    PageStatus,
    StructureKind,
)
from app.services.index_service import _chunk
from app.services.review_service import plan_chunks

REPO = Path(__file__).resolve().parents[3]
DATA = REPO / "data"

REGULATION = """BỘ CÔNG THƯƠNG
TRƯỜNG ĐẠI HỌC ĐIỆN LỰC
Số: 1835/QĐ-ĐHĐL
Hà Nội, ngày 22 tháng 10 năm 2024
QUYẾT ĐỊNH
Ban hành Quy chế đào tạo trình độ đại học
Chương I
QUY ĐỊNH CHUNG
Điều 1. Phạm vi điều chỉnh và đối tượng áp dụng
1. Quy chế này quy định chung về chương trình đào tạo, tổ chức đào tạo và đánh giá kết quả học tập.
2. Quy chế này áp dụng đối với sinh viên đại học hệ chính quy của Trường Đại học Điện lực.
Điều 2. Chương trình đào tạo
1. Chương trình đào tạo gồm mục tiêu, chuẩn đầu ra, nội dung và phương pháp đánh giá.
Điều 3. Học phần và tín chỉ
1. Học phần là khối lượng kiến thức tương đối trọn vẹn, thuận tiện cho sinh viên tích lũy.
"""

FORM = """CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
ĐƠN XIN CẤP LẠI THẺ SINH VIÊN
Kính gửi: Phòng Công tác sinh viên Trường Đại học Điện lực
Họ và tên: .................................................
Mã sinh viên: ..............................................
Lý do xin cấp lại thẻ: ......................................
"""


def _lines(text: str, page: int | None = 1) -> list[tuple[int | None, str]]:
    return draft_lines([DraftPage(page, text)], scanned=False)


def test_a_regulation_is_cut_by_chapter_and_article() -> None:
    plan = build_chunks(_lines(REGULATION), doc_type=DocumentType.REGULATION, by_page=False)
    assert plan.structure == "theo_dieu" and plan.structure_kind == StructureKind.BY_ARTICLE
    labels = [chunk.label for chunk in plan.chunks]
    assert "Chương I QUY ĐỊNH CHUNG > Điều 1. Phạm vi điều chỉnh và đối tượng áp dụng" in labels
    article = plan.chunks[labels.index("Chương I QUY ĐỊNH CHUNG > Điều 3. Học phần và tín chỉ")]
    assert article.body.startswith("Điều 3. Học phần và tín chỉ")
    assert article.heading == "Điều 3. Học phần và tín chỉ"
    assert article.parents == ["Chương I QUY ĐỊNH CHUNG"]
    assert (article.page_from, article.page_to, article.pages) == (1, 1, [1])


def test_a_form_drops_the_national_motto_and_stays_in_one_chunk() -> None:
    plan = build_chunks(_lines(FORM), doc_type=DocumentType.FORM, by_page=True)
    assert plan.structure == "bieu_mau" and plan.structure_kind == StructureKind.FORM
    [chunk] = plan.chunks
    assert "CỘNG HÒA" not in chunk.body and "Độc lập" not in chunk.body
    assert "Mã sinh viên: ..." in chunk.body  # dot leaders shortened


def test_a_document_without_structure_has_no_kind() -> None:
    text = "Sinh viên cần mang theo thẻ khi vào thư viện của Trường và giữ trật tự chung."
    plan = build_chunks(_lines(text), doc_type=DocumentType.GUIDE, by_page=True)
    assert plan.structure == "tu_do" and plan.structure_kind is None
    assert [chunk.label for chunk in plan.chunks] == [""]


def test_noise_chunks_are_dropped() -> None:
    plan = build_chunks(_lines("Điều 1. A\nb c d\n"), doc_type=None, by_page=False)
    assert plan.chunks == []


def test_ocr_corrections_and_stamp_lines() -> None:
    cleaned = clean_page("QUYÉT ĐỊNH về học b\u1ed7ng\nĐ — ÂÈ;[ ®Ø\nĐiều 2. Hiệu lực", ocr=True)
    assert cleaned.text.splitlines()[0] == "QUYẾT ĐỊNH về học bổng"
    assert cleaned.dropped == ["Đ — ÂÈ;[ ®Ø"]
    # A text layer keeps every line; only the one-reading corrections apply.
    assert clean_page("QUYÉT ĐỊNH\nĐ — ÂÈ;[ ®Ø", ocr=False).text == "QUYẾT ĐỊNH\nĐ — ÂÈ;[ ®Ø"


def test_the_draft_goes_back_to_pages_with_their_provenance() -> None:
    pages = [
        PageResult(
            1, PageKind.TEXT, PageMethod.PYMUPDF, PageStatus.EXTRACTED, markdown="Trang một"
        ),
        PageResult(2, PageKind.SCAN, PageMethod.TESSERACT, PageStatus.EXTRACTED, markdown="Hai"),
        PageResult(3, PageKind.SCAN, PageMethod.GEMINI, PageStatus.EXTRACTED, markdown="| a |"),
    ]
    draft = build_markdown("Quy định", pages)
    parsed = draft_pages(draft, paged=True, raw_pages=[3], ocr_pages=[2])
    assert parsed == [
        DraftPage(1, "Trang một"),
        DraftPage(2, "Hai", ocr=True),
        DraftPage(3, "| a |", raw=True),
    ]
    # A DOCX has no pages: its chunks cite none.
    assert draft_pages(build_markdown("Đơn", pages[:1]), paged=False) == [
        DraftPage(None, "Trang một")
    ]


def test_the_review_cuts_a_regulation_like_the_corpus() -> None:
    draft = build_markdown(
        "Quy chế",
        [
            PageResult(
                1, PageKind.TEXT, PageMethod.PYMUPDF, PageStatus.EXTRACTED, markdown=REGULATION
            )
        ],
    )
    plan = plan_chunks(draft, file_type="pdf", doc_type=None, methods={1: "pymupdf"})
    assert plan.structure == "theo_dieu" and len(plan.chunks) >= 3


def test_the_chunk_text_reads_like_the_corpus() -> None:
    text = chunk_text(
        title="Quy chế đào tạo",
        issuing_number="1835/QĐ-ĐHĐL",
        validity=DocumentValidity.TRANSITIONAL,
        validity_note="Áp dụng cho khóa D16–D21.",
        label="Chương I > Điều 1. Phạm vi",
        body="Điều 1. Phạm vi …",
    )
    assert text == (
        "Quy chế đào tạo (số 1835/QĐ-ĐHĐL)\n"
        "[Lưu ý hiệu lực: Chỉ áp dụng cho một số khóa. Áp dụng cho khóa D16–D21.]\n"
        "Chương I > Điều 1. Phạm vi\n\nĐiều 1. Phạm vi …"
    )
    plain = chunk_text(
        title="Đơn",
        issuing_number=None,
        validity="in_force",
        validity_note=None,
        label="",
        body="x",
    )
    assert plain == "Đơn\n\nx"


def test_an_indexed_section_keeps_label_pages_and_code() -> None:
    document = SimpleNamespace(
        id=uuid.uuid4(),
        title="Quy chế đào tạo",
        issuing_number="1835/QĐ-ĐHĐL",
        doc_code="qd-1835",
        validity="in_force",
        validity_note=None,
    )
    section = SimpleNamespace(
        id=uuid.uuid4(),
        heading="Điều 1. Phạm vi",
        parents=["Chương I"],
        content="Điều 1. Phạm vi …",
        source_pages=[3, 2],
    )
    chunk = _chunk(document, section, 4)
    assert (chunk.chunk_no, chunk.chunk_key) == (5, "qd-1835#004")
    assert chunk.section_label == "Chương I > Điều 1. Phạm vi"
    assert chunk.heading_path == "Chương I › Điều 1. Phạm vi"
    assert (chunk.page_from, chunk.page_to, chunk.source_pages) == (2, 3, [2, 3])
    assert chunk.content.startswith("Quy chế đào tạo (số 1835/QĐ-ĐHĐL)\nChương I > Điều 1.")


def test_the_first_page_suggests_number_date_and_kind() -> None:
    info = document_info.guess(REGULATION)
    assert info.issuing_number == "1835/QĐ-ĐHĐL" and info.doc_code == "qd-1835"
    assert info.issued_on.isoformat() == "2024-10-22"
    assert info.doc_type == DocumentType.REGULATION
    assert document_info.guess(FORM).doc_type == DocumentType.FORM
    assert document_info.guess("", "Hướng dẫn đăng ký học phần").doc_type == DocumentType.GUIDE
    assert document_info.guess("Không có gì") == document_info.DocumentInfo()
    # The number of the header blurred by a stamp: a number of the legal grounds is not taken.
    blurred = (
        "Số:-ƑZ¿ /QĐ-ĐHĐL, Hà Nội, ngày//4 tháng ? năm 2023\nQUYẾT ĐỊNH\n"
        "Căn cứ Quyết định số 4010/QĐ-BCT ngày 06 tháng 10 năm 2016 của Bộ Công Thương;"
    )
    assert document_info.guess(blurred).issuing_number is None
    assert document_info.guess(blurred).issued_on is None
    assert document_info.code_of("2314/TB-ĐHĐL") == "tb-2314"
    assert document_info.code_of("3730 / HD-ĐHĐL") == "hd-3730"
    assert document_info.code_of("không số") is None


@pytest.mark.skipif(not (DATA / "chunks.jsonl").exists(), reason="EPU corpus not copied")
def test_the_corpus_pdfs_are_cut_exactly_as_crawldataepu_did() -> None:
    """Every corpus PDF read from its pages gives the corpus's chunks, word for word."""
    from app.ai.ingestion.pdf import lines_text

    codes = json.loads((DATA / "corrections" / "ma_file.json").read_text())
    catalog = list(csv.DictReader((DATA / "catalog.csv").open(encoding="utf-8-sig")))
    expected = defaultdict(list)
    for line in (DATA / "chunks.jsonl").open(encoding="utf-8"):
        chunk = json.loads(line)
        expected[chunk["doc_id"]].append(chunk)
    kinds = {
        "quy_dinh": DocumentType.REGULATION,
        "huong_dan": DocumentType.GUIDE,
        "bieu_mau": DocumentType.FORM,
    }
    checked = 0
    for row in catalog:
        folder = DATA / "pages" / codes.get(row["id"], "-")
        if (
            row["dinh_dang"] != "pdf"
            or row["cach_trich"] == "chep_tay_tu_anh"
            or not folder.exists()
        ):
            continue
        pages = []
        for meta_file in sorted(folder.glob("*.json")):
            meta = json.loads(meta_file.read_text())
            n = meta["page"]
            override = DATA / "overrides" / folder.name / f"p{n:03d}.md"
            corrected = DATA / "corrected" / folder.name / f"p{n:03d}.txt"
            if override.exists():
                pages.append(DraftPage(n, override.read_text(encoding="utf-8"), raw=True))
                continue
            source = corrected if corrected.exists() else meta_file.with_suffix(".txt")
            text = lines_text(source.read_text(encoding="utf-8"))
            pages.append(DraftPage(n, text, ocr=meta["method"] == "ocr"))
        plan = build_chunks(
            draft_lines(pages, scanned=row["cach_trich"] == "ocr"),
            doc_type=kinds[row["loai"]],
            by_page=row["loai"] != "quy_dinh",
        )
        assert plan.structure == row["dang"], row["id"]
        got = [(c.label or None, c.body, c.page_from, c.page_to) for c in plan.chunks]
        want = [
            (c["muc"], c["text"].partition("\n\n")[2].strip(), c["trang_dau"], c["trang_cuoi"])
            for c in expected[row["id"]]
        ]
        assert got == want, row["id"]
        checked += 1
    assert checked >= 30
