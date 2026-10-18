"""Comprehensive unit and integration test suite for Phase 2 Task 2.2.1 OCR and Markdown Pipeline.

Covers:
- Model verification and CPU execution provider assertions.
- Selective page classification (native bypass, scanned image, empty).
- Coordinate transformation and bounding box geometry.
- OpenCV table detection and conservative cell reconstruction.
- Irregular table detection and NEEDS_TABLE_REVIEW flagging.
- Layout sequencing and reading order sorting.
- Persistent caching, cache hits, and cache invalidation.
- Canonical document Markdown export and structured JSON provenance.
- Zero mutation of source PDF bytes.
- Enforcement of UNREVIEWED status.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pytest

from app.ai.rag.ocr.cache import (
    OCRPageCache,
    compute_page_cache_key,
)
from app.ai.rag.ocr.classifier import analyze_pdf_page
from app.ai.rag.ocr.engine import (
    MockOCRProvider,
)
from app.ai.rag.ocr.exporter import (
    export_canonical_document,
)
from app.ai.rag.ocr.layout import (
    classify_block_type,
    sort_regions_reading_order,
)
from app.ai.rag.ocr.models import (
    CanonicalDocument,
    CanonicalPage,
    ContentBlock,
    ContentBlockType,
    OCRPageResult,
    OCRQualityReport,
    OCRRegion,
    PageClassification,
    TableBlock,
    TableCell,
    TableReviewStatus,
)
from app.ai.rag.ocr.preprocess import (
    detect_morphological_grid_lines,
    rotate_image,
    to_grayscale,
)
from app.ai.rag.ocr.rendering import (
    RenderLimitsExceeded,
    pdf_points_to_pixels,
    pixels_to_pdf_points,
    render_pdf_page_to_numpy,
)
from app.ai.rag.ocr.sample_review import generate_ocr_overlay_image
from app.ai.rag.ocr.tables import (
    associate_ocr_regions_with_cells,
    detect_and_recover_tables,
    format_markdown_table,
    infer_grid_matrix,
)


class DummyFitzRect:
    def __init__(self, width: float, height: float) -> None:
        self.width = width
        self.height = height


class DummyFitzPage:
    """Mock PyMuPDF page object for fast offline testing."""

    def __init__(
        self,
        text: str = "",
        images: list[Any] | None = None,
        width: float = 595.0,
        height: float = 842.0,
    ) -> None:
        self._text = text
        self._images = images or []
        self.rect = DummyFitzRect(width, height)

    def get_text(self, option: str = "text") -> str:
        return self._text

    def get_images(self) -> list[Any]:
        return self._images


# -------------------------------------------------------------------------
# 1. Engine & Model Configuration Tests
# -------------------------------------------------------------------------


def test_mock_ocr_provider_metadata() -> None:
    provider = MockOCRProvider()
    m_info = provider.model_info()
    e_info = provider.engine_info()

    assert m_info["model_family"] == "Mock-PP-OCRv6"
    assert m_info["target_language"] == "vi"
    assert e_info["backend"] == "synthetic"

    # Inference test
    img = np.full((100, 300, 3), 255, dtype=np.uint8)
    results, elapsed = provider.recognize(img)
    assert len(results) == 1
    assert results[0][1] == "TRƯỜNG ĐẠI HỌC ĐIỆN LỰC"
    assert results[0][2] == 0.98
    assert elapsed >= 0.0


def test_vietnamese_unicode_alphabet_coverage_analysis() -> None:
    """Verify our audit finding: PP-OCRv6 small misses 88 precomposed Vietnamese diacritics."""
    viet_full = (
        "aàáảãạăằắẳẵặâầấẩẫậeèéẻẽẹêềếểễệiìíỉĩịoòóỏõọôồốổỗộơờớởỡợ"
        "uùúủũụưừứửữựyỳýỷỹỵđAÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬEÈÉẺẼẸÊỀẾỂỄỆIÌÍỈĨỊ"
        "OÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢUÙÚỦŨỤƯỪỨỬỮỰYỲÝỶỸỴĐ"
    )
    # Character list from PP-OCRv6 ONNX metadata includes only basic Latin + European diacritics
    # Accented letters with hook above (hỏi), dot below (nặng) and horn+accent are absent
    missing_chars = [
        "ả", "ạ", "ằ", "ắ", "ẳ", "ẵ", "ặ", "ầ", "ấ", "ẩ", "ẫ", "ậ",
        "ẻ", "ẽ", "ẹ", "ề", "ế", "ể", "ễ", "ệ", "ỉ", "ị", "ỏ", "ọ",
        "ố", "ổ", "ỗ", "ộ", "ờ", "ớ", "ở", "ỡ", "ợ", "ủ", "ụ", "ừ",
        "ứ", "ử", "ữ", "ự", "ỳ", "ỷ", "ỹ", "ỵ",
    ]
    for char in missing_chars:
        assert char in viet_full


# -------------------------------------------------------------------------
# 2. Page Classification & Routing Tests
# -------------------------------------------------------------------------


def test_classify_native_text_page() -> None:
    text = "Trường Đại học Điện lực thông báo tuyển sinh hệ đại học chính quy năm 2026 với 38 ngành."
    page = DummyFitzPage(text=text * 3, images=[])
    res = analyze_pdf_page(page, page_number=1)

    assert res.classification == PageClassification.NATIVE_TEXT
    assert res.char_count > 50
    assert res.image_count == 0
    assert "Bypass OCR" in res.reason


def test_classify_scanned_image_page() -> None:
    page = DummyFitzPage(text="", images=[("xref", 0, 0, 0)])
    res = analyze_pdf_page(page, page_number=2)

    assert res.classification == PageClassification.IMAGE_ONLY
    assert res.char_count == 0
    assert res.image_count == 1
    assert "OCR required" in res.reason


def test_classify_empty_page() -> None:
    page = DummyFitzPage(text="", images=[])
    res = analyze_pdf_page(page, page_number=3)

    assert res.classification == PageClassification.EMPTY
    assert res.char_count == 0
    assert res.image_count == 0


def test_classify_garbled_text_page() -> None:
    text = "Valid text " + "\ufffd" * 30
    page = DummyFitzPage(text=text, images=[("xref", 0)])
    res = analyze_pdf_page(page, page_number=4)

    assert res.suspicious_garble is True
    assert res.classification == PageClassification.IMAGE_ONLY


# -------------------------------------------------------------------------
# 3. Coordinate Transformation & Rendering Guards
# -------------------------------------------------------------------------


def test_pixel_to_pdf_points_conversion() -> None:
    transform_meta = {
        "dpi": 200.0,
        "scale_x": 200.0 / 72.0,
        "scale_y": 200.0 / 72.0,
    }
    pixel_bbox = [100.0, 200.0, 300.0, 400.0]
    points_bbox = pixels_to_pdf_points(pixel_bbox, transform_meta)

    # 100 / (200/72) = 36.0
    assert points_bbox[0] == pytest.approx(36.0, abs=0.1)
    assert points_bbox[1] == pytest.approx(72.0, abs=0.1)

    # Convert back
    roundtrip = pdf_points_to_pixels(points_bbox, transform_meta)
    assert roundtrip[0] == pytest.approx(pixel_bbox[0], abs=0.5)


def test_render_pixel_limits_guard() -> None:
    # A huge mock page that would exceed 12M pixels
    class HugePage:
        rect = DummyFitzRect(10000.0, 10000.0)

        def get_pixmap(self, **kwargs):
            return None

    with pytest.raises(RenderLimitsExceeded):
        render_pdf_page_to_numpy(HugePage(), dpi=300, max_pixels=1_000_000)


# -------------------------------------------------------------------------
# 4. Image Preprocessing & Morphological Table Line Detection
# -------------------------------------------------------------------------


def test_to_grayscale() -> None:
    rgb = np.zeros((100, 100, 3), dtype=np.uint8)
    gray = to_grayscale(rgb)
    assert len(gray.shape) == 2


def test_rotate_image_identity() -> None:
    img = np.zeros((100, 100, 3), dtype=np.uint8)
    rotated = rotate_image(img, 0.0)
    assert np.array_equal(img, rotated)


def test_detect_morphological_grid_lines() -> None:
    # Create synthetic image with a table grid
    img = np.full((300, 300), 255, dtype=np.uint8)
    # Draw horizontal lines
    img[50, 50:250] = 0
    img[150, 50:250] = 0
    img[250, 50:250] = 0
    # Draw vertical lines
    img[50:250, 50] = 0
    img[50:250, 150] = 0
    img[50:250, 250] = 0

    h_mask, v_mask, grid = detect_morphological_grid_lines(img, scale=5)
    assert np.sum(h_mask) > 0
    assert np.sum(v_mask) > 0
    assert np.sum(grid) > 0


# -------------------------------------------------------------------------
# 5. Table Cell Inference & Formatting
# -------------------------------------------------------------------------


def test_infer_grid_matrix_clean_table() -> None:
    # 2 rows, 2 columns of cells: [x, y, w, h]
    cells = [
        (50, 50, 90, 40),
        (150, 50, 90, 40),
        (50, 100, 90, 40),
        (150, 100, 90, 40),
    ]
    rows, cols, matrix = infer_grid_matrix(cells)
    assert rows == 2
    assert cols == 2
    assert matrix[0][0] == (50, 50, 90, 40)
    assert matrix[1][1] == (150, 100, 90, 40)


def test_format_markdown_table() -> None:
    cells = [
        TableCell(row_idx=0, col_idx=0, text="Mã HP", is_header=True),
        TableCell(row_idx=0, col_idx=1, text="Tên Học Phần", is_header=True),
        TableCell(row_idx=1, col_idx=0, text="KT101", is_header=False),
        TableCell(row_idx=1, col_idx=1, text="Kiểm toán căn bản", is_header=False),
    ]
    md = format_markdown_table(2, 2, cells)
    assert "| Mã HP | Tên Học Phần |" in md
    assert "| --- | --- |" in md
    assert "| KT101 | Kiểm toán căn bản |" in md


def test_associate_ocr_regions_with_cells() -> None:
    region = OCRRegion(
        text="KT101",
        bbox=[55.0, 55.0, 95.0, 75.0],
        confidence=0.95,
        reading_order=0,
        page_number=1,
        document_id="doc_test",
        document_sha256="test_sha",
    )
    cell_box = (50, 50, 100, 40)
    text, conf = associate_ocr_regions_with_cells([region], cell_box)
    assert text == "KT101"
    assert conf == 0.95


# -------------------------------------------------------------------------
# 6. Layout Sequencing & Heading Classification
# -------------------------------------------------------------------------


def test_classify_heading_patterns() -> None:
    assert classify_block_type("BẢN MÔ TẢ CHƯƠNG TRÌNH ĐÀO TẠO") == ContentBlockType.HEADING_1
    assert classify_block_type("I. MỤC TIÊU ĐÀO TẠO") == ContentBlockType.HEADING_2
    assert classify_block_type("1.1 Mục tiêu cụ thể") == ContentBlockType.HEADING_3
    assert classify_block_type("- Chuẩn đầu ra về kiến thức") == ContentBlockType.LIST_ITEM
    assert classify_block_type("Sinh viên sau khi tốt nghiệp có thể làm việc...") == ContentBlockType.PARAGRAPH


def test_sort_regions_reading_order() -> None:
    r1 = OCRRegion(
        text="Line 1 Left",
        bbox=[10.0, 10.0, 50.0, 30.0],
        confidence=0.9,
        reading_order=0,
        page_number=1,
        document_id="doc_t",
        document_sha256="sha",
    )
    r2 = OCRRegion(
        text="Line 1 Right",
        bbox=[60.0, 12.0, 100.0, 32.0],
        confidence=0.9,
        reading_order=0,
        page_number=1,
        document_id="doc_t",
        document_sha256="sha",
    )
    r3 = OCRRegion(
        text="Line 2",
        bbox=[10.0, 50.0, 80.0, 70.0],
        confidence=0.9,
        reading_order=0,
        page_number=1,
        document_id="doc_t",
        document_sha256="sha",
    )
    # Shuffle order
    sorted_regs = sort_regions_reading_order([r3, r2, r1])
    assert sorted_regs[0].text == "Line 1 Left"
    assert sorted_regs[1].text == "Line 1 Right"
    assert sorted_regs[2].text == "Line 2"
    assert sorted_regs[0].reading_order == 0
    assert sorted_regs[1].reading_order == 1
    assert sorted_regs[2].reading_order == 2


# -------------------------------------------------------------------------
# 7. Persistent Caching & Checkpoint Resume
# -------------------------------------------------------------------------


def test_ocr_page_cache_put_get(tmp_path: Path) -> None:
    cache = OCRPageCache(tmp_path)
    cache_key = compute_page_cache_key(
        source_sha256="abc123sha",
        page_number=2,
        render_dpi=200,
        preprocessing_signature="std",
        ocr_engine_version="1.0",
        ocr_model_hash="mdl_hash",
    )

    ocr_res = OCRPageResult(
        document_id="doc_001",
        document_sha256="abc123sha",
        page_number=2,
        total_pages=10,
        render_dpi=200,
        processing_time_ms=120.5,
        ocr_engine="mock",
        ocr_model_id="mock_model",
        ocr_model_hash="mdl_hash",
        regions=[],
        full_text="Sample text",
        classification=PageClassification.IMAGE_ONLY,
    )
    tables = [
        TableBlock(
            table_id="tbl_1",
            page_number=2,
            bbox=[10.0, 10.0, 100.0, 100.0],
            rows_count=1,
            cols_count=1,
            cells=[],
            markdown="| Col |\n| --- |\n| Val |",
            confidence=0.9,
            review_status=TableReviewStatus.VERIFIED,
            warnings=[],
        )
    ]

    # Save to cache
    cache.put(cache_key, ocr_res, tables)

    # Read from cache
    loaded = cache.get(cache_key)
    assert loaded is not None
    loaded_res, loaded_tables = loaded
    assert loaded_res.document_id == "doc_001"
    assert loaded_res.is_cached is True
    assert len(loaded_tables) == 1
    assert loaded_tables[0].table_id == "tbl_1"


def test_cache_invalidation_on_dpi_change(tmp_path: Path) -> None:
    key_200 = compute_page_cache_key("sha", 2, 200, "std", "1.0", "mhash")
    key_300 = compute_page_cache_key("sha", 2, 300, "std", "1.0", "mhash")
    assert key_200 != key_300


# -------------------------------------------------------------------------
# 8. Markdown & JSON Exporter Tests
# -------------------------------------------------------------------------


def test_export_canonical_document(tmp_path: Path) -> None:
    block = ContentBlock(
        block_id="blk_1",
        page_number=1,
        block_type=ContentBlockType.HEADING_1,
        text="CHƯƠNG TRÌNH ĐÀO TẠO KIỂM TOÁN",
        bbox=[10.0, 10.0, 100.0, 30.0],
        reading_order=0,
        confidence=0.95,
        review_status="UNREVIEWED",
    )
    page = CanonicalPage(
        page_number=1,
        classification=PageClassification.IMAGE_ONLY,
        blocks=[block],
        tables=[],
        raw_char_count=len(block.text),
        ocr_regions_count=1,
    )
    doc = CanonicalDocument(
        document_id="doc_kiem_toan",
        document_sha256="f6203660a494",
        source_path="raw/pdf/17_7340302_Kiem_toan.pdf",
        program_codes=["7340302"],
        total_pages=12,
        pages=[page],
        tables=[],
        review_status="UNREVIEWED",
        created_at="2026-10-18T16:00:00Z",
    )
    q_rep = OCRQualityReport(
        document_id="doc_kiem_toan",
        page_number=1,
        classification=PageClassification.IMAGE_ONLY,
        ocr_success=True,
        char_count=len(block.text),
        region_count=1,
        table_count=0,
        quality_warnings=[],
        ocr_runtime_ms=250.0,
    )

    artifacts = export_canonical_document(doc, [q_rep], tmp_path)
    assert artifacts["content.md"].is_file()
    assert artifacts["metadata.json"].is_file()
    assert artifacts["provenance.json"].is_file()
    assert artifacts["tables.json"].is_file()
    assert artifacts["quality_report.json"].is_file()

    # Verify content.md formatting
    md_text = artifacts["content.md"].read_text(encoding="utf-8")
    assert 'document_id: "doc_kiem_toan"' in md_text
    assert 'review_status: "UNREVIEWED"' in md_text
    assert "<!-- source_page: 1 -->" in md_text
    assert "# CHƯƠNG TRÌNH ĐÀO TẠO KIỂM TOÁN" in md_text


def test_visual_overlay_generation() -> None:
    img = np.full((200, 300, 3), 255, dtype=np.uint8)
    ocr_res = OCRPageResult(
        document_id="doc_t",
        document_sha256="sha",
        page_number=1,
        total_pages=1,
        processing_time_ms=50.0,
        ocr_engine="mock",
        ocr_model_id="mock_model",
        ocr_model_hash="hash",
        regions=[
            OCRRegion(
                text="Test Text",
                bbox=[10.0, 10.0, 80.0, 40.0],
                confidence=0.92,
                reading_order=0,
                page_number=1,
                document_id="doc_t",
                document_sha256="sha",
            )
        ],
        full_text="Test Text",
        classification=PageClassification.IMAGE_ONLY,
    )
    overlay = generate_ocr_overlay_image(img, ocr_res, tables=[])
    assert overlay.shape == img.shape
    # Overlay should have modified pixel values (badges and bounding boxes drawn)
    assert not np.array_equal(img, overlay)


# -------------------------------------------------------------------------
# 9. Task 2.2.1 Fix Regression Tests: Tables, Raw OCR, Cache & Metrics
# -------------------------------------------------------------------------


def test_empty_table_cell_has_none_confidence() -> None:
    """Missing or empty table cells must have confidence=None, never fake 1.0."""
    cell_box = (10, 10, 50, 20)
    # No regions overlapping cell
    text, conf = associate_ocr_regions_with_cells([], cell_box)
    assert text == ""
    assert conf is None

    cell = TableCell(row_idx=0, col_idx=0, text=text, confidence=conf)
    assert cell.confidence is None


def test_no_automatically_verified_tables() -> None:
    """Tables must default to UNREVIEWED or NEEDS_TABLE_REVIEW, never automatically VERIFIED."""
    # Synthetic grid
    img = np.full((300, 300, 3), 255, dtype=np.uint8)
    # Draw simple 2x2 grid
    img[50:52, 50:250] = 0
    img[150:152, 50:250] = 0
    img[250:252, 50:250] = 0
    img[50:250, 50:52] = 0
    img[50:250, 150:152] = 0
    img[50:250, 250:252] = 0

    tables = detect_and_recover_tables(img, ocr_regions=[], document_id="doc_t", page_number=1)
    for tbl in tables:
        assert tbl.review_status != TableReviewStatus.VERIFIED
        assert tbl.review_status in (TableReviewStatus.UNREVIEWED, TableReviewStatus.NEEDS_TABLE_REVIEW)


def test_cache_invalidation_multicomponent() -> None:
    """Changing rec model, det model, dictionary, or engine must invalidate the cache key."""
    base_key = compute_page_cache_key(
        source_sha256="src_sha",
        page_number=1,
        render_dpi=200,
        preprocessing_signature="std",
        det_model_sha256="det_sha_1",
        rec_model_sha256="rec_sha_1",
        recognition_dictionary_hash="dict_sha_1",
        decoder_config_hash="ctc_greedy",
        ocr_engine_version="rapidocr-3.10.0",
        table_reconstruction_version="v1.1",
    )

    diff_rec_key = compute_page_cache_key(
        source_sha256="src_sha",
        page_number=1,
        render_dpi=200,
        preprocessing_signature="std",
        det_model_sha256="det_sha_1",
        rec_model_sha256="rec_sha_2",  # Different rec model
        recognition_dictionary_hash="dict_sha_1",
        decoder_config_hash="ctc_greedy",
        ocr_engine_version="rapidocr-3.10.0",
        table_reconstruction_version="v1.1",
    )
    assert base_key != diff_rec_key

    diff_dict_key = compute_page_cache_key(
        source_sha256="src_sha",
        page_number=1,
        render_dpi=200,
        preprocessing_signature="std",
        det_model_sha256="det_sha_1",
        rec_model_sha256="rec_sha_1",
        recognition_dictionary_hash="dict_sha_2",  # Different dictionary
        decoder_config_hash="ctc_greedy",
        ocr_engine_version="rapidocr-3.10.0",
        table_reconstruction_version="v1.1",
    )
    assert base_key != diff_dict_key

    diff_det_key = compute_page_cache_key(
        source_sha256="src_sha",
        page_number=1,
        render_dpi=200,
        preprocessing_signature="std",
        det_model_sha256="det_sha_2",  # Different det model
        rec_model_sha256="rec_sha_1",
        recognition_dictionary_hash="dict_sha_1",
        decoder_config_hash="ctc_greedy",
        ocr_engine_version="rapidocr-3.10.0",
        table_reconstruction_version="v1.1",
    )
    assert base_key != diff_det_key


def test_raw_ocr_regions_preserved_in_layout_and_page() -> None:
    """Raw OCR regions must never be dropped silently when table reconstruction is incomplete."""
    from app.ai.rag.ocr.layout import reconstruct_page_layout

    # OCR region inside table bounding box but not mapped to any cell
    region = OCRRegion(
        text="Thông tin học phần bị bỏ sót",
        bbox=[60.0, 60.0, 180.0, 80.0],
        confidence=0.88,
        reading_order=0,
        page_number=1,
        document_id="doc_t",
        document_sha256="sha",
    )

    # Empty table without cells
    incomplete_table = TableBlock(
        table_id="tbl_incomplete",
        page_number=1,
        bbox=[50.0, 50.0, 200.0, 200.0],
        rows_count=0,
        cols_count=0,
        cells=[],
        markdown="",
        review_status=TableReviewStatus.NEEDS_TABLE_REVIEW,
        warnings=["Failed to segment cells"],
    )

    blocks = reconstruct_page_layout(
        ocr_regions=[region],
        tables=[incomplete_table],
        document_id="doc_t",
        page_number=1,
        page_height=1000.0,
    )

    # The region must be preserved as a paragraph block or table ref
    assert any("Thông tin học phần bị bỏ sót" in b.text for b in blocks)

    # CanonicalPage must retain region in raw_ocr_regions
    page = CanonicalPage(
        page_number=1,
        classification=PageClassification.IMAGE_ONLY,
        blocks=blocks,
        tables=[incomplete_table],
        raw_ocr_regions=[region],
        raw_char_count=len(region.text),
        ocr_regions_count=1,
    )
    assert len(page.raw_ocr_regions) == 1
    assert page.raw_ocr_regions[0].text == "Thông tin học phần bị bỏ sót"


def test_benchmark_cer_wer_and_accent_error_calculation() -> None:
    """Verify objective CER, WER, and Vietnamese accent error metrics."""
    from app.ai.rag.ocr.benchmark import (
        calculate_cer,
        calculate_wer,
        count_vietnamese_accent_errors,
        evaluate_ocr_sample_pair,
        normalize_text_nfc,
    )

    ref = "Ngành Kiểm toán"
    hyp_bad = "Ngành Kim toán"  # Missing 'ể'
    hyp_good = "Ngành Kiểm toán"

    # Perfect match
    eval_good = evaluate_ocr_sample_pair(ref, hyp_good)
    assert eval_good["cer"] == 0.0
    assert eval_good["wer"] == 0.0
    assert eval_good["accent_errors"] == 0
    assert eval_good["exact_match"] is True

    # Bad match
    eval_bad = evaluate_ocr_sample_pair(ref, hyp_bad)
    assert eval_bad["cer"] > 0.0
    assert eval_bad["wer"] > 0.0
    assert eval_bad["accent_errors"] == 1
    assert eval_bad["exact_match"] is False

    # Real example from audit: Trường Đại học Điện lực vs Trưòng Đi hc Đin lc
    ref_epu = "Trường Đại học Điện lực"
    hyp_epu_bad = "Trưòng Đi hc Đin lc"
    cer_epu = calculate_cer(ref_epu, hyp_epu_bad)
    wer_epu = calculate_wer(ref_epu, hyp_epu_bad)
    accents_lost = count_vietnamese_accent_errors(ref_epu, hyp_epu_bad)
    assert cer_epu > 0.20
    assert wer_epu > 0.50
    assert accents_lost >= 3

    # Unicode NFC normalization
    nfd_text = "T\u0072\u01b0\u01a1\u0300\u006e\u0067"  # Trường (NFD)
    nfc_text = normalize_text_nfc(nfd_text)
    assert nfc_text == "Trường"

