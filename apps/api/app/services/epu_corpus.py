"""Reads the EPU document corpus built by crawldataepu (docs/rag-epu/PLAN.md R1). No DB, no IO
beyond the corpus folder.

The corpus holds the school's real documents, already cleaned and chunked by document kind:

    data/catalog.csv     one row per document (metadata, validity, links, original file path)
    data/chunks.jsonl    the chunks: text (title line + validity note + label, blank line, body),
                         Điều / mục label, first and last page
    data/markdown/*.md   the full text with front matter and `<!-- trang N -->` page markers
    data/index/chunks.*  BGE-M3 vectors of the chunks (keyed by the SHA-1 of their text), none
                         for superseded documents
    tai_lieu/...         the original files

`load_corpus` checks it and maps the corpus vocabulary (Vietnamese codes) onto the columns of
Alembic 0017. scripts/import_epu_corpus.py writes the result into the knowledge base: the
chunks are imported as they are (decision Q2), never re-extracted.
"""

from __future__ import annotations

import csv
import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from app.db.models import DocumentType, DocumentValidity, StructureKind
from app.services.storage import ALLOWED_FILE_TYPES, MAX_FILE_BYTES

CORPUS_KEYWORD = "kho-van-ban-epu"

VALIDITY = {
    "hieu_luc": DocumentValidity.IN_FORCE,
    "chuyen_tiep": DocumentValidity.TRANSITIONAL,
    "can_kiem_tra": DocumentValidity.TO_VERIFY,
    "het_hieu_luc": DocumentValidity.SUPERSEDED,
}
DOC_TYPES = {
    "quy_dinh": DocumentType.REGULATION,
    "huong_dan": DocumentType.GUIDE,
    "bieu_mau": DocumentType.FORM,
}
STRUCTURES = {
    "theo_dieu": StructureKind.BY_ARTICLE,
    "theo_de_muc": StructureKind.BY_HEADING,
    "theo_buoc": StructureKind.BY_STEP,
    "bieu_mau": StructureKind.FORM,
}
# Topics of the corpus (crawldataepu scripts/registry.py CHU_DE): one document category each.
TOPICS = {
    "dao_tao": "Đào tạo - Tốt nghiệp - Chuẩn đầu ra",
    "thi_danh_gia": "Thi và đánh giá học phần",
    "ren_luyen": "Đánh giá kết quả rèn luyện",
    "ctsv": "Công tác sinh viên - Khen thưởng - Kỷ luật",
    "van_hoa": "Văn hóa học đường - Trang phục",
    "hoc_bong": "Học bổng",
    "hoc_phi": "Học phí",
    "mien_giam": "Miễn giảm học phí - Hỗ trợ chi phí học tập",
    "ktx": "Ký túc xá",
    "thu_vien": "Thư viện",
    "tu_van": "Cố vấn học tập - Tư vấn học đường",
    "email": "Email EPU",
    "bhyt": "Bảo hiểm y tế",
    "giay_xac_nhan": "Giấy xác nhận",
    "bao_luu": "Bảo lưu - Quay lại học - Thôi học",
    "cong_thong_tin": "Cổng thông tin - App OneUni - Học trực tuyến",
}
# Training regulations by cohort (Dxx = enrolled in 2005 + xx), crawldataepu chatbot/tim_kiem.py.
COHORTS = {
    "qd-1688": (0, 15),
    "qd-752": (0, 15),
    "qd-1835": (16, 21),
    "qd-3685": (22, 99),
}

LABEL_SEPARATOR = " > "
PATH_SEPARATOR = " › "  # heading paths of the document pipeline (app/ai/ingestion/sections.py)
_PAGE_MARKER = re.compile(r"<!--\s*trang\s+(\d+)\s*-->")
_FRONT_MATTER = re.compile(r"\A---\n.*?\n---\n", re.DOTALL)


class CorpusError(Exception):
    """The corpus folder is incomplete or inconsistent; nothing should be imported."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__(f"{len(problems)} problem(s) in the corpus")
        self.problems = problems


@dataclass(frozen=True)
class CorpusChunk:
    key: str  # "qd-3685#005"
    label: str  # "Chương I … > Điều 1. …"
    text: str  # embedded and searched as it is (title, validity note, label, body)
    body: str  # the text after the header: the section content
    page_from: int | None
    page_to: int | None

    @property
    def parts(self) -> list[str]:
        return [part.strip() for part in self.label.split(LABEL_SEPARATOR) if part.strip()]

    @property
    def heading(self) -> str:
        return self.parts[-1] if self.parts else ""

    @property
    def parents(self) -> list[str]:
        return self.parts[:-1]

    @property
    def heading_path(self) -> str:
        return PATH_SEPARATOR.join(self.parts)

    @property
    def pages(self) -> list[int]:
        if self.page_from is None:
            return []
        return list(range(self.page_from, (self.page_to or self.page_from) + 1))


@dataclass(frozen=True)
class CorpusDocument:
    code: str  # "qd-3685"
    title: str
    doc_type: DocumentType
    topic: str
    issuing_number: str | None
    issued_on: date | None
    posted_on: date | None
    validity: DocumentValidity
    superseded_by: str | None
    validity_note: str | None
    source_url: str | None
    original_file_url: str | None
    structure_kind: StructureKind | None
    page_count: int | None
    file_path: Path
    file_type: str
    markdown: str  # without front matter, page markers as `<!-- page: N -->`
    chunks: list[CorpusChunk] = field(default_factory=list)
    file_sha256: str = ""
    content_sha256: str = ""

    @property
    def topic_name(self) -> str:
        return TOPICS[self.topic]

    @property
    def cohorts(self) -> tuple[int, int] | None:
        return COHORTS.get(self.code)

    @property
    def file_name(self) -> str:
        return self.file_path.name

    def metadata(self) -> dict[str, object]:
        """Column values of knowledge_documents written by the importer (Alembic 0017)."""
        cohort_from, cohort_to = self.cohorts or (None, None)
        return {
            "doc_code": self.code,
            "doc_type": self.doc_type.value,
            "issuing_number": self.issuing_number,
            "issued_on": self.issued_on,
            "posted_on": self.posted_on,
            "validity": self.validity.value,
            "superseded_by": self.superseded_by,
            "validity_note": self.validity_note,
            "source_url": self.source_url,
            "original_file_url": self.original_file_url,
            "structure_kind": self.structure_kind.value if self.structure_kind else None,
            "cohort_from": cohort_from,
            "cohort_to": cohort_to,
        }

    @property
    def description(self) -> str:
        parts = [self.issuing_number or "", self.validity_note or ""]
        return " · ".join(part for part in parts if part)


def _blank(value: str | None) -> str | None:
    value = (value or "").strip()
    return value or None


def _date(value: str | None) -> date | None:
    value = _blank(value)
    return date.fromisoformat(value) if value else None


def _int(value: object) -> int | None:
    if value is None or value == "":
        return None
    return int(value)


def page_markdown(markdown: str) -> str:
    """Corpus Markdown → pipeline Markdown: no front matter, `<!-- page: N -->` markers."""
    body = _FRONT_MATTER.sub("", markdown.replace("\r\n", "\n"), count=1).lstrip("\n")
    return _PAGE_MARKER.sub(lambda m: f"<!-- page: {m[1]} -->", body)


def _split_chunk_text(text: str) -> str:
    """Body of a chunk: the header (title, validity note, label) ends at the first blank line."""
    _, sep, body = text.partition("\n\n")
    return body.strip() if sep else text.strip()


def content_hash(file_sha256: str, markdown: str, chunks: list[CorpusChunk]) -> str:
    """Changes when the file, the text or a chunk changes; metadata alone does not count."""
    digest = hashlib.sha256()
    digest.update(file_sha256.encode())
    digest.update(markdown.encode("utf-8"))
    for chunk in chunks:
        payload = [chunk.key, chunk.label, chunk.text, chunk.page_from, chunk.page_to]
        digest.update(json.dumps(payload, ensure_ascii=False).encode("utf-8"))
    return digest.hexdigest()


def load_vectors(root: Path) -> dict[str, list[float]]:
    """Precomputed BGE-M3 vectors of crawldataepu (chatbot/nhung.py): SHA-1 of the text → vector.

    Empty when the index is missing; the importer then computes the vectors itself.
    """
    index = Path(root) / "data" / "index"
    keys_file, vectors_file = index / "chunks.json", index / "chunks.npy"
    if not keys_file.is_file() or not vectors_file.is_file():
        return {}
    import numpy as np

    keys = json.loads(keys_file.read_text(encoding="utf-8"))
    vectors = np.load(vectors_file)
    if len(keys) != len(vectors):
        raise CorpusError([f"{index}: {len(keys)} keys but {len(vectors)} vectors"])
    return {key: vector.astype(float).tolist() for key, vector in zip(keys, vectors, strict=True)}


def text_key(text: str) -> str:
    """Key of a chunk text in data/index/chunks.json."""
    return hashlib.sha1(text.encode("utf-8")).hexdigest()


def load_corpus(root: Path, files_root: Path | None = None) -> list[CorpusDocument]:
    """Every document of the corpus with its chunks, checked; raises CorpusError otherwise.

    `files_root`: where the original files (catalog column `file`, "tai_lieu/...") are, when
    they are not next to `data/` (the repo keeps data/ but not the 272 MB of originals).
    """
    root = Path(root)
    files_root = Path(files_root) if files_root is not None else root
    catalog = root / "data" / "catalog.csv"
    chunk_file = root / "data" / "chunks.jsonl"
    problems: list[str] = []
    for required in (catalog, chunk_file):
        if not required.is_file():
            problems.append(f"missing {required}")
    if problems:
        raise CorpusError(problems)

    with catalog.open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    chunks_by_doc: dict[str, list[CorpusChunk]] = {}
    seen_keys: set[str] = set()
    for n, line in enumerate(chunk_file.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        raw = json.loads(line)
        key = raw["chunk_id"]
        if key in seen_keys:
            problems.append(f"chunks.jsonl:{n}: duplicate chunk {key}")
        seen_keys.add(key)
        text = (raw.get("text") or "").strip()
        if not text:
            problems.append(f"chunks.jsonl:{n}: empty chunk {key}")
            continue
        chunks_by_doc.setdefault(raw["doc_id"], []).append(
            CorpusChunk(
                key=key,
                label=(raw.get("muc") or "").strip(),
                text=text,
                body=_split_chunk_text(text),
                page_from=_int(raw.get("trang_dau")),
                page_to=_int(raw.get("trang_cuoi")),
            )
        )

    documents: list[CorpusDocument] = []
    codes: set[str] = set()
    for row in rows:
        code = (row.get("id") or "").strip()
        where = f"catalog {code or '?'}"
        if not code or code in codes:
            problems.append(f"{where}: missing or duplicate id")
            continue
        codes.add(code)
        checks = (
            (row.get("loai") in DOC_TYPES, f"unknown loai {row.get('loai')!r}"),
            (row.get("chu_de") in TOPICS, f"unknown chu_de {row.get('chu_de')!r}"),
            (row.get("trang_thai") in VALIDITY, f"unknown trang_thai {row.get('trang_thai')!r}"),
            (
                not _blank(row.get("dang")) or row["dang"] in STRUCTURES,
                f"unknown dang {row.get('dang')!r}",
            ),
        )
        bad = [message for ok, message in checks if not ok]
        file_path = files_root / (row.get("file") or "")
        file_type = file_path.suffix.lower().lstrip(".")
        file_type = "jpg" if file_type == "jpeg" else file_type
        if not row.get("file") or not file_path.is_file():
            bad.append(f"original file not found: {row.get('file')!r}")
        elif file_type not in ALLOWED_FILE_TYPES:
            bad.append(f"file type {file_type!r} is not accepted by the bucket")
        elif file_path.stat().st_size > MAX_FILE_BYTES:
            bad.append("original file larger than the bucket limit")
        markdown_path = root / "data" / "markdown" / f"{code}.md"
        if not markdown_path.is_file():
            bad.append(f"missing markdown {markdown_path.name}")
        title = (row.get("tieu_de") or "").strip()
        if not title or len(title) > 255:
            bad.append("missing or too long title")
        chunks = chunks_by_doc.pop(code, [])
        if not chunks:
            bad.append("no chunks")
        if bad:
            problems += [f"{where}: {message}" for message in bad]
            continue
        data = file_path.read_bytes()
        file_sha256 = hashlib.sha256(data).hexdigest()
        markdown = page_markdown(markdown_path.read_text(encoding="utf-8"))
        documents.append(
            CorpusDocument(
                code=code,
                title=title,
                doc_type=DOC_TYPES[row["loai"]],
                topic=row["chu_de"],
                issuing_number=_blank(row.get("so_hieu")),
                issued_on=_date(row.get("ngay_ban_hanh")),
                posted_on=_date(row.get("ngay_dang_web")),
                validity=VALIDITY[row["trang_thai"]],
                superseded_by=_blank(row.get("thay_the_boi")),
                validity_note=_blank(row.get("ghi_chu")),
                source_url=_blank(row.get("nguon")),
                original_file_url=_blank(row.get("file_goc_url")),
                structure_kind=STRUCTURES.get(row.get("dang") or ""),
                page_count=_int(row.get("so_trang")),
                file_path=file_path,
                file_type=file_type,
                markdown=markdown,
                chunks=chunks,
                file_sha256=file_sha256,
                content_sha256=content_hash(file_sha256, markdown, chunks),
            )
        )
    for code in sorted(chunks_by_doc):
        problems.append(f"chunks of unknown document {code}")
    for document in documents:
        if document.superseded_by and document.superseded_by not in codes:
            problems.append(
                f"catalog {document.code}: thay_the_boi {document.superseded_by} unknown"
            )
    if problems:
        raise CorpusError(problems)
    return documents
