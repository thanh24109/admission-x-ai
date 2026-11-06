"""DOCX (architecture doc §3.2): Docling for the Markdown, python-docx to inspect the document.

Markdown cannot express merged cells (Docling repeats the text in each merged cell), so a table
with merged cells is flagged for the reviewer instead of being trusted (§11.1). Pictures inside the
document are not read. Converting a DOCX loads no AI model and needs no network.

Docling is imported on first use: importing it loads torch, which takes seconds to more than a
minute. Only the worker extracting a DOCX pays for that, not the API.
"""

from __future__ import annotations

import io

import docx

from app.ai.ingestion.models import WARN_EMBEDDED_IMAGES, WARN_MERGED_CELLS, PageResult
from app.db.models import PageKind, PageMethod, PageStatus


def _separate_tables(markdown: str) -> str:
    """Blank lines around tables: chunking only cuts a table by rows when it stands alone."""
    lines: list[str] = []
    for line in markdown.splitlines():
        if lines and lines[-1].strip() and line.startswith("|") != lines[-1].startswith("|"):
            lines.append("")
        lines.append(line)
    return "\n".join(lines)


def _to_markdown(data: bytes) -> str:
    from docling.datamodel.base_models import DocumentStream, InputFormat
    from docling.document_converter import DocumentConverter

    result = DocumentConverter(allowed_formats=[InputFormat.DOCX]).convert(
        DocumentStream(name="input.docx", stream=io.BytesIO(data))
    )
    # Plain text for the reviewer and the index: no image comments, `&amp;` or `\_`.
    markdown = result.document.export_to_markdown(
        image_placeholder="", escape_html=False, escape_underscores=False
    )
    return _separate_tables(markdown).strip()


def extract_docx(data: bytes) -> PageResult:
    markdown = _to_markdown(data)
    warnings: list[str] = []
    document = docx.Document(io.BytesIO(data))
    if any(
        cell.grid_span > 1 or cell.vMerge is not None
        for table in document.tables
        for cell in table._tbl.iter_tcs()
    ):
        warnings.append(WARN_MERGED_CELLS)
    if document.inline_shapes:
        warnings.append(WARN_EMBEDDED_IMAGES)
    return PageResult(
        1,
        PageKind.DOCUMENT,
        PageMethod.DOCLING,
        PageStatus.EXTRACTED if markdown else PageStatus.SKIPPED,
        markdown=markdown,
        warnings=warnings,
    )
