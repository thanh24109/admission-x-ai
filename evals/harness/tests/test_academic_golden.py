"""The mock academic corpus and its golden dataset stay consistent (offline, no DB)."""

import hashlib
from collections import Counter

import docx

from evals.academic.corpus import (
    CATEGORIES,
    FILES_DIR,
    MARKER,
    build_docx,
    check_renderable,
    load_corpus,
    load_manifest,
    markdown,
)
from evals.academic.golden import load_golden, validate

CORPUS = load_corpus()
CASES = load_golden()


def test_the_corpus_covers_every_category_and_is_marked_as_mock() -> None:
    assert {document.category for document in CORPUS} == set(CATEGORIES)
    assert len({document.key for document in CORPUS}) == len(CORPUS)
    for document in CORPUS:
        assert document.title.startswith("[Mẫu]"), document.key
        assert "không có giá trị áp dụng" in markdown(document)
    assert MARKER


def test_built_files_are_present_and_up_to_date() -> None:
    """`seed_mock_corpus --build` was run after the last change of every Markdown source."""
    manifest = load_manifest()
    assert set(manifest) == {document.key for document in CORPUS}
    for document in CORPUS:
        entry = manifest[document.key]
        assert entry["source_sha256"] == document.source_sha256, (
            f"rebuild {document.key}"
        )
        data = (FILES_DIR / entry["file"]).read_bytes()
        assert hashlib.sha256(data).hexdigest() == entry["sha256"], document.key


def test_documents_are_laid_out_as_administrative_documents() -> None:
    import io

    for document in CORPUS:
        body = docx.Document(io.BytesIO(build_docx(document))).element.body
        # Paragraphs and table cells (letterhead and signature are tables).
        text = "".join(node.text or "" for node in body.xpath(".//w:t"))
        assert "không có giá trị áp dụng" in text, document.key
        if document.kind != "ban-tin":
            assert "Độc lập - Tự do - Hạnh phúc" in text, document.key
            assert "(Đã ký)" in text, document.key


def test_documents_render_the_way_the_pipeline_reads_them() -> None:
    assert [
        problem for document in CORPUS for problem in check_renderable(document)
    ] == []


def test_the_golden_dataset_matches_the_corpus() -> None:
    assert validate(CASES, CORPUS) == []


def test_the_golden_dataset_covers_every_route() -> None:
    routes = Counter(case.route for case in CASES)
    assert routes["simple_retrieval"] >= 40
    assert routes["multi_step_retrieval"] >= 25
    assert routes["out_of_scope"] >= 8
    assert routes["uncertain"] >= 5
    assert any(case.expect == "handover" for case in CASES)
    cited = {evidence.doc for case in CASES for evidence in case.evidence}
    assert cited == {document.key for document in CORPUS}
