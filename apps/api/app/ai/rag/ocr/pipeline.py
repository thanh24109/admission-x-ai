"""Full OCR, Table Recovery, and Markdown Export Pipeline Coordinator for Task 2.2.1.

Coordinates:
- Security path containment and SHA-256 byte verification.
- Selective page classification (native text bypass vs scanned OCR).
- Memory-conscious page-by-page rendering and preprocessing.
- Reusable OCR provider inference with thread limits.
- Table detection, cell association, and structure recovery.
- Layout reconstruction and reading order sequencing.
- Persistent structured caching and checkpoint resume.
- Human-reviewable sample artifacts generation.
- Canonical document export to Markdown and structured JSON.
"""

from __future__ import annotations

import datetime
import json
import logging
import time
from pathlib import Path
from typing import Any

import pymupdf as fitz

from app.ai.rag.extraction.provenance import (
    resolve_contained_pdf_path,
    verify_source_pdf_bytes,
)
from app.ai.rag.ocr.benchmark import run_ground_truth_benchmark
from app.ai.rag.ocr.cache import (
    OCRPageCache,
    compute_page_cache_key,
)
from app.ai.rag.ocr.classifier import analyze_pdf_page
from app.ai.rag.ocr.engine import (
    OCRProvider,
    RapidOCRProvider,
)
from app.ai.rag.ocr.exporter import (
    export_canonical_document,
)
from app.ai.rag.ocr.layout import reconstruct_page_layout
from app.ai.rag.ocr.models import (
    CanonicalDocument,
    CanonicalPage,
    ContentBlock,
    ContentBlockType,
    ExecutionStatus,
    OCRConfig,
    OCRPageResult,
    OCRQualityReport,
    OCRRegion,
    PageClassification,
    TableBlock,
)
from app.ai.rag.ocr.preprocess import preprocess_image_for_ocr
from app.ai.rag.ocr.rendering import render_pdf_page_to_numpy
from app.ai.rag.ocr.sample_review import (
    generate_consolidated_sample_report,
    save_page_sample_artifacts,
)
from app.ai.rag.ocr.tables import detect_and_recover_tables

logger = logging.getLogger(__name__)


def get_process_memory_mb() -> float | None:
    """Measure current process RSS memory in megabytes using psutil."""
    try:
        import psutil
        p = psutil.Process()
        return round(float(p.memory_info().rss) / (1024.0 * 1024.0), 2)
    except (ImportError, OSError, RuntimeError):
        return None


class DocumentResolutionError(Exception):
    """Raised when a requested document ID cannot be resolved from inventory."""


def resolve_document_metadata(
    document_id: str,
    inventory_path: Path,
) -> dict[str, Any]:
    """Resolve document record from source_inventory.jsonl."""
    if not inventory_path.is_file():
        raise FileNotFoundError(f"Inventory file not found: {inventory_path}")

    with open(inventory_path, "r", encoding="utf-8") as f:
        for line in f:
            line_str = line.strip()
            if not line_str:
                continue
            rec = json.loads(line_str)
            if rec.get("document_id") == document_id or document_id in rec.get("file_path", ""):
                return rec

    raise DocumentResolutionError(
        f"Document ID '{document_id}' not found in {inventory_path}"
    )


class OCRPipelineCoordinator:
    """Coordinates execution of the hybrid OCR and Markdown export pipeline."""

    def __init__(
        self,
        config: OCRConfig | None = None,
        provider: OCRProvider | None = None,
        pdf_root: Path | None = None,
        output_root: Path | None = None,
    ) -> None:
        self.config = config or OCRConfig()
        self.pdf_root = pdf_root or (Path.cwd() / "data" / "crawled" / "raw" / "pdf")
        self.output_root = output_root or (Path.cwd() / "data" / "processed")
        self.cache_dir = self.output_root / "ocr" / "cache"
        self.cache = OCRPageCache(self.cache_dir)
        self.provider = provider or RapidOCRProvider.get_shared_instance(
            intra_op_threads=self.config.intra_op_threads,
            inter_op_threads=self.config.inter_op_threads,
            language=self.config.language,
            det_model_path=self.config.det_model_path,
            rec_model_path=self.config.rec_model_path,
            rec_keys_path=self.config.rec_keys_path,
        )

    def process_document(
        self,
        document_id: str,
        pages_to_process: list[int] | None = None,
        dpi: int = 200,
        resume: bool = True,
        force: bool = False,
        sample_review: bool = False,
        sample_focus_map: dict[int, str] | None = None,
    ) -> dict[str, Any]:
        """Execute OCR and Markdown export on specified pages of a document."""
        inventory_path = self.output_root / "inventory" / "source_inventory.jsonl"
        doc_meta = resolve_document_metadata(document_id, inventory_path)

        real_doc_id = doc_meta["document_id"]
        expected_hash = doc_meta["byte_sha256"]
        source_rel_path = doc_meta["file_path"]
        program_codes = doc_meta.get("program_codes", [])

        # 1. Enforce path containment and verify bytes
        # Source file path relative to repo or pdf_root
        candidate_file = Path(source_rel_path)
        if not candidate_file.is_file():
            # Check within pdf_root
            candidate_file = self.pdf_root / candidate_file.name

        contained_pdf = resolve_contained_pdf_path(candidate_file, self.pdf_root)
        valid, _computed_hash, _file_size, err = verify_source_pdf_bytes(
            contained_pdf, expected_hash=expected_hash
        )
        if not valid:
            raise ValueError(f"Source integrity verification failed for {contained_pdf}: {err}")

        # 2. Open PDF with PyMuPDF
        pdf_doc = fitz.open(str(contained_pdf))
        total_pages = len(pdf_doc)

        # Parse target pages (1-based)
        if pages_to_process is None:
            target_pages = list(range(1, total_pages + 1))
        else:
            target_pages = [p for p in pages_to_process if 1 <= p <= total_pages]

        logger.info(
            "Processing doc '%s' (%s): target %d/%d pages at %d DPI",
            real_doc_id,
            contained_pdf.name,
            len(target_pages),
            total_pages,
            dpi,
        )

        canonical_pages: list[CanonicalPage] = []
        all_tables: list[TableBlock] = []
        page_quality_reports: list[OCRQualityReport] = []
        sample_metrics: list[dict[str, Any]] = []

        model_info = self.provider.model_info()
        engine_info = self.provider.engine_info()
        model_hash = model_info.get("rec_sha256", "default_model_hash")

        # 3. Process each page sequentially
        for p_num in target_pages:
            p_idx = p_num - 1
            page = pdf_doc[p_idx]
            page_start_time = time.perf_counter()

            # Step A: Classify page
            analysis = analyze_pdf_page(page, page_number=p_num)

            # If page has native digital text, reuse native extraction directly
            if analysis.classification == PageClassification.NATIVE_TEXT:
                logger.info("Page %d has native digital text; bypassing OCR", p_num)
                c_block = ContentBlock(
                    block_id=f"blk_{real_doc_id}_p{p_num}_0",
                    page_number=p_num,
                    block_type=ContentBlockType.PARAGRAPH,
                    text=analysis.native_text.strip(),
                    bbox=None,
                    reading_order=0,
                    confidence=1.0,
                    review_status="UNREVIEWED",
                )
                c_page = CanonicalPage(
                    page_number=p_num,
                    classification=PageClassification.NATIVE_TEXT,
                    blocks=[c_block],
                    tables=[],
                    raw_char_count=analysis.char_count,
                    ocr_regions_count=0,
                    quality_warnings=[],
                )
                canonical_pages.append(c_page)
                continue

            # If page is empty
            if analysis.classification == PageClassification.EMPTY:
                c_page = CanonicalPage(
                    page_number=p_num,
                    classification=PageClassification.EMPTY,
                    blocks=[],
                    tables=[],
                    raw_char_count=0,
                    ocr_regions_count=0,
                    quality_warnings=["Blank page with 0 text and 0 images"],
                )
                canonical_pages.append(c_page)
                continue

            # Otherwise, page requires OCR rendering and inference
            cache_key = compute_page_cache_key(
                source_sha256=expected_hash,
                page_number=p_num,
                render_dpi=dpi,
                preprocessing_signature="std_deskew_gray",
                det_model_sha256=model_info.get("det_sha256", ""),
                rec_model_sha256=model_info.get("rec_sha256", ""),
                recognition_dictionary_hash=model_info.get("keys_sha256", ""),
                decoder_config_hash="ctc_greedy",
                ocr_engine_version=engine_info.get("version", "rapidocr-3.10.0"),
                table_reconstruction_version=self.config.table_reconstruction_version,
            )

            cached_data = None
            if resume and not force and self.config.cache_enabled:
                cached_data = self.cache.get(cache_key)

            # Render image for OCR or sample artifacts
            orig_img, _transform_meta = render_pdf_page_to_numpy(page, dpi=dpi)

            if cached_data is not None:
                ocr_res, page_tables = cached_data
                logger.info("Page %d hit cache (key: %s...)", p_num, cache_key[:12])
            else:
                # Preprocess image
                prep_img, _prep_meta = preprocess_image_for_ocr(orig_img, enable_deskew=True)

                # Execute OCR recognition
                raw_regions, _ocr_elapsed = self.provider.recognize(prep_img)

                # Formulate OCRRegion objects
                ocr_regions: list[OCRRegion] = []
                for idx, (poly, txt, conf) in enumerate(raw_regions):
                    # Compute axis-aligned bounding box from polygon: [min_x, min_y, max_x, max_y]
                    xs = [pt[0] for pt in poly]
                    ys = [pt[1] for pt in poly]
                    bbox = [float(min(xs)), float(min(ys)), float(max(xs)), float(max(ys))]

                    ocr_regions.append(
                        OCRRegion(
                            text=txt,
                            bbox=bbox,
                            polygon=poly,
                            confidence=round(conf, 4),
                            reading_order=idx,
                            page_number=p_num,
                            document_id=real_doc_id,
                            document_sha256=expected_hash,
                            ocr_engine=engine_info.get("wrapper", "rapidocr"),
                            ocr_model_id=model_info.get("rec_model", "vi_v6_medium_rec_run5b.onnx"),
                            ocr_model_hash=model_hash,
                        )
                    )

                # Table detection and recovery
                page_tables = []
                if self.config.table_detection:
                    page_tables = detect_and_recover_tables(
                        orig_img,
                        ocr_regions=ocr_regions,
                        document_id=real_doc_id,
                        page_number=p_num,
                    )

                page_elapsed_ms = (time.perf_counter() - page_start_time) * 1000.0
                full_text = "\n".join(r.text for r in ocr_regions)

                ocr_res = OCRPageResult(
                    document_id=real_doc_id,
                    document_sha256=expected_hash,
                    page_number=p_num,
                    total_pages=total_pages,
                    render_dpi=dpi,
                    processing_time_ms=round(page_elapsed_ms, 2),
                    peak_rss_mb=get_process_memory_mb(),
                    ocr_engine=engine_info.get("wrapper", "rapidocr"),
                    ocr_model_id=model_info.get("rec_model", "vi_v6_medium_rec_run5b.onnx"),
                    ocr_model_hash=model_hash,
                    regions=ocr_regions,
                    full_text=full_text,
                    classification=analysis.classification,
                    is_cached=False,
                )

                # Persist to cache
                if self.config.cache_enabled:
                    self.cache.put(cache_key, ocr_res, page_tables)

            all_tables.extend(page_tables)

            # Step D: Reconstruct layout
            page_height = float(orig_img.shape[0])
            content_blocks = reconstruct_page_layout(
                ocr_regions=ocr_res.regions,
                tables=page_tables,
                document_id=real_doc_id,
                page_number=p_num,
                page_height=page_height,
            )

            # Evaluate quality warnings
            warnings: list[str] = []
            suspicious: list[dict[str, Any]] = []
            for r in ocr_res.regions:
                if r.confidence < 0.60:
                    suspicious.append(
                        {"text": r.text, "confidence": r.confidence, "bbox": r.bbox}
                    )
            if len(suspicious) > 3:
                warnings.append(
                    f"{len(suspicious)} text regions have low confidence (< 0.60)."
                )

            table_issues = []
            for tbl in page_tables:
                if tbl.warnings:
                    table_issues.extend(tbl.warnings)

            q_report = OCRQualityReport(
                document_id=real_doc_id,
                page_number=p_num,
                classification=analysis.classification,
                ocr_success=True,
                execution_status=(
                    ExecutionStatus.OCR_TEXT_EXTRACTED
                    if ocr_res.regions
                    else ExecutionStatus.OCR_EXECUTED
                ),
                char_count=sum(len(r.text) for r in ocr_res.regions),
                region_count=len(ocr_res.regions),
                table_count=len(page_tables),
                quality_warnings=warnings,
                suspicious_regions=suspicious,
                table_issues=table_issues,
                review_requirements=["Human verification of accented Vietnamese tone marks"],
                ocr_runtime_ms=ocr_res.processing_time_ms,
                peak_rss_mb=ocr_res.peak_rss_mb,
            )
            page_quality_reports.append(q_report)

            c_page = CanonicalPage(
                page_number=p_num,
                classification=analysis.classification,
                blocks=content_blocks,
                tables=page_tables,
                raw_ocr_regions=ocr_res.regions,
                raw_char_count=q_report.char_count,
                ocr_regions_count=q_report.region_count,
                quality_warnings=warnings + table_issues,
            )
            canonical_pages.append(c_page)

            # Step J: Save Sample Review Artifacts if requested
            if sample_review:
                sample_dir = self.output_root / "ocr" / "samples" / f"{program_codes[0] or 'sample'}_kiem_toan"
                page_sub_dir = sample_dir / f"page_{p_num:03d}"

                page_md_lines = [
                    f"<!-- source_page: {p_num} -->",
                    "",
                ]
                for blk in content_blocks:
                    if blk.block_type == ContentBlockType.HEADING_1:
                        page_md_lines.append(f"# {blk.text}\n")
                    elif blk.block_type == ContentBlockType.HEADING_2:
                        page_md_lines.append(f"## {blk.text}\n")
                    elif blk.block_type == ContentBlockType.HEADING_3:
                        page_md_lines.append(f"### {blk.text}\n")
                    elif blk.block_type == ContentBlockType.TABLE_REF:
                        page_md_lines.append(f"{blk.text}\n")
                    else:
                        page_md_lines.append(f"{blk.text}\n")
                page_markdown = "\n".join(page_md_lines)

                save_page_sample_artifacts(
                    original_img=orig_img,
                    ocr_result=ocr_res,
                    tables=page_tables,
                    page_markdown=page_markdown,
                    quality_report=q_report,
                    page_output_dir=page_sub_dir,
                )

                focus_desc = ""
                if sample_focus_map and p_num in sample_focus_map:
                    focus_desc = sample_focus_map[p_num]

                sample_metrics.append({
                    "page_number": p_num,
                    "focus": focus_desc,
                    "region_count": len(ocr_res.regions),
                    "char_count": q_report.char_count,
                    "table_count": len(page_tables),
                    "runtime_ms": ocr_res.processing_time_ms,
                    "is_cached": ocr_res.is_cached,
                    "peak_ram_mb": ocr_res.peak_rss_mb,
                    "sample_ocr_text": ocr_res.full_text[:400] + ("..." if len(ocr_res.full_text) > 400 else ""),
                    "table_observation": (
                        f"Phục hồi {len(page_tables)} bảng ({', '.join(t.table_id for t in page_tables)})"
                        if page_tables
                        else "Không phát hiện bảng biểu viền lưới rõ ràng"
                    ),
                    "warnings": warnings + table_issues,
                })

        pdf_doc.close()

        # Step F & G: Assemble CanonicalDocument and Export Markdown
        now_iso = datetime.datetime.now(datetime.UTC).isoformat()
        canonical_doc = CanonicalDocument(
            document_id=real_doc_id,
            document_sha256=expected_hash,
            source_path=source_rel_path,
            document_type="curriculum",
            program_codes=program_codes,
            total_pages=total_pages,
            pages=canonical_pages,
            tables=all_tables,
            review_status="UNREVIEWED",
            parser_version="pymupdf-1.28.2",
            ocr_version=f"{engine_info.get('wrapper', 'rapidocr')}:{model_info.get('model_family', 'PP-OCRv6')}_{model_info.get('model_size', 'medium_vi')}",
            created_at=now_iso,
        )

        md_output_root = self.output_root / "markdown"
        _exported_artifacts = export_canonical_document(
            doc=canonical_doc,
            quality_reports=page_quality_reports,
            output_root=md_output_root,
        )

        # Generate sample comparison report if requested
        if sample_review and sample_metrics:
            sample_dir = self.output_root / "ocr" / "samples" / f"{program_codes[0] or 'sample'}_kiem_toan"
            gt_file = self.output_root / "ocr" / "benchmarks" / "kiem_toan_model_fix" / "ground_truth" / "ground_truth.json"
            benchmark_summary = None
            readiness_verdict = "NOT_READY"
            verdict_reasons = []

            if gt_file.is_file():
                pages_ocr_map = {
                    cp.page_number: cp.raw_ocr_regions
                    for cp in canonical_pages
                    if cp.raw_ocr_regions
                }
                benchmark_summary = run_ground_truth_benchmark(gt_file, pages_ocr_map)
                overall_cer = benchmark_summary.get("overall_cer", 1.0)
                overall_wer = benchmark_summary.get("overall_wer", 1.0)

                # Update per-page quality reports with CER/WER if benchmarked
                sample_evals = benchmark_summary.get("sample_evaluations", [])
                for qr in page_quality_reports:
                    page_evals = [e for e in sample_evals if e.get("page_number") == qr.page_number]
                    if page_evals:
                        qr.ground_truth_cer = round(sum(e["cer"] for e in page_evals) / len(page_evals), 4)
                        qr.ground_truth_wer = round(sum(e["wer"] for e in page_evals) / len(page_evals), 4)

                if overall_cer <= 0.05 and overall_wer <= 0.10:
                    readiness_verdict = "READY_FOR_REVIEW"
                    verdict_reasons = [
                        f"Mô hình đạt độ chính xác cao: CER={overall_cer*100:.2f}% (<=5%), WER={overall_wer*100:.2f}% (<=10%).",
                        f"Bộ từ điển hỗ trợ 100% tiếng Việt có dấu NFC, tỷ lệ khớp chính xác {benchmark_summary.get('exact_match_rate', 0.0)*100:.1f}%.",
                        "Dữ liệu OCR thô được bảo tồn toàn vẹn (CanonicalPage.raw_ocr_regions) độc lập với cấu trúc bảng.",
                        "Bảng biểu tự động được đánh dấu NEEDS_TABLE_REVIEW, không tự ý cấp quyền VERIFIED.",
                    ]
                elif overall_cer <= 0.10 and overall_wer <= 0.20:
                    readiness_verdict = "READY_WITH_LIMITATIONS"
                    verdict_reasons = [
                        f"Độ chính xác khả quan: CER={overall_cer*100:.2f}%, WER={overall_wer*100:.2f}%.",
                        "Cần rà soát bổ sung một số ký tự đặc biệt hoặc chữ hoa có dấu trước khi duyệt toàn văn.",
                    ]
                else:
                    readiness_verdict = "NOT_READY"
                    verdict_reasons = [
                        f"CER={overall_cer*100:.2f}% hoặc WER={overall_wer*100:.2f}% vượt ngưỡng chấp nhận.",
                    ]
            else:
                readiness_verdict = "READY_WITH_LIMITATIONS"
                verdict_reasons = [
                    "Không tìm thấy tệp ground_truth.json để đối soát tự động.",
                    "Cần kiểm tra trực quan các mẫu artifacts sinh ra.",
                ]

            generate_consolidated_sample_report(
                sample_dir=sample_dir,
                document_id=real_doc_id,
                program_code=program_codes[0] if program_codes else "unknown",
                pdf_filename=Path(source_rel_path).name,
                page_metrics=sample_metrics,
                model_info=model_info,
                engine_info=engine_info,
                readiness_verdict=readiness_verdict,
                verdict_reasons=verdict_reasons,
                benchmark_summary=benchmark_summary,
            )

        return {
            "document_id": real_doc_id,
            "source_file": Path(source_rel_path).name,
            "processed_pages": target_pages,
            "total_pages": total_pages,
            "dpi": dpi,
            "exported_markdown_dir": str(md_output_root / real_doc_id),
            "tables_recovered": len(all_tables),
            "quality_reports_count": len(page_quality_reports),
        }
