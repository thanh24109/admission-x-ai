"""Cleaning and chunking of an uploaded document, the way the EPU corpus was prepared.

The pipeline calls this module, never `epu_text` directly:

- `clean_page` corrects a page as it is extracted (OCR errors, stamp and signature lines);
- `docx_lines` reads a Word file the way crawldataepu did (paragraphs, tables as `a | b`);
- `draft_lines` turns the reviewed draft (`<!-- page: N -->` markers) back into lines;
- `build_chunks` recognises the structure and cuts the chunks;
- `chunk_text` writes the text that is embedded and searched: title, number, validity note,
  heading path, then the body (crawldataepu build.py `cat_doan`), so an uploaded chunk reads like
  an imported one.

Pure: no I/O.
"""

from __future__ import annotations

import io
import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from app.ai.ingestion import epu_text, markdown_norm
from app.db.models import DocumentType, DocumentValidity, StructureKind

# Upstream vocabulary → columns of knowledge_documents. `tu_do` (no structure) has no kind.
STRUCTURES = {
    "theo_dieu": StructureKind.BY_ARTICLE,
    "theo_de_muc": StructureKind.BY_HEADING,
    "theo_buoc": StructureKind.BY_STEP,
    "bieu_mau": StructureKind.FORM,
}
_KINDS = {
    DocumentType.REGULATION: "quy_dinh",
    DocumentType.GUIDE: "huong_dan",
    DocumentType.FORM: "bieu_mau",
}
VALIDITY_NOTES = {
    DocumentValidity.IN_FORCE: "Đang áp dụng.",
    DocumentValidity.TRANSITIONAL: "Chỉ áp dụng cho một số khóa.",
    DocumentValidity.TO_VERIFY: "Cần đối chiếu văn bản mới.",
    DocumentValidity.SUPERSEDED: "ĐÃ HẾT HIỆU LỰC.",
}
LABEL_SEPARATOR = " > "
PATH_SEPARATOR = " › "  # heading paths shown by the pipeline (app/ai/ingestion/sections.py)
# Chunks with less text than this, or mostly one-letter tokens, are noise (upstream rule).
MIN_CHUNK_LETTERS = 25

_MARKER = re.compile(r"^<!--\s*page:\s*(\d+)[^>]*-->\s*$")


@dataclass(frozen=True)
class CleanPage:
    text: str
    dropped: list[str]  # lines removed as stamp/signature noise


def clean_page(text: str, *, ocr: bool) -> CleanPage:
    """OCR corrections that have one reading only; for a scan, stamp/signature lines dropped."""
    text = epu_text.sua_chung(text, ocr)
    if not ocr:
        return CleanPage(text.strip(), [])
    kept: list[str] = []
    dropped: list[str] = []
    for line in text.split("\n"):
        (dropped if epu_text.la_rac(line.strip()) else kept).append(line)
    return CleanPage("\n".join(kept).strip(), [line.strip() for line in dropped if line.strip()])


def display_text(text: str) -> str:
    """Page text for the reviewer: no alignment spaces (upstream xu_ly_file.py)."""
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t]+", " ", text)).strip()


def docx_lines(data: bytes) -> list[str]:
    """Paragraphs and table rows of a DOCX in reading order (crawldataepu build.py)."""
    import docx

    lines: list[str] = []
    for item in docx.Document(io.BytesIO(data)).iter_inner_content():
        if hasattr(item, "text"):
            lines += item.text.splitlines()
            continue
        for row in item.rows:
            cells: list[str] = []
            for cell in row.cells:
                value = " ".join(cell.text.split())
                if value and value not in cells:  # merged cells repeat their text
                    cells.append(value)
            lines.append(" | ".join(cells))
    return [epu_text.clean_line(line) for line in lines if line.strip()]


@dataclass(frozen=True)
class DraftPage:
    page_no: int | None  # None: a file without pages (DOCX)
    text: str
    raw: bool = False  # written by a person or Gemini: lines are kept as they are
    # Read by Tesseract: its text ends with a page break, which tells `pdf_lines` where a
    # sentence may continue on the next page.
    ocr: bool = False
    # Read by Gemini: its numbered text lines may complete the headings it marked
    # (`markdown_norm`); pages transcribed by a person keep their own headings.
    vlm: bool = False


def draft_pages(
    markdown: str,
    *,
    paged: bool,
    raw_pages: Iterable[int] = (),
    ocr_pages: Iterable[int] = (),
    vlm_pages: Iterable[int] = (),
) -> list[DraftPage]:
    """The reviewed draft (`# title`, `<!-- page: N -->` markers) as pages."""
    raw, ocr, vlm = set(raw_pages), set(ocr_pages), set(vlm_pages)
    pages: list[DraftPage] = []
    current: int | None = None
    lines: list[str] = []

    def flush() -> None:
        if current is not None or lines:
            text = "\n".join(lines).strip()
            if text:
                number = current if paged else None
                pages.append(
                    DraftPage(number, text, current in raw, current in ocr, current in vlm)
                )

    for line in markdown.replace("\r\n", "\n").split("\n"):
        marker = _MARKER.match(line.strip())
        if marker:
            flush()
            current, lines = int(marker.group(1)), []
            continue
        if current is None and re.match(r"^# ", line):
            continue  # the document title
        lines.append(line)
    flush()
    return pages


def draft_lines(pages: Sequence[DraftPage], *, scanned: bool) -> list[tuple[int | None, str]]:
    """Lines of the document: noise dropped, wrapped lines of a scan joined (`pdf_lines`).

    Markdown (Gemini pages, an ADMIN's edits) is first turned into the chunker's own form:
    `## Parent > Child` headings and plain text (`markdown_norm`).
    """
    pages = markdown_norm.normalize_pages(pages)
    return epu_text.pdf_lines(
        [
            (
                page.page_no,
                f"{epu_text.RAW_PAGE}{page.text}"
                if page.raw
                else f"{page.text}\n\f"
                if page.ocr
                else page.text,
            )
            for page in pages
        ],
        scanned,
    )


@dataclass(frozen=True)
class DraftChunk:
    label: str  # "Chương I … > Điều 1. …", "" when the text comes before any heading
    body: str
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
class ChunkPlan:
    structure: str  # upstream name: theo_dieu, theo_de_muc, theo_buoc, bieu_mau, tu_do
    chunks: list[DraftChunk]

    @property
    def structure_kind(self) -> StructureKind | None:
        return STRUCTURES.get(self.structure)


def _is_noise(text: str) -> bool:
    tokens = re.findall(r"\S+", text)
    letters = len(re.sub(r"\W", "", text))
    short = sum(len(re.sub(r"\W", "", token)) < 2 for token in tokens)
    return letters < MIN_CHUNK_LETTERS or short > 0.6 * len(tokens)


def build_chunks(
    lines: list[tuple[int | None, str]],
    *,
    doc_type: DocumentType | str | None,
    by_page: bool,
) -> ChunkPlan:
    """Recognise the structure and cut the chunks (crawldataepu build.py `cat_doan`).

    `by_page`: a document without structure is cut at page boundaries too (upstream does so for
    every PDF that is not a regulation, and for slides).
    """
    kind = _KINDS.get(DocumentType(doc_type)) if doc_type else "huong_dan"
    structure = epu_text.nhan_dang(lines, kind)
    if structure in epu_text.CHUAN_HOA:
        lines = epu_text.CHUAN_HOA[structure](lines)
    limit = epu_text.GIOI_HAN.get(structure, 1600)
    chunks: list[DraftChunk] = []
    for section in epu_text.to_sections(lines, by_page and structure == "tu_do"):
        label = LABEL_SEPARATOR.join(section["path"])
        for part in epu_text.split_section(section, limit):
            body = "\n".join(text for _, text in part).strip()
            if _is_noise(body):
                continue
            pages = [page for page, _ in part if page]
            chunks.append(
                DraftChunk(
                    label, body, min(pages) if pages else None, max(pages) if pages else None
                )
            )
    return ChunkPlan(structure, chunks)


def document_label(title: str, issuing_number: str | None) -> str:
    return title.strip() + (f" (số {issuing_number})" if issuing_number else "")


def chunk_text(
    *,
    title: str,
    issuing_number: str | None,
    validity: DocumentValidity | str,
    validity_note: str | None,
    label: str,
    body: str,
) -> str:
    """The searched and embedded text of a chunk, as in the corpus's chunks.jsonl."""
    header = document_label(title, issuing_number)
    validity = DocumentValidity(validity)
    if validity != DocumentValidity.IN_FORCE or validity_note:
        note = f"{VALIDITY_NOTES[validity]} {validity_note or ''}".rstrip()
        header += f"\n[Lưu ý hiệu lực: {note}]"
    if label:
        header += f"\n{label}"
    return f"{header}\n\n{body}"
