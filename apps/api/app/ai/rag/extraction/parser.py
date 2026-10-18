"""PDF Parser interface and concrete implementations (pdfplumber and PyMuPDF)."""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from pathlib import Path

import pdfplumber
import pymupdf

from app.ai.rag.extraction.models import (
    ExtractedPage,
    ExtractedTable,
    ExtractedTextBlock,
    ExtractionDocumentResult,
    ExtractionIssue,
    ExtractionStatus,
)
from app.ai.rag.extraction.quality import classify_page_extraction_status
from app.ai.rag.extraction.table_extractor import extract_page_tables
from app.ai.rag.extraction.text_extractor import extract_page_text_blocks


class BasePdfParser(ABC):
    """Abstract base class for PDF document and table extraction engines."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Name of the extraction engine."""

    @property
    @abstractmethod
    def version(self) -> str:
        """Version of the underlying library."""

    @abstractmethod
    def parse_pdf(
        self,
        file_path: Path,
        document_id: str,
        document_hash: str,
        program_codes: list[str],
    ) -> tuple[
        ExtractionDocumentResult,
        list[ExtractedPage],
        list[ExtractedTextBlock],
        list[ExtractedTable],
        list[ExtractionIssue],
    ]:
        """Parse a single PDF into structured pages, text blocks, and tables."""


class PdfPlumberParser(BasePdfParser):
    """Primary extraction engine using pdfplumber for granular layout and cell structure."""

    @property
    def name(self) -> str:
        return "pdfplumber"

    @property
    def version(self) -> str:
        return getattr(pdfplumber, "__version__", "unknown")

    def parse_pdf(
        self,
        file_path: Path,
        document_id: str,
        document_hash: str,
        program_codes: list[str],
    ) -> tuple[
        ExtractionDocumentResult,
        list[ExtractedPage],
        list[ExtractedTextBlock],
        list[ExtractedTable],
        list[ExtractionIssue],
    ]:
        t0 = time.time()
        issues: list[ExtractionIssue] = []
        extracted_pages: list[ExtractedPage] = []
        all_blocks: list[ExtractedTextBlock] = []
        all_tables: list[ExtractedTable] = []

        try:
            with pdfplumber.open(str(file_path)) as pdf:
                total_pages = len(pdf.pages)
                if total_pages == 0:
                    issue = ExtractionIssue(
                        issue_id=f"EXT_{document_id}_NO_PAGES",
                        severity="P0",
                        issue_type="CORRUPT_PDF",
                        affected_file=str(file_path),
                        document_id=document_id,
                        description="PDF has 0 pages or empty structure",
                        recommended_action="Inspect corrupt document source",
                    )
                    issues.append(issue)
                    doc_res = ExtractionDocumentResult(
                        document_id=document_id,
                        document_byte_sha256=document_hash,
                        source_file=file_path.name,
                        program_codes=program_codes,
                        extraction_status=ExtractionStatus.FAILED,
                        total_pages=0,
                        extractor_name=self.name,
                        extractor_version=self.version,
                        issues=[issue.issue_id],
                        processing_time_ms=round((time.time() - t0) * 1000, 2),
                    )
                    return doc_res, [], [], [], issues

                for idx, page in enumerate(pdf.pages):
                    page_num = idx + 1  # 1-based PDF page index
                    page_warnings: list[str] = []

                    # 1. Extract tables first to obtain table bounding boxes
                    tables = extract_page_tables(
                        page_data=page,
                        document_id=document_id,
                        document_hash=document_hash,
                        page_number=page_num,
                        method=self.name,
                    )
                    table_bboxes = [t.bbox for t in tables if t.bbox]
                    all_tables.extend(tables)

                    # 2. Extract text blocks
                    blocks = extract_page_text_blocks(
                        page_data=page,
                        document_id=document_id,
                        document_hash=document_hash,
                        page_number=page_num,
                        table_bboxes=table_bboxes,
                        method=self.name,
                    )
                    all_blocks.extend(blocks)

                    raw_text = page.extract_text() or ""
                    char_count = len(raw_text.strip())
                    word_count = len(raw_text.split())
                    image_count = len(page.images)

                    p_status, scan_reason = classify_page_extraction_status(
                        char_count=char_count,
                        image_count=image_count,
                    )

                    if scan_reason:
                        page_warnings.append(scan_reason)

                    # Accumulate table warnings if any
                    for t in tables:
                        page_warnings.extend(t.warnings)

                    page_obj = ExtractedPage(
                        document_id=document_id,
                        document_byte_sha256=document_hash,
                        program_codes=program_codes,
                        page_number=page_num,
                        total_pages=total_pages,
                        extraction_status=p_status,
                        extractor_name=self.name,
                        extractor_version=self.version,
                        char_count=char_count,
                        word_count=word_count,
                        image_count=image_count,
                        table_count=len(tables),
                        text_blocks=blocks,
                        tables=tables,
                        warnings=sorted(set(page_warnings)),
                    )
                    extracted_pages.append(page_obj)

        except Exception as err:  # noqa: BLE001 - isolated document crash prevention
            issue = ExtractionIssue(
                issue_id=f"EXT_{document_id}_CRASH",
                severity="P0",
                issue_type="PARSER_ERROR",
                affected_file=str(file_path),
                document_id=document_id,
                description=f"Parser raised unhandled exception: {err}",
                recommended_action="Quarantine file or review PDF syntax",
            )
            issues.append(issue)
            doc_res = ExtractionDocumentResult(
                document_id=document_id,
                document_byte_sha256=document_hash,
                source_file=file_path.name,
                program_codes=program_codes,
                extraction_status=ExtractionStatus.FAILED,
                total_pages=0,
                extractor_name=self.name,
                extractor_version=self.version,
                issues=[issue.issue_id],
                processing_time_ms=round((time.time() - t0) * 1000, 2),
            )
            return doc_res, [], [], [], issues

        # Compute document level status
        statuses = [p.extraction_status for p in extracted_pages]
        ocr_cnt = statuses.count(ExtractionStatus.REQUIRES_OCR_REVIEW)
        ext_cnt = statuses.count(ExtractionStatus.EXTRACTED)
        empty_cnt = statuses.count(ExtractionStatus.EMPTY)

        if ocr_cnt == len(statuses):
            doc_status = ExtractionStatus.REQUIRES_OCR_REVIEW
            issues.append(
                ExtractionIssue(
                    issue_id=f"EXT_{document_id}_SCANNED_DOC",
                    severity="P2",
                    issue_type="REQUIRES_OCR_REVIEW",
                    affected_file=str(file_path),
                    document_id=document_id,
                    description=f"All {len(statuses)} pages are scanned images with zero extractable digital text",
                    recommended_action="Flag for future OCR processing in Task 2.4 / Phase 2 review",
                )
            )
        elif ext_cnt == len(statuses):
            doc_status = ExtractionStatus.EXTRACTED
        elif ext_cnt > 0:
            doc_status = ExtractionStatus.PARTIAL
        else:
            doc_status = ExtractionStatus.REQUIRES_OCR_REVIEW

        doc_res = ExtractionDocumentResult(
            document_id=document_id,
            document_byte_sha256=document_hash,
            source_file=file_path.name,
            program_codes=program_codes,
            extraction_status=doc_status,
            total_pages=len(extracted_pages),
            extracted_pages_count=ext_cnt,
            ocr_review_pages_count=ocr_cnt,
            empty_pages_count=empty_cnt,
            failed_pages_count=0,
            total_text_blocks=len(all_blocks),
            total_tables=len(all_tables),
            extractor_name=self.name,
            extractor_version=self.version,
            integrity_verified=True,
            review_status="UNREVIEWED",
            issues=[iss.issue_id for iss in issues],
            processing_time_ms=round((time.time() - t0) * 1000, 2),
        )

        return doc_res, extracted_pages, all_blocks, all_tables, issues


class PyMuPDFParser(BasePdfParser):
    """High-speed alternative parser using PyMuPDF."""

    @property
    def name(self) -> str:
        return "pymupdf"

    @property
    def version(self) -> str:
        return getattr(pymupdf, "__version__", "unknown")

    def parse_pdf(
        self,
        file_path: Path,
        document_id: str,
        document_hash: str,
        program_codes: list[str],
    ) -> tuple[
        ExtractionDocumentResult,
        list[ExtractedPage],
        list[ExtractedTextBlock],
        list[ExtractedTable],
        list[ExtractionIssue],
    ]:
        t0 = time.time()
        issues: list[ExtractionIssue] = []
        extracted_pages: list[ExtractedPage] = []
        all_blocks: list[ExtractedTextBlock] = []
        all_tables: list[ExtractedTable] = []

        try:
            doc = pymupdf.open(str(file_path))
            total_pages = len(doc)
            if total_pages == 0:
                issue = ExtractionIssue(
                    issue_id=f"EXT_{document_id}_NO_PAGES",
                    severity="P0",
                    issue_type="CORRUPT_PDF",
                    affected_file=str(file_path),
                    document_id=document_id,
                    description="PDF has 0 pages",
                    recommended_action="Inspect corrupt document source",
                )
                issues.append(issue)
                doc_res = ExtractionDocumentResult(
                    document_id=document_id,
                    document_byte_sha256=document_hash,
                    source_file=file_path.name,
                    program_codes=program_codes,
                    extraction_status=ExtractionStatus.FAILED,
                    total_pages=0,
                    extractor_name=self.name,
                    extractor_version=self.version,
                    issues=[issue.issue_id],
                    processing_time_ms=round((time.time() - t0) * 1000, 2),
                )
                return doc_res, [], [], [], issues

            for idx, page in enumerate(doc):
                page_num = idx + 1
                page_warnings: list[str] = []

                # Extract text
                raw_text = page.get_text() or ""
                char_count = len(raw_text.strip())
                word_count = len(raw_text.split())
                image_count = len(page.get_images())

                p_status, scan_reason = classify_page_extraction_status(
                    char_count=char_count,
                    image_count=image_count,
                )
                if scan_reason:
                    page_warnings.append(scan_reason)

                page_blocks = []
                if char_count > 0:
                    text_blocks = page.get_text("blocks")
                    for b_idx, b in enumerate(text_blocks):
                        # b is (x0, y0, x1, y1, text, block_no, block_type)
                        b_text = b[4].strip()
                        if b_text:
                            page_blocks.append(
                                ExtractedTextBlock(
                                    block_id=f"{document_id}_p{page_num}_b{b_idx}",
                                    document_id=document_id,
                                    document_byte_sha256=document_hash,
                                    page_number=page_num,
                                    block_index=b_idx,
                                    reading_order=b_idx,
                                    raw_text=b_text,
                                    cleaned_text=b_text,
                                    bbox=[float(b[0]), float(b[1]), float(b[2]), float(b[3])],
                                    extraction_method=self.name,
                                )
                            )
                all_blocks.extend(page_blocks)

                extracted_pages.append(
                    ExtractedPage(
                        document_id=document_id,
                        document_byte_sha256=document_hash,
                        program_codes=program_codes,
                        page_number=page_num,
                        total_pages=total_pages,
                        extraction_status=p_status,
                        extractor_name=self.name,
                        extractor_version=self.version,
                        char_count=char_count,
                        word_count=word_count,
                        image_count=image_count,
                        table_count=0,
                        text_blocks=page_blocks,
                        tables=[],
                        warnings=page_warnings,
                    )
                )

        except Exception as err:  # noqa: BLE001 - isolated document crash prevention
            issue = ExtractionIssue(
                issue_id=f"EXT_{document_id}_CRASH",
                severity="P0",
                issue_type="PARSER_ERROR",
                affected_file=str(file_path),
                document_id=document_id,
                description=f"PyMuPDF crashed on file: {err}",
                recommended_action="Quarantine file",
            )
            issues.append(issue)
            doc_res = ExtractionDocumentResult(
                document_id=document_id,
                document_byte_sha256=document_hash,
                source_file=file_path.name,
                program_codes=program_codes,
                extraction_status=ExtractionStatus.FAILED,
                total_pages=0,
                extractor_name=self.name,
                extractor_version=self.version,
                issues=[issue.issue_id],
                processing_time_ms=round((time.time() - t0) * 1000, 2),
            )
            return doc_res, [], [], [], issues

        statuses = [p.extraction_status for p in extracted_pages]
        ocr_cnt = statuses.count(ExtractionStatus.REQUIRES_OCR_REVIEW)
        ext_cnt = statuses.count(ExtractionStatus.EXTRACTED)

        doc_status = (
            ExtractionStatus.REQUIRES_OCR_REVIEW
            if ocr_cnt == len(statuses)
            else (ExtractionStatus.EXTRACTED if ext_cnt == len(statuses) else ExtractionStatus.PARTIAL)
        )

        doc_res = ExtractionDocumentResult(
            document_id=document_id,
            document_byte_sha256=document_hash,
            source_file=file_path.name,
            program_codes=program_codes,
            extraction_status=doc_status,
            total_pages=len(extracted_pages),
            extracted_pages_count=ext_cnt,
            ocr_review_pages_count=ocr_cnt,
            empty_pages_count=statuses.count(ExtractionStatus.EMPTY),
            total_text_blocks=len(all_blocks),
            total_tables=0,
            extractor_name=self.name,
            extractor_version=self.version,
            integrity_verified=True,
            review_status="UNREVIEWED",
            issues=[iss.issue_id for iss in issues],
            processing_time_ms=round((time.time() - t0) * 1000, 2),
        )

        return doc_res, extracted_pages, all_blocks, all_tables, issues
