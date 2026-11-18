"""Mock academic corpus: Markdown sources, and the formatted PDF or DOCX files built from them.

Each source is `evals/corpus/academic_mock_v1/<category slug>/<key>.md`: a YAML front matter with
the document's metadata and its administrative parts (number, date, legal bases, signer...), and a
body in a small Markdown subset: `##` and `###` headings, paragraphs, `- ` bullets, `|` tables.

`build_docx` lays the document out like a Vietnamese administrative document (Decree 30/2020:
A4, Times New Roman, national motto, issuing body, number, place and date, signature block,
regulation attached to a decision) or like a newsletter. PDF documents are exported from that
DOCX by Microsoft Word (`export_pdf`, Windows only). The built files are committed in `files/`
with a manifest, so seeding and checks do not need Word.

`markdown()` is the text the pipeline should find in the file; the golden dataset is checked
against its sections offline (and against the sections really extracted, by
`scripts/seed_mock_corpus.py --check`).
"""

from __future__ import annotations

import hashlib
import io
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

CORPUS_DIR = Path(__file__).resolve().parents[1] / "corpus" / "academic_mock_v1"
FILES_DIR = CORPUS_DIR / "files"
MANIFEST = FILES_DIR / "manifest.json"
MARKER = "tai-lieu-mau-academic-v1"
DISCLAIMER = (
    "Tài liệu mẫu dùng để kiểm thử hệ thống, không phải văn bản chính thức của Trường "
    "và không có giá trị áp dụng."
)
CATEGORIES = (
    "ban-tin-xu-huong",
    "cam-nang-sinh-vien",
    "quy-dinh-quy-che",
    "thong-bao-chung",
)
FORMATS = ("pdf", "docx")
KINDS = ("quyet-dinh", "thong-bao", "huong-dan", "ban-tin")
DOC_NAMES = {
    "quyet-dinh": "QUYẾT ĐỊNH",
    "thong-bao": "THÔNG BÁO",
    "huong-dan": "HƯỚNG DẪN",
}
DEFAULT_ISSUER = ["BỘ CÔNG THƯƠNG", "TRƯỜNG ĐẠI HỌC ĐIỆN LỰC"]
AUTHORITY = "HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC ĐIỆN LỰC"
PLACE = "Hà Nội"

_FRONT_MATTER = re.compile(r"\A---\n(.*?)\n---\n", re.DOTALL)
# Headings the PDF parser recognises (app/ai/ingestion/pdf.py).
_PDF_HEADING = re.compile(r"^(##\s+Chương\s+[IVXLC\d]+\b|###\s+Điều\s+\d+\.)")
_PDF_HEADING_LIKE = re.compile(r"^(Chương|Phần)\s+[IVXLC\d]+\b|^Điều\s+\d+")


@dataclass(frozen=True)
class MockDocument:
    key: str
    title: str
    category: str
    format: str
    kind: str
    body: str
    path: Path
    meta: dict[str, Any] = field(default_factory=dict)

    @property
    def file_name(self) -> str:
        return f"{self.key}.{self.format}"

    @property
    def source_sha256(self) -> str:
        return hashlib.sha256(
            self.path.read_bytes().replace(b"\r\n", b"\n")
        ).hexdigest()


def load_corpus(root: Path = CORPUS_DIR) -> list[MockDocument]:
    documents = []
    for path in sorted(root.glob("*/*.md")):
        text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
        match = _FRONT_MATTER.match(text)
        if not match:
            raise ValueError(f"{path.name}: missing front matter")
        meta = yaml.safe_load(match.group(1))
        document = MockDocument(
            key=meta["key"],
            title=meta["title"],
            category=meta["category"],
            format=meta["format"],
            kind=meta["kind"],
            body=text[match.end() :].strip(),
            path=path,
            meta=meta,
        )
        if document.category != path.parent.name:
            raise ValueError(f"{path.name}: category does not match its folder")
        if document.key != path.stem:
            raise ValueError(f"{path.name}: key does not match the file name")
        if document.format not in FORMATS:
            raise ValueError(f"{path.name}: unknown format {document.format}")
        if document.kind not in KINDS:
            raise ValueError(f"{path.name}: unknown kind {document.kind}")
        documents.append(document)
    return documents


# --- administrative parts --------------------------------------------------------------------------


def _day_month(meta: dict[str, Any]) -> str:
    """Decree 30/2020: a leading zero for days below 10 and for January and February only."""
    day, month, year = meta["date"]
    month_text = f"{month:02d}" if month <= 2 else str(month)
    return f"ngày {day:02d} tháng {month_text} năm {year}"


def _date_text(meta: dict[str, Any]) -> str:
    return f"{PLACE}, {_day_month(meta)}"


def _appendix_note(meta: dict[str, Any]) -> str:
    return (
        f"(Ban hành kèm theo Quyết định số {meta['number']} {_day_month(meta)} "
        "của Hiệu trưởng Trường Đại học Điện lực)"
    )


def _decision(meta: dict[str, Any]) -> list[str]:
    articles = list(meta["decision"])
    articles[-1] = articles[-1].rstrip(".") + "./."
    return [f"Điều {n}. {text}" for n, text in enumerate(articles, start=1)]


def front_text(document: MockDocument) -> list[str]:
    """The parts before the body, one paragraph each (what a reader sees above the content)."""
    meta = document.meta
    if document.kind == "ban-tin":
        return [
            "BẢN TIN SINH VIÊN",
            meta["issue"],
            DISCLAIMER,
            meta["headline"],
            meta["sapo"],
        ]
    issuer = meta.get("issuer", DEFAULT_ISSUER)
    parts = [
        *issuer,
        f"Số: {meta['number']}",
        "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
        "Độc lập - Tự do - Hạnh phúc",
        _date_text(meta),
        DISCLAIMER,
        DOC_NAMES[document.kind],
        meta["subject"],
    ]
    if document.kind == "quyet-dinh":
        parts += [
            AUTHORITY,
            *meta["bases"],
            meta["proposal"],
            "QUYẾT ĐỊNH:",
            *_decision(meta),
        ]
        parts += _signature_text(meta)
        parts += [
            *issuer,
            "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
            "Độc lập - Tự do - Hạnh phúc",
        ]
        parts += [
            meta["appendix"]["name"],
            meta["appendix"]["subject"],
            _appendix_note(meta),
        ]
    return parts


def _signature_text(meta: dict[str, Any]) -> list[str]:
    signer = meta["signer"]
    return [
        "Nơi nhận:",
        *[f"- {r}" for r in meta["recipients"]],
        *signer["roles"],
        "(Đã ký)",
        signer["name"],
    ]


def back_text(document: MockDocument) -> list[str]:
    if document.kind == "ban-tin":
        return [document.meta["author"]]
    if document.kind == "quyet-dinh":
        return []
    return _signature_text(document.meta)


def markdown(document: MockDocument) -> str:
    """The document as the pipeline should read it: title, front parts, body, back parts."""
    parts = [
        f"# {document.title}",
        *front_text(document),
        document.body,
        *back_text(document),
    ]
    return "\n\n".join(parts) + "\n"


# --- body blocks -----------------------------------------------------------------------------------


@dataclass(frozen=True)
class Block:
    kind: str  # heading2 | heading3 | paragraph | bullets | table
    lines: tuple[str, ...]


def blocks(body: str) -> list[Block]:
    result: list[Block] = []
    for chunk in re.split(r"\n\s*\n", body.strip()):
        lines = [line.rstrip() for line in chunk.splitlines() if line.strip()]
        if not lines:
            continue
        first = lines[0]
        if first.startswith("### "):
            result.append(Block("heading3", (first[4:].strip(),)))
        elif first.startswith("## "):
            result.append(Block("heading2", (first[3:].strip(),)))
        elif first.startswith("|"):
            rows = [
                tuple(cell.strip() for cell in line.strip().strip("|").split("|"))
                for line in lines
                if not set(line.replace("|", "").strip()) <= {"-", ":", " "}
            ]
            result.append(Block("table", tuple("\t".join(row) for row in rows)))
        elif first.startswith("- "):
            result.append(Block("bullets", tuple(line[2:].strip() for line in lines)))
        else:
            result.append(
                Block("paragraph", (" ".join(line.strip() for line in lines),))
            )
    return result


def check_renderable(document: MockDocument) -> list[str]:
    """Body structures the PDF parser would not read back as written."""
    if document.format != "pdf":
        return []
    problems = []
    for block in blocks(document.body):
        if block.kind in ("heading2", "heading3"):
            prefix = "## " if block.kind == "heading2" else "### "
            if not _PDF_HEADING.match(prefix + block.lines[0]):
                problems.append(
                    f"{document.key}: PDF heading not recognised: {block.lines[0]}"
                )
        if block.kind in ("paragraph", "bullets") and any(
            _PDF_HEADING_LIKE.match(line) for line in block.lines
        ):
            problems.append(
                f"{document.key}: a PDF paragraph would be read as a heading"
            )
    return problems


# --- DOCX layout -----------------------------------------------------------------------------------

FONT = "Times New Roman"


def _set_font(
    run_or_style_font, size: float | None = None, *, bold=None, italic=None
) -> None:
    from docx.shared import Pt

    run_or_style_font.name = FONT
    if size is not None:
        run_or_style_font.size = Pt(size)
    if bold is not None:
        run_or_style_font.bold = bold
    if italic is not None:
        run_or_style_font.italic = italic


def _east_asian(element) -> None:
    """Make Times New Roman apply to every script (Vietnamese letters included)."""
    from docx.oxml.ns import qn

    r_pr = element.get_or_add_rPr()
    fonts = r_pr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = r_pr.makeelement(qn("w:rFonts"), {})
        r_pr.insert(0, fonts)
    for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        fonts.attrib.pop(qn(attr), None)
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        fonts.set(qn(attr), FONT)


class _Writer:
    def __init__(self) -> None:
        import docx
        from docx.enum.section import WD_SECTION  # noqa: F401
        from docx.shared import Cm, Pt, RGBColor

        self.docx = docx
        self.doc = docx.Document()
        section = self.doc.sections[0]
        section.page_width, section.page_height = Cm(21), Cm(29.7)
        section.top_margin, section.bottom_margin = Cm(2), Cm(2)
        section.left_margin, section.right_margin = Cm(3), Cm(1.5)
        section.header_distance = Cm(1)
        normal = self.doc.styles["Normal"]
        _set_font(normal.font, 14)
        _east_asian(normal.element)
        normal.paragraph_format.space_after = Pt(6)
        normal.paragraph_format.line_spacing = 1.15
        for name, size in (("Heading 1", 14), ("Heading 2", 14)):
            style = self.doc.styles[name]
            _set_font(style.font, size, bold=True, italic=False)
            style.font.color.rgb = RGBColor(0, 0, 0)
            _east_asian(style.element)
            style.paragraph_format.space_before = Pt(12)
            style.paragraph_format.space_after = Pt(6)
            style.paragraph_format.keep_with_next = True
        self._page_numbers(section)

    # paragraphs

    def para(
        self,
        text: str = "",
        *,
        size: float | None = None,
        bold: bool = False,
        italic: bool = False,
        align: str = "justify",
        indent: bool = True,
        before: float | None = None,
        after: float | None = None,
        container=None,
    ):
        from docx.enum.text import WD_ALIGN_PARAGRAPH
        from docx.shared import Cm, Pt

        target = container if container is not None else self.doc
        paragraph = target.add_paragraph()
        paragraph.alignment = {
            "justify": WD_ALIGN_PARAGRAPH.JUSTIFY,
            "center": WD_ALIGN_PARAGRAPH.CENTER,
            "left": WD_ALIGN_PARAGRAPH.LEFT,
            "right": WD_ALIGN_PARAGRAPH.RIGHT,
        }[align]
        fmt = paragraph.paragraph_format
        fmt.first_line_indent = Cm(1) if indent and align == "justify" else Cm(0)
        if before is not None:
            fmt.space_before = Pt(before)
        if after is not None:
            fmt.space_after = Pt(after)
        if text:
            run = paragraph.add_run(text)
            _set_font(run.font, size, bold=bold, italic=italic)
        return paragraph

    def rule(self, width_cm: float, cell_width_cm: float, container=None) -> None:
        """A short centered line, as drawn under the issuing body and the motto."""
        from docx.oxml import OxmlElement
        from docx.oxml.ns import qn
        from docx.shared import Cm, Pt

        paragraph = self.para(
            container=container, align="center", indent=False, after=2
        )
        side = max((cell_width_cm - width_cm) / 2, 0)
        paragraph.paragraph_format.left_indent = Cm(side)
        paragraph.paragraph_format.right_indent = Cm(side)
        paragraph.paragraph_format.line_spacing = Pt(2)
        borders = OxmlElement("w:pBdr")
        bottom = OxmlElement("w:bottom")
        for attr, value in (
            ("w:val", "single"),
            ("w:sz", "6"),
            ("w:space", "1"),
            ("w:color", "000000"),
        ):
            bottom.set(qn(attr), value)
        borders.append(bottom)
        paragraph._p.get_or_add_pPr().insert_element_before(
            borders, "w:shd", "w:tabs", "w:spacing", "w:ind", "w:jc"
        )

    def table(self, rows: int, cols: int, widths_cm: list[float], grid: bool):
        from docx.shared import Cm

        table = self.doc.add_table(rows=rows, cols=cols)
        if grid:
            table.style = "Table Grid"
        table.autofit = False
        for row in table.rows:
            for cell, width in zip(row.cells, widths_cm, strict=True):
                cell.width = Cm(width)
        return table

    def page_break(self) -> None:
        from docx.enum.text import WD_BREAK

        self.doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    def _page_numbers(self, section) -> None:
        from docx.enum.text import WD_ALIGN_PARAGRAPH
        from docx.oxml import OxmlElement
        from docx.oxml.ns import qn

        section.different_first_page_header_footer = True
        paragraph = section.header.paragraphs[0]
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        field = OxmlElement("w:fldSimple")
        field.set(qn("w:instr"), "PAGE")
        run = OxmlElement("w:r")
        text = OxmlElement("w:t")
        text.text = "2"
        run.append(text)
        field.append(run)
        paragraph._p.append(field)

    def save(self) -> bytes:
        buffer = io.BytesIO()
        self.doc.save(buffer)
        return buffer.getvalue()


def _cell(table, row: int, col: int):
    cell = table.cell(row, col)
    cell.paragraphs[0]._p.getparent().remove(cell.paragraphs[0]._p)
    return cell


def _letterhead(w: _Writer, meta: dict[str, Any], *, numbered: bool) -> None:
    issuer = meta.get("issuer", DEFAULT_ISSUER)
    table = w.table(1, 2, [7.0, 9.5], grid=False)
    left, right = _cell(table, 0, 0), _cell(table, 0, 1)
    w.para(issuer[0], size=12, align="center", indent=False, after=0, container=left)
    w.para(
        issuer[1],
        size=12,
        bold=True,
        align="center",
        indent=False,
        after=0,
        container=left,
    )
    w.rule(2.5, 7.0, container=left)
    if numbered:
        w.para(
            f"Số: {meta['number']}",
            size=13,
            align="center",
            indent=False,
            container=left,
        )
    w.para(
        "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
        size=12,
        bold=True,
        align="center",
        indent=False,
        after=0,
        container=right,
    )
    w.para(
        "Độc lập - Tự do - Hạnh phúc",
        size=13,
        bold=True,
        align="center",
        indent=False,
        after=0,
        container=right,
    )
    w.rule(5.0, 9.5, container=right)
    if numbered:
        w.para(
            _date_text(meta),
            size=13.5,
            italic=True,
            align="center",
            indent=False,
            container=right,
        )


def _disclaimer(w: _Writer) -> None:
    from docx.shared import RGBColor

    paragraph = w.para(
        DISCLAIMER,
        size=11,
        italic=True,
        align="center",
        indent=False,
        before=6,
        after=6,
    )
    paragraph.runs[0].font.color.rgb = RGBColor(0xC0, 0x00, 0x00)


def _signature(w: _Writer, meta: dict[str, Any]) -> None:
    signer = meta["signer"]
    table = w.table(1, 2, [6.5, 10.0], grid=False)
    left, right = _cell(table, 0, 0), _cell(table, 0, 1)
    w.para(
        "Nơi nhận:",
        size=12,
        bold=True,
        italic=True,
        align="left",
        indent=False,
        after=0,
        before=12,
        container=left,
    )
    for recipient in meta["recipients"]:
        w.para(
            f"- {recipient}",
            size=11,
            align="left",
            indent=False,
            after=0,
            container=left,
        )
    for n, role in enumerate(signer["roles"]):
        w.para(
            role,
            size=13,
            bold=True,
            align="center",
            indent=False,
            after=0,
            before=12 if n == 0 else 0,
            container=right,
        )
    w.para(
        "(Đã ký)",
        size=13,
        italic=True,
        align="center",
        indent=False,
        before=24,
        after=24,
        container=right,
    )
    w.para(
        signer["name"],
        size=14,
        bold=True,
        align="center",
        indent=False,
        container=right,
    )


def _body(w: _Writer, document: MockDocument) -> None:
    from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
    from docx.shared import Pt

    for block in blocks(document.body):
        if block.kind == "heading2":
            text = block.lines[0]
            heading = w.doc.add_heading(level=1)
            chapter = re.match(r"^(Chương\s+[IVXLC\d]+)\.\s+(.*)$", text)
            if chapter:
                heading.alignment = WD_ALIGN_PARAGRAPH.CENTER
                heading.add_run(chapter.group(1)).add_break(WD_BREAK.LINE)
                heading.add_run(chapter.group(2))
            else:
                heading.add_run(text)
        elif block.kind == "heading3":
            heading = w.doc.add_heading(level=2)
            heading.paragraph_format.first_line_indent = Pt(28)
            heading.add_run(block.lines[0])
        elif block.kind == "paragraph":
            w.para(block.lines[0])
        elif block.kind == "bullets":
            for line in block.lines:
                w.para(f"- {line}", after=3)
        else:
            rows = [line.split("\t") for line in block.lines]
            widths = {2: [10.5, 6.0], 3: [7.5, 4.5, 4.5], 4: [5.5, 3.5, 3.0, 4.5]}[
                len(rows[0])
            ]
            table = w.table(len(rows), len(rows[0]), widths, grid=True)
            for r, row in enumerate(rows):
                for c, value in enumerate(row):
                    cell = _cell(table, r, c)
                    w.para(
                        value,
                        size=13,
                        bold=r == 0,
                        align="center" if r == 0 else "left",
                        indent=False,
                        after=2,
                        container=cell,
                    )
            w.para(after=0)


def build_docx(document: MockDocument) -> bytes:
    """The document laid out as a formatted administrative document or newsletter."""
    meta = document.meta
    w = _Writer()
    if document.kind == "ban-tin":
        w.para(
            "BẢN TIN SINH VIÊN",
            size=22,
            bold=True,
            align="center",
            indent=False,
            after=0,
        )
        w.para(
            meta["issue"], size=12, italic=True, align="center", indent=False, after=0
        )
        w.rule(16.5, 16.5)
        _disclaimer(w)
        w.para(
            meta["headline"], size=18, bold=True, align="left", indent=False, before=6
        )
        w.para(meta["sapo"], bold=True, italic=True)
        _body(w, document)
        w.para(
            meta["author"],
            italic=True,
            bold=True,
            align="right",
            indent=False,
            before=12,
        )
        return w.save()

    _letterhead(w, meta, numbered=True)
    _disclaimer(w)
    w.para(
        DOC_NAMES[document.kind],
        size=14,
        bold=True,
        align="center",
        indent=False,
        before=12,
        after=0,
    )
    w.para(meta["subject"], size=14, bold=True, align="center", indent=False, after=0)
    w.rule(4.0, 16.5)
    if document.kind == "quyet-dinh":
        w.para(AUTHORITY, size=14, bold=True, align="center", indent=False, before=12)
        for basis in meta["bases"]:
            w.para(basis, italic=True)
        w.para(meta["proposal"], italic=True)
        w.para(
            "QUYẾT ĐỊNH:", size=14, bold=True, align="center", indent=False, before=6
        )
        for article in _decision(meta):
            number, text = article.split(" ", 2)[:2], article.split(" ", 2)[2]
            paragraph = w.para()
            _set_font(paragraph.add_run(" ".join(number) + " ").font, bold=True)
            paragraph.add_run(text)
        _signature(w, meta)
        w.page_break()
        _letterhead(w, meta, numbered=False)
        w.para(
            meta["appendix"]["name"],
            size=14,
            bold=True,
            align="center",
            indent=False,
            before=12,
            after=0,
        )
        w.para(
            meta["appendix"]["subject"],
            size=14,
            bold=True,
            align="center",
            indent=False,
            after=0,
        )
        w.para(
            _appendix_note(meta),
            size=14,
            italic=True,
            align="center",
            indent=False,
            after=0,
        )
        w.rule(4.0, 16.5)
        _body(w, document)
        return w.save()

    _body(w, document)
    _signature(w, meta)
    return w.save()


# --- PDF export and built files --------------------------------------------------------------------


def export_pdf(docx_path: Path, pdf_path: Path) -> None:
    """Export a DOCX to PDF with Microsoft Word (Windows, Word installed)."""
    import pythoncom
    import win32com.client

    pythoncom.CoInitialize()
    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    try:
        doc = word.Documents.Open(str(docx_path.resolve()), ReadOnly=True)
        try:
            doc.Fields.Update()
            doc.ExportAsFixedFormat(str(pdf_path.resolve()), 17)  # wdExportFormatPDF
        finally:
            doc.Close(False)
    finally:
        word.Quit()
        pythoncom.CoUninitialize()


def build_files(
    corpus: list[MockDocument], out_dir: Path = FILES_DIR
) -> dict[str, Any]:
    """Write every document's file and the manifest; returns the manifest."""
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {}
    for document in corpus:
        docx_bytes = build_docx(document)
        target = out_dir / document.file_name
        if document.format == "docx":
            target.write_bytes(docx_bytes)
        else:
            source = out_dir / f"{document.key}.source.docx"
            source.write_bytes(docx_bytes)
            try:
                export_pdf(source, target)
            finally:
                source.unlink(missing_ok=True)
        manifest[document.key] = {
            "file": document.file_name,
            "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
            "source_sha256": document.source_sha256,
        }
    MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", "utf-8"
    )
    return manifest


def load_manifest() -> dict[str, Any]:
    return (
        json.loads(MANIFEST.read_text(encoding="utf-8")) if MANIFEST.is_file() else {}
    )


def built_file(document: MockDocument) -> bytes:
    return (FILES_DIR / document.file_name).read_bytes()
