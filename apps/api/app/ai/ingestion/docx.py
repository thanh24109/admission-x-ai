"""DOCX (architecture doc §3.2): MarkItDown for the Markdown, python-docx to inspect tables.

MarkItDown flattens merged cells, so a table with merged cells is flagged for the reviewer
instead of being trusted (§11.1). Pictures inside the document are not read.
"""

from __future__ import annotations

import io

import docx
from markitdown import MarkItDown, StreamInfo

from app.ai.ingestion.models import WARN_EMBEDDED_IMAGES, WARN_MERGED_CELLS, PageResult
from app.db.models import PageKind, PageMethod, PageStatus

_DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def extract_docx(data: bytes) -> PageResult:
    markdown = (
        MarkItDown(enable_plugins=False)
        .convert_stream(
            io.BytesIO(data), stream_info=StreamInfo(extension=".docx", mimetype=_DOCX_MIME)
        )
        .text_content.strip()
    )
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
        PageMethod.MARKITDOWN,
        PageStatus.EXTRACTED if markdown else PageStatus.SKIPPED,
        markdown=markdown,
        warnings=warnings,
    )
