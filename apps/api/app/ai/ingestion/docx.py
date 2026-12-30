"""DOCX: paragraphs and table rows read with python-docx, as crawldataepu read the corpus.

The lines are cleaned like the corpus's (`epu_chunks.docx_lines`); a DOCX has no
pages, so the whole file is page 1. Merged table cells and embedded pictures are flagged for the
reviewer: their text is repeated or not read.
"""

from __future__ import annotations

import io

import docx

from app.ai.ingestion.epu_chunks import docx_lines
from app.ai.ingestion.models import WARN_EMBEDDED_IMAGES, WARN_MERGED_CELLS, PageResult
from app.db.models import PageKind, PageMethod, PageStatus


def extract_docx(data: bytes) -> PageResult:
    document = docx.Document(io.BytesIO(data))
    text = "\n".join(docx_lines(data))  # upstream cleans DOCX lines only (clean_line)
    warnings: list[str] = []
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
        PageMethod.NATIVE,
        PageStatus.EXTRACTED if text else PageStatus.SKIPPED,
        markdown=text,
        warnings=warnings,
    )
