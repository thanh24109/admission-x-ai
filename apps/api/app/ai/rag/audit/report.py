"""Deterministic artifact generators and report formatters for Task 2.1."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.models import (
    AuditSummary,
    IntegrityStatus,
    MappingStatus,
    ProgramDocumentMapping,
    ProgramRecord,
    SourceDocument,
)


def export_jsonl(path: Path, items: list[dict]) -> None:
    """Write list of dicts to a JSONL file in UTF-8 with deterministic indentation/newlines."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.writelines(json.dumps(item, ensure_ascii=False) + "\n" for item in items)


def generate_audit_artifacts(
    output_root: Path,
    input_root: Path,
    documents: list[SourceDocument],
    programs: list[ProgramRecord],
    mappings: list[ProgramDocumentMapping],
    ledger: IssueLedger,
    manifest_urls_count: int,
    reported_programs_count: int,
    dry_run: bool = False,
) -> AuditSummary:
    """Generate canonical inventory and report artifacts.

    Outputs:
    - data/processed/inventory/source_inventory.jsonl
    - data/processed/inventory/program_document_map.jsonl
    - data/processed/reports/source_audit_issues.jsonl
    - data/processed/reports/source_audit_summary.json
    - data/processed/reports/source_audit_summary.md
    """
    now_iso = datetime.now(UTC).isoformat()
    issues = ledger.get_issues()
    severity_counts = ledger.count_by_severity()

    hash_verified = sum(
        1 for d in documents if d.integrity_status == IntegrityStatus.MATCHES_MANIFEST
    )
    hash_mismatch = sum(
        1 for d in documents if d.integrity_status == IntegrityStatus.HASH_MISMATCH
    )
    missing_files = sum(
        1 for d in documents if d.integrity_status == IntegrityStatus.FILE_MISSING
    )
    corrupt_files = sum(
        1 for d in documents if d.integrity_status == IntegrityStatus.INVALID_FILE
    )
    unmapped_docs = sum(
        1 for d in documents if d.mapping_status == MappingStatus.UNMAPPED
    )
    ambiguous_maps = sum(
        1 for m in mappings if m.mapping_status == MappingStatus.AMBIGUOUS
    )

    files_on_disk = sum(1 for d in documents if d.file_path is not None)

    summary = AuditSummary(
        audit_timestamp=now_iso,
        input_root=str(input_root),
        output_root=str(output_root),
        total_manifest_urls=manifest_urls_count,
        total_files_on_disk=files_on_disk,
        total_programs_reported=reported_programs_count,
        total_programs_reconciled=len(programs),
        total_documents_inventoried=len(documents),
        total_mappings_generated=len(mappings),
        hash_verified_count=hash_verified,
        hash_mismatch_count=hash_mismatch,
        missing_file_count=missing_files,
        corrupt_file_count=corrupt_files,
        unmapped_document_count=unmapped_docs,
        ambiguous_mapping_count=ambiguous_maps,
        total_issues=len(issues),
        p0_issues_count=severity_counts.get("P0", 0),
        p1_issues_count=severity_counts.get("P1", 0),
        p2_issues_count=severity_counts.get("P2", 0),
        p3_issues_count=severity_counts.get("P3", 0),
        is_clean_audit=not ledger.has_blocking_issues(strict=True),
    )

    if dry_run:
        return summary

    # 1. source_inventory.jsonl
    inv_path = output_root / "inventory" / "source_inventory.jsonl"
    export_jsonl(inv_path, [d.model_dump() for d in documents])

    # 2. program_document_map.jsonl
    map_path = output_root / "inventory" / "program_document_map.jsonl"
    export_jsonl(map_path, [m.model_dump() for m in mappings])

    # 3. source_audit_issues.jsonl
    issue_path = output_root / "reports" / "source_audit_issues.jsonl"
    export_jsonl(issue_path, [i.model_dump() for i in issues])

    # 4. source_audit_summary.json
    summary_json_path = output_root / "reports" / "source_audit_summary.json"
    summary_json_path.parent.mkdir(parents=True, exist_ok=True)
    with open(summary_json_path, "w", encoding="utf-8") as f:
        json.dump(summary.model_dump(), f, ensure_ascii=False, indent=2)

    # 5. source_audit_summary.md
    summary_md_path = output_root / "reports" / "source_audit_summary.md"
    md_content = generate_markdown_summary(summary, documents, programs, mappings, issues)
    with open(summary_md_path, "w", encoding="utf-8") as f:
        f.write(md_content)

    return summary


def generate_markdown_summary(
    summary: AuditSummary,
    documents: list[SourceDocument],
    programs: list[ProgramRecord],
    mappings: list[ProgramDocumentMapping],
    issues: list,
) -> str:
    """Format human-readable audit summary in Markdown."""
    lines = [
        "# Báo Cáo Kiểm Toán Nguồn Dữ Liệu & Danh Mục Tài Liệu (Task 2.1)",
        "",
        f"- **Thời gian kiểm toán (UTC):** `{summary.audit_timestamp}`",
        f"- **Thư mục đầu vào:** `{summary.input_root}`",
        f"- **Thư mục kết quả:** `{summary.output_root}`",
        f"- **Trạng thái kiểm toán:** `{'ĐẠT (CLEAN)' if summary.is_clean_audit else 'CÓ VẤN ĐỀ CẦN XỬ LÝ (ISSUES FOUND)'}`",
        "",
        "## 1. Đối Soát Số Lượng (Reported vs Observed vs Verified)",
        "",
        "| Chỉ Số | Báo Cáo Ban Đầu | Thực Tế Quan Sát | Xác Thực Tính Toàn Vẹn |",
        "|---|:---:|:---:|:---:|",
        f"| URL Thu Thập (Manifest) | {summary.total_manifest_urls} | {summary.total_manifest_urls} | - |",
        f"| Tệp Trên Ổ Đĩa (Disk) | {summary.total_manifest_urls} | {summary.total_files_on_disk} | {summary.total_files_on_disk} |",
        f"| Ngành Đào Tạo (Programs) | {summary.total_programs_reported} | {summary.total_programs_reconciled} | {summary.total_programs_reconciled} |",
        f"| Tài Liệu Nguồn (Documents) | - | {summary.total_documents_inventoried} | {summary.hash_verified_count} khớp hash |",
        f"| Khế Ước Ánh Xạ (Mappings) | {summary.total_programs_reported} | {summary.total_mappings_generated} | {summary.total_mappings_generated} ứng viên |",
        "",
        "## 2. Kết Quả Kiểm Tra Tính Toàn Vẹn Băm (SHA-256)",
        "",
        f"- **Số tệp khớp hash manifest hoàn toàn:** `{summary.hash_verified_count}`",
        f"- **Số tệp lệch hash (Hash Mismatch):** `{summary.hash_mismatch_count}`",
        f"- **Số tệp thiếu (Missing Files):** `{summary.missing_file_count}`",
        f"- **Số tệp hỏng / sai định dạng (Corrupt / Invalid):** `{summary.corrupt_file_count}`",
        "",
        "## 3. Sổ Đăng Ký Vấn Đề Chất Lượng Dữ Liệu (Issues Ledger)",
        "",
        f"- **Tổng số vấn đề ghi nhận:** `{summary.total_issues}`",
        f"  - **P0 (Critical - Nguy cấp):** `{summary.p0_issues_count}`",
        f"  - **P1 (Important - Quan trọng):** `{summary.p1_issues_count}`",
        f"  - **P2 (Non-blocking - Khuyến nghị):** `{summary.p2_issues_count}`",
        f"  - **P3 (Cosmetic - Tài liệu/Định dạng):** `{summary.p3_issues_count}`",
        "",
        "### Danh sách vấn đề chi tiết:",
        "",
        "| Mã Issue | Mức Độ | Loại Vấn Đề | Nguồn Bị Ảnh Hưởng | Mô Tả | Khuyến Nghị |",
        "|---|:---:|---|---|---|---|",
    ]

    for iss in issues:
        desc = iss.description.replace("|", "\\|")
        rec = iss.recommended_action.replace("|", "\\|")
        lines.append(
            f"| `{iss.issue_id}` | **{iss.severity.value}** | `{iss.issue_type.value}` | `{iss.affected_source}` | {desc} | {rec} |"
        )

    lines.extend([
        "",
        "---",
        "*Báo cáo được tạo tự động bởi `app.ai.rag.audit` tuân thủ nguyên tắc không bịa đặt và phân định rõ ranh giới xác thực.*",
        "",
    ])

    return "\n".join(lines)
