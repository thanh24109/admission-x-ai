"""Reading the EPU corpus (app/services/epu_corpus.py) on a tiny corpus written to tmp_path."""

import csv
import json
from datetime import date

import pytest

from app.services.epu_corpus import CorpusError, content_hash, load_corpus, page_markdown

HEADER = [
    "id",
    "tieu_de",
    "loai",
    "chu_de",
    "so_hieu",
    "ngay_ban_hanh",
    "trang_thai",
    "thay_the_boi",
    "ghi_chu",
    "ngay_dang_web",
    "nguon",
    "file_goc_url",
    "file",
    "dinh_dang",
    "so_trang",
    "cach_trich",
    "ocr_conf",
    "dang",
    "so_chunk",
]


def _row(**values):
    row = dict.fromkeys(HEADER, "")
    row.update(
        id="qd-3685",
        tieu_de="Quy chế đào tạo trình độ đại học",
        loai="quy_dinh",
        chu_de="dao_tao",
        so_hieu="3685/QĐ-ĐHĐL",
        ngay_ban_hanh="2026-11-16",
        trang_thai="hieu_luc",
        nguon="https://sv.epu.edu.vn/x",
        file_goc_url="https://media.epu.edu.vn/x.pdf",
        file="tai_lieu/qd.pdf",
        so_trang="2",
        dang="theo_dieu",
    )
    row.update(values)
    return row


def _write(root, rows, chunks, markdown=True):
    (root / "data" / "markdown").mkdir(parents=True)
    (root / "tai_lieu").mkdir()
    with (root / "data" / "catalog.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=HEADER)
        writer.writeheader()
        writer.writerows(rows)
    for row in rows:
        (root / row["file"]).write_bytes(b"%PDF-1.7 test " + row["id"].encode())
        if markdown:
            (root / "data" / "markdown" / f"{row['id']}.md").write_text(
                '---\nid: "x"\n---\n\n# Tiêu đề\n<!-- trang 1 -->\nA\n<!-- trang 2 -->\nB\n',
                encoding="utf-8",
            )
    (root / "data" / "chunks.jsonl").write_text(
        "\n".join(json.dumps(c, ensure_ascii=False) for c in chunks), encoding="utf-8"
    )


CHUNK = {
    "chunk_id": "qd-3685#001",
    "doc_id": "qd-3685",
    "text": "Quy chế (số 3685)\n[Lưu ý hiệu lực: Đang áp dụng.]\nChương I > Điều 1. Phạm vi\n\n"
    "Điều 1. Phạm vi\n1. Quy chế này ...",
    "muc": "Chương I > Điều 1. Phạm vi",
    "trang_dau": 1,
    "trang_cuoi": 2,
}


def test_maps_metadata_chunks_and_cohorts(tmp_path) -> None:
    _write(tmp_path, [_row()], [CHUNK])
    [doc] = load_corpus(tmp_path)
    assert doc.code == "qd-3685" and doc.file_type == "pdf"
    meta = doc.metadata()
    assert meta["doc_type"] == "regulation" and meta["validity"] == "in_force"
    assert meta["structure_kind"] == "by_article" and meta["issued_on"] == date(2026, 11, 16)
    assert (meta["cohort_from"], meta["cohort_to"]) == (22, 99)
    assert doc.topic_name == "Đào tạo - Tốt nghiệp - Chuẩn đầu ra"
    [chunk] = doc.chunks
    assert chunk.heading == "Điều 1. Phạm vi" and chunk.parents == ["Chương I"]
    assert chunk.heading_path == "Chương I › Điều 1. Phạm vi"
    assert chunk.pages == [1, 2]
    assert chunk.body.startswith("Điều 1. Phạm vi") and chunk.text == CHUNK["text"]
    assert "<!-- page: 2 -->" in doc.markdown and "---" not in doc.markdown


def test_page_markdown_drops_front_matter_and_renames_markers() -> None:
    assert page_markdown("---\na: 1\n---\n\n<!-- trang 3 -->\nX") == "<!-- page: 3 -->\nX"


def test_content_hash_ignores_metadata_but_not_chunks(tmp_path) -> None:
    _write(tmp_path, [_row()], [CHUNK])
    [doc] = load_corpus(tmp_path)
    assert doc.content_sha256 == content_hash(doc.file_sha256, doc.markdown, doc.chunks)
    changed = [*doc.chunks]
    object.__setattr__(changed[0], "text", changed[0].text + " sửa")
    assert content_hash(doc.file_sha256, doc.markdown, changed) != doc.content_sha256


def test_superseded_and_transitional_validity(tmp_path) -> None:
    rows = [
        _row(),
        _row(
            id="qd-1835", file="tai_lieu/b.pdf", trang_thai="het_hieu_luc", thay_the_boi="qd-3685"
        ),
    ]
    chunks = [CHUNK, {**CHUNK, "chunk_id": "qd-1835#001", "doc_id": "qd-1835"}]
    _write(tmp_path, rows, chunks)
    docs = {d.code: d for d in load_corpus(tmp_path)}
    assert docs["qd-1835"].metadata()["validity"] == "superseded"
    assert docs["qd-1835"].superseded_by == "qd-3685"
    assert docs["qd-1835"].cohorts == (16, 21)


@pytest.mark.parametrize(
    ("row", "chunks", "expected"),
    [
        ({"chu_de": "khong_co"}, [CHUNK], "unknown chu_de"),
        ({"trang_thai": "la"}, [CHUNK], "unknown trang_thai"),
        ({}, [], "no chunks"),
        ({}, [CHUNK, {**CHUNK, "chunk_id": "x#1", "doc_id": "x"}], "unknown document x"),
        ({"thay_the_boi": "qd-9"}, [CHUNK], "thay_the_boi qd-9 unknown"),
    ],
)
def test_problems_stop_the_import(tmp_path, row, chunks, expected) -> None:
    _write(tmp_path, [_row(**row)], chunks)
    with pytest.raises(CorpusError) as error:
        load_corpus(tmp_path)
    assert any(expected in problem for problem in error.value.problems), error.value.problems


def test_missing_original_file_is_a_problem(tmp_path) -> None:
    _write(tmp_path, [_row()], [CHUNK])
    (tmp_path / "tai_lieu" / "qd.pdf").unlink()
    with pytest.raises(CorpusError) as error:
        load_corpus(tmp_path)
    assert any("original file not found" in p for p in error.value.problems)


def test_imported_documents_are_read_only() -> None:
    from app.db.models import KnowledgeDocument
    from app.services.knowledge_document_service import ImportedDocumentLocked, ensure_editable

    uploaded = KnowledgeDocument(origin="upload")
    assert ensure_editable(uploaded) is uploaded
    with pytest.raises(ImportedDocumentLocked) as error:
        ensure_editable(KnowledgeDocument(origin="epu_corpus", doc_code="qd-3685"))
    assert error.value.status_code == 409 and error.value.code == "imported_document_locked"


def _page_folders(root, folder="abc123"):
    data = root / "data"
    (data / "corrections").mkdir(parents=True, exist_ok=True)
    (data / "corrections" / "ma_file.json").write_text(
        json.dumps({"qd-3685": folder}), encoding="utf-8"
    )
    (data / "corrections" / "tu.json").write_text(
        json.dumps([[folder, 1, 10, "Quyêt", "Quyết"], [folder, 1, 40, "thê", "thể"]]),
        encoding="utf-8",
    )
    (data / "corrections" / "dong_bi_bo.txt").write_text(
        "qd-3685.2: rác\nqd-3685.2: rác nữa\n", encoding="utf-8"
    )
    pages = data / "pages" / folder
    pages.mkdir(parents=True)
    (pages / "p001.json").write_text(json.dumps({"page": 1, "method": "ocr", "conf": 91}))
    (pages / "p001.txt").write_text("Quyêt định thê", encoding="utf-8")
    (pages / "p002.json").write_text(json.dumps({"page": 2, "method": "text", "conf": None}))
    (pages / "p002.txt").write_text("B", encoding="utf-8")
    (data / "corrected" / folder).mkdir(parents=True)
    (data / "corrected" / folder / "p001.txt").write_text("Quyết định thể", encoding="utf-8")


def test_pages_record_method_confidence_and_corrections(tmp_path) -> None:
    from app.services.epu_corpus import _corrections_cache

    _corrections_cache.clear()
    _write(tmp_path, [_row(cach_trich="ocr", ocr_conf="91")], [CHUNK])
    _page_folders(tmp_path)
    [doc] = load_corpus(tmp_path)
    first, second = doc.pages
    assert (first.method, first.kind, first.status, first.confidence) == (
        "tesseract",
        "scan",
        "extracted",
        91,
    )
    assert first.original_text == "Quyêt định thê"
    assert first.warnings == ("ocr_corrected",)
    assert first.words_corrected == 2
    assert first.char_count == 1  # "A": text of page 1 in the final Markdown
    assert (second.method, second.original_text, second.lines_dropped) == ("pymupdf", None, 2)
    provenance = doc.provenance()
    assert provenance["extraction"] == "ocr" and provenance["ocr_conf"] == 91
    assert provenance["pages"] == {
        "total": 2,
        "by_method": {"tesseract": 1, "pymupdf": 1},
        "kept": 2,
        "corrected": 1,
        "words_corrected": 2,
        "lines_dropped": 2,
    }


def test_override_transcribes_or_drops_a_page(tmp_path) -> None:
    from app.services.epu_corpus import _corrections_cache

    _corrections_cache.clear()
    _write(tmp_path, [_row(cach_trich="ocr")], [CHUNK])
    _page_folders(tmp_path)
    overrides = tmp_path / "data" / "overrides" / "abc123"
    overrides.mkdir(parents=True)
    (overrides / "p001.md").write_text("| bảng | chép lại |", encoding="utf-8")
    (overrides / "p002.md").write_text("", encoding="utf-8")
    [doc] = load_corpus(tmp_path)
    first, second = doc.pages
    assert (first.method, first.warnings, first.words_corrected) == (
        "transcribed",
        ("transcribed_from_image",),
        0,
    )
    assert (second.status, second.warnings) == ("skipped", ("page_dropped",))


def test_documents_without_page_folders(tmp_path) -> None:
    from app.services.epu_corpus import _corrections_cache, load_pages, split_pages

    _corrections_cache.clear()
    assert split_pages("# T\n<!-- page: 2 -->\nA\n<!-- page: 3 -->\nB\n<!-- page: 2 -->\nC") == {
        2: "A\nC",
        3: "B",
    }
    image = load_pages(tmp_path, "hd-1", file_type="png", extraction="transcribed", markdown="X")
    assert [(p.kind, p.method, p.warnings) for p in image] == [
        ("image", "transcribed", ("transcribed_from_image", "whole_document"))
    ]
    docx = load_pages(tmp_path, "bm-1", file_type="docx", extraction="text", markdown="Mẫu")
    assert [(p.kind, p.method, p.char_count) for p in docx] == [("document", "native", 3)]
    slides = load_pages(
        tmp_path, "hd-2", file_type="pptx", extraction="text", markdown="<!-- page: 1 -->\nS"
    )
    assert [(p.page_no, p.method) for p in slides] == [(1, "native")]
