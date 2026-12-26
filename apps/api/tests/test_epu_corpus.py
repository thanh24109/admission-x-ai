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
