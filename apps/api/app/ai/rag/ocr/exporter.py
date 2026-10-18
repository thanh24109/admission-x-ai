"""Step G: Canonical Document Exporter to Markdown and structured JSON.

Exports:
- content.md: GFM markdown with YAML frontmatter, source_page comments, and structured blocks.
- metadata.json: Document-level metadata, versions, source paths, and review status.
- provenance.json: Block-to-page bounding box trace mapping.
- tables.json: Matrix tables, cells, and uncertainty warnings.
- quality_report.json: Aggregate QA metrics and human verification checklist.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from app.ai.rag.ocr.models import (
    CanonicalDocument,
    ContentBlockType,
    OCRQualityReport,
    ProvenanceRecord,
)

logger = logging.getLogger(__name__)


def generate_document_markdown(doc: CanonicalDocument) -> str:
    """Generate canonical GitHub-Flavored Markdown for the document."""
    lines: list[str] = []

    # 1. YAML frontmatter
    lines.append("---")
    lines.append(f'document_id: "{doc.document_id}"')
    lines.append(f'source_sha256: "{doc.document_sha256}"')
    lines.append(f'document_type: "{doc.document_type}"')
    if doc.program_codes:
        codes_str = ", ".join(f'"{c}"' for c in doc.program_codes)
        lines.append(f"program_codes: [{codes_str}]")
    lines.append(f'review_status: "{doc.review_status}"')
    lines.append(f'created_at: "{doc.created_at}"')
    lines.append("---\n")

    # 2. Iterate through pages
    for page in doc.pages:
        lines.append(f"<!-- source_page: {page.page_number} -->\n")

        if not page.blocks:
            lines.append("<!-- [EMPTY_PAGE] -->\n")
            continue

        for block in page.blocks:
            text = block.text.strip()
            if not text:
                continue

            if block.block_type == ContentBlockType.HEADING_1:
                lines.append(f"# {text}\n")
            elif block.block_type == ContentBlockType.HEADING_2:
                lines.append(f"## {text}\n")
            elif block.block_type == ContentBlockType.HEADING_3:
                lines.append(f"### {text}\n")
            elif block.block_type == ContentBlockType.LIST_ITEM or block.block_type == ContentBlockType.TABLE_REF:
                lines.append(f"{text}\n")
            elif block.block_type in (ContentBlockType.PAGE_HEADER, ContentBlockType.PAGE_FOOTER):
                lines.append(f"<!-- {block.block_type.value}: {text} -->\n")
            else:
                lines.append(f"{text}\n")

    return "\n".join(lines).strip() + "\n"


def export_canonical_document(
    doc: CanonicalDocument,
    quality_reports: list[OCRQualityReport],
    output_root: Path,
) -> dict[str, Path]:
    """Export canonical document package into target output directory.

    Returns:
        dict mapping artifact name to written Path.
    """
    doc_dir = output_root / doc.document_id
    doc_dir.mkdir(parents=True, exist_ok=True)

    # 1. content.md
    md_content = generate_document_markdown(doc)
    md_path = doc_dir / "content.md"
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(md_content)

    # 2. metadata.json
    meta_payload = {
        "schema_version": "1.0.0",
        "document_id": doc.document_id,
        "source_sha256": doc.document_sha256,
        "source_path": doc.source_path,
        "document_type": doc.document_type,
        "program_codes": doc.program_codes,
        "total_pages": doc.total_pages,
        "processed_pages_count": len(doc.pages),
        "total_tables_count": len(doc.tables),
        "review_status": doc.review_status,
        "parser_version": doc.parser_version,
        "ocr_version": doc.ocr_version,
        "created_at": doc.created_at,
    }
    meta_path = doc_dir / "metadata.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta_payload, f, ensure_ascii=False, indent=2)

    # 3. provenance.json
    provenance_list: list[dict[str, Any]] = []
    for page in doc.pages:
        for block in page.blocks:
            rec = ProvenanceRecord(
                block_id=block.block_id,
                document_id=doc.document_id,
                page_number=page.page_number,
                bbox=block.bbox,
                extraction_method=doc.ocr_version if block.confidence is not None else doc.parser_version,
                ocr_model=doc.ocr_version if block.confidence is not None else None,
                confidence=block.confidence,
                reading_order=block.reading_order,
            )
            provenance_list.append(rec.model_dump())

        # Also preserve provenance for raw OCR regions not in blocks
        block_bboxes = [b.bbox for b in page.blocks if b.bbox is not None]
        for reg in page.raw_ocr_regions:
            if reg.bbox not in block_bboxes:
                reg_prov = ProvenanceRecord(
                    block_id=f"raw_ocr_{doc.document_id}_p{page.page_number}_{reg.reading_order}",
                    document_id=doc.document_id,
                    page_number=page.page_number,
                    bbox=reg.bbox,
                    extraction_method=doc.ocr_version,
                    ocr_model=reg.ocr_model_id,
                    confidence=reg.confidence,
                    reading_order=reg.reading_order,
                )
                provenance_list.append(reg_prov.model_dump())

    prov_path = doc_dir / "provenance.json"
    with open(prov_path, "w", encoding="utf-8") as f:
        json.dump(provenance_list, f, ensure_ascii=False, indent=2)

    # 4. tables.json
    tables_payload = [tbl.model_dump() for tbl in doc.tables]
    tables_path = doc_dir / "tables.json"
    with open(tables_path, "w", encoding="utf-8") as f:
        json.dump(tables_payload, f, ensure_ascii=False, indent=2)

    # 5. quality_report.json
    quality_payload = {
        "document_id": doc.document_id,
        "total_pages": doc.total_pages,
        "pages_analyzed": len(quality_reports),
        "total_characters": sum(q.char_count for q in quality_reports),
        "total_ocr_regions": sum(q.region_count for q in quality_reports),
        "total_tables": sum(q.table_count for q in quality_reports),
        "page_reports": [q.model_dump() for q in quality_reports],
    }
    quality_path = doc_dir / "quality_report.json"
    with open(quality_path, "w", encoding="utf-8") as f:
        json.dump(quality_payload, f, ensure_ascii=False, indent=2)

    return {
        "content.md": md_path,
        "metadata.json": meta_path,
        "provenance.json": prov_path,
        "tables.json": tables_path,
        "quality_report.json": quality_path,
    }
