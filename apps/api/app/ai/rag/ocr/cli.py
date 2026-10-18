"""Step L: Standalone offline CLI for Task 2.2.1 OCR and Markdown Export.

Usage:
  uv run python -m app.ai.rag.ocr.cli \\
    --document-id doc_f6203660a494 \\
    --pages 2,3,7,10,11 \\
    --dpi 200 \\
    --resume \\
    --sample-review
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

from app.ai.rag.ocr.models import OCRConfig
from app.ai.rag.ocr.pipeline import OCRPipelineCoordinator, resolve_document_metadata

logger = logging.getLogger("rag.ocr.cli")


def parse_page_numbers(pages_str: str) -> list[int]:
    """Parse comma-separated or range page strings (e.g. '2,3,7,10,11' or '1-5')."""
    pages: set[int] = set()
    for part in pages_str.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start_s, end_s = part.split("-", 1)
            for p in range(int(start_s), int(end_s) + 1):
                if p >= 1:
                    pages.add(p)
        else:
            p = int(part)
            if p >= 1:
                pages.add(p)
    return sorted(pages)


def main(argv: list[str] | None = None) -> int:
    """Main CLI entrypoint."""
    parser = argparse.ArgumentParser(
        description="Admission X AI — Phase 2 Task 2.2.1 Lightweight Hybrid OCR & Markdown Export"
    )
    parser.add_argument(
        "--document-id",
        type=str,
        default="doc_f6203660a494",
        help="Target document ID or file path substring (default: doc_f6203660a494 / Kiem toan)",
    )
    parser.add_argument(
        "--pages",
        type=str,
        default="2,3,7,10,11",
        help="Comma-separated 1-based page numbers to process (e.g. '2,3,7,10,11')",
    )
    parser.add_argument(
        "--dpi",
        type=int,
        default=200,
        help="Render DPI for OCR (default: 200, retry: 300)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate inputs and models without executing OCR",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        default=True,
        help="Reuse cached page results if available (default: True)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force recomputation, bypassing cached page results",
    )
    parser.add_argument(
        "--benchmark",
        action="store_true",
        help="Print detailed execution and memory benchmark metrics",
    )
    parser.add_argument(
        "--sample-review",
        action="store_true",
        default=True,
        help="Generate human-reviewable inspection packages in data/processed/ocr/samples/",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Exit with non-zero exit code if any quality warnings occur",
    )
    parser.add_argument(
        "--output-root",
        type=Path,
        default=None,
        help="Custom output root directory (default: data/processed)",
    )
    parser.add_argument(
        "--rec-model",
        type=str,
        default=None,
        help="Custom recognition ONNX model path or filename",
    )
    parser.add_argument(
        "--dict-path",
        type=str,
        default=None,
        help="Custom recognition character dictionary path or filename",
    )
    parser.add_argument(
        "--det-model",
        type=str,
        default=None,
        help="Custom detection ONNX model path or filename",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Enable detailed debug logs",
    )

    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    output_root = args.output_root or (Path.cwd() / "data" / "processed")
    target_pages = parse_page_numbers(args.pages)

    print("=====================================================================")
    print(" ADMISSION X AI — PHASE 2 TASK 2.2.1 HYBRID OCR & MARKDOWN EXPORT")
    print("=====================================================================")
    print(f" Target Document:  {args.document_id}")
    print(f" Target Pages:     {target_pages}")
    print(f" Render DPI:       {args.dpi}")
    print(f" Resume / Cache:   {args.resume} (force={args.force})")
    print(f" Sample Review:    {args.sample_review}")
    print(f" Dry Run:          {args.dry_run}")
    print("---------------------------------------------------------------------")

    # Sample focus descriptions for 5 benchmark pages
    sample_focus_map = {
        2: "Thông tin chung chương trình đào tạo (Mục tiêu, đối tượng, thời gian)",
        3: "Đoạn văn và cấu trúc tài liệu (Quy định đào tạo, văn bằng, thang điểm)",
        7: "Ma trận chuẩn đầu ra và ma trận học phần (Bảng ma trận phức tạp)",
        10: "Cơ cấu chương trình đào tạo (Phục hồi hàng/cột khối kiến thức)",
        11: "Danh mục học phần và số tín chỉ (Mã học phần, số tín chỉ, căn lề ô)",
    }

    config = OCRConfig(
        default_dpi=args.dpi,
        cache_enabled=args.resume and not args.force,
        resume_enabled=args.resume,
        rec_model_path=args.rec_model,
        rec_keys_path=args.dict_path,
        det_model_path=args.det_model,
    )

    try:
        coordinator = OCRPipelineCoordinator(
            config=config,
            output_root=output_root,
        )

        if args.dry_run:
            print("[DRY-RUN] Validating document existence and models...")
            inv_path = output_root / "inventory" / "source_inventory.jsonl"
            meta = resolve_document_metadata(args.document_id, inv_path)
            print(f"[DRY-RUN] Document verified: {meta['document_id']} ({meta['file_path']})")
            print(f"[DRY-RUN] SHA-256: {meta['byte_sha256']}")
            m_info = coordinator.provider.model_info()
            print(f"[DRY-RUN] OCR Model: {m_info['model_family']} ({m_info['rec_model']})")
            print("[DRY-RUN] Validation completed successfully. Exiting.")
            return 0

        # Execute OCR processing
        result = coordinator.process_document(
            document_id=args.document_id,
            pages_to_process=target_pages,
            dpi=args.dpi,
            resume=args.resume,
            force=args.force,
            sample_review=args.sample_review,
            sample_focus_map=sample_focus_map,
        )

        print("\n[SUCCESS] Pipeline execution finished successfully!")
        print(f" - Document ID:        {result['document_id']}")
        print(f" - Source File:        {result['source_file']}")
        print(f" - Pages Processed:    {result['processed_pages']}")
        print(f" - Tables Recovered:   {result['tables_recovered']}")
        print(f" - Markdown Directory: {result['exported_markdown_dir']}")

        if args.sample_review:
            samples_dir = output_root / "ocr" / "samples"
            print(f" - Sample Artifacts:   {samples_dir}")

        return 0

    except Exception as exc:
        logger.exception("OCR pipeline execution failed")
        print(f"\n[ERROR] Pipeline failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
