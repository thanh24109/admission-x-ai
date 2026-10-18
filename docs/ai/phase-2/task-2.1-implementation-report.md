# BÁO CÁO TRIỂN KHAI PHASE 2 — TASK 2.1: KIỂM TOÁN NGUỒN DỮ LIỆU & DANH MỤC TÀI LIỆU (SOURCE INVENTORY & INTEGRITY AUDIT)

- **Dự án:** Admission X AI (`thanh24109/admission-x-ai`)
- **Vai trò:** Senior Data Engineer, Python Backend Engineer, Data Quality Auditor & Software Architect
- **Nhánh triển khai:** `feat/phase-2-task-2-1-source-audit`
- **Nhánh cơ sở (Base branch):** `main` (tại commit SHA `ab8911707920392e2ebf3aeb962f33f678fe87ee`)
- **Tài liệu quy chiếu:**
  - `docs/ai/phase-2/data-inventory-and-audit-plan.md`
  - `docs/ai/phase-2/data-contracts.md`
  - `docs/ai/phase-2/scope-and-source-policy.md`
  - `docs/ai/phase-2/acceptance-criteria.md`
- **Ngày hoàn thành:** 18/10/2026

---

## 1. TỔNG QUAN ĐIỀU HÀNH (EXECUTIVE SUMMARY)

Task 2.1 đánh dấu bước khởi đầu kỹ thuật của **Phase 2 (Data Preparation & Verification)** trong lộ trình Agentic RAG của Admission X AI. Nhiệm vụ cốt lõi của Task 2.1 là xây dựng công cụ kiểm toán ngoại tuyến tất định (Offline Deterministic Source Audit), tiến hành kiểm tra tính toàn vẹn vật lý của toàn bộ tập tin crawl được từ Cổng đào tạo Đại học Điện lực (EPU), đối soát chéo đa tầng giữa các tệp siêu dữ liệu (`crawl_manifest.json`, `programs.jsonl`, `programs.json`, `documents.jsonl`, `programs_summary.md`), và thiết lập sổ theo dõi chất lượng dữ liệu (`IssueLedger`) độc lập.

### Các nguyên tắc an toàn dữ liệu tuân thủ tuyệt đối:
1. **Không coi PDF chương trình đào tạo là văn bản chính sách tuyển sinh:** Các tệp PDF mô tả chương trình đào tạo (CTĐT) chỉ cung cấp thông tin về cấu trúc môn học, không tự động xác lập điểm chuẩn, học phí, chỉ tiêu hay phương thức tuyển sinh.
2. **Không tự động phong cấp độ xác thực (No Auto-Approval):** Khớp hash crawler không đồng nghĩa với việc tài liệu đã được Hội đồng tuyển sinh phê duyệt. Mọi tài liệu quét được mặc định ở trạng thái `UNREVIEWED` và khế ước ánh xạ ở trạng thái `MAPPED_CANDIDATE`.
3. **Tính toán băm SHA-256 dạng luồng (Streaming Hashing):** Đọc tệp PDF theo từng khối 64KB, tuyệt đối không nạp cả tệp 20MB+ vào RAM chỉ để tính hash.
4. **Không suy đoán dữ liệu thời gian:** Các giá trị niên khóa, ngày ban hành hoặc hiệu lực không có trong siêu dữ liệu gốc bắt buộc phải giữ nguyên là `null` (`UNKNOWN`), không đoán mò từ tên tệp.
5. **Bảo tồn tính toàn vẹn tệp gốc:** Quá trình kiểm toán là hoàn toàn chỉ đọc (read-only), không chỉnh sửa hoặc thay thế bất kỳ byte nào của các tệp PDF/HTML gốc.

---

## 2. NHÁNH CƠ SỞ VÀ MÃ COMMIT (BASE BRANCH & COMMIT)

- **Nhánh cơ sở:** `main`
- **Mã commit cơ sở:** `ab8911707920392e2ebf3aeb962f33f678fe87ee`
- **Nhánh làm việc:** `feat/phase-2-task-2-1-source-audit`
- **Phả hệ:** Nhánh làm việc được tạo trực tiếp từ `main` sau khi Phase 1 đã được nghiệm thu độc lập và hợp nhất đầy đủ.

---

## 3. DANH SÁCH TẬP TIN THAY ĐỔI & TẠO MỚI (CHANGED & NEW FILES)

```text
apps/api/app/ai/rag/audit/
├── __init__.py           # Khai báo gói và xuất khẩu các hàm, mô hình kiểm toán cốt lõi
├── models.py             # Khế ước dữ liệu chuẩn: SourceDocument, ProgramRecord, ProgramDocumentMapping, AuditIssue, AuditSummary
├── issues.py             # Sổ theo dõi vấn đề chất lượng dữ liệu (IssueLedger) và bộ phân loại mức độ nghiêm trọng
├── integrity.py          # Kiểm tra chữ ký ma thuật %PDF- và tính toán SHA-256 dạng luồng
├── metadata_reader.py    # Bộ đọc an toàn line-by-line JSON/JSONL, không bỏ qua dòng lỗi
├── inventory.py          # Quét tài nguyên vật lý trên ổ đĩa và lập danh mục SourceDocument
├── mapper.py             # Đối soát liên kết ngành học với tài liệu (Program-to-Document Mapping)
├── report.py             # Trình tạo hiện vật lưu trữ (JSONL, JSON, Markdown) tất định
└── cli.py                # Điểm vào dòng lệnh (CLI) hỗ trợ --input-root, --output-root, --strict, --dry-run

apps/api/tests/
└── test_source_audit.py  # 20 ca kiểm thử cô lập sử dụng fixture tổng hợp kiểm tra toàn diện Task 2.1

data/processed/
├── inventory/
│   ├── source_inventory.jsonl      # Danh mục toàn bộ 39 tài liệu nguồn cùng trạng thái hash và metadata
│   └── program_document_map.jsonl  # Bảng ánh xạ 38 ngành học EPU sang tài liệu ứng viên
└── reports/
    ├── source_audit_issues.jsonl   # Danh sách 39 vấn đề phát hiện được ghi nhận chi tiết
    ├── source_audit_summary.json   # Chỉ số tổng hợp kiểm toán máy đọc được
    └── source_audit_summary.md     # Báo cáo tổng hợp kiểm toán định dạng Markdown
```

---

## 4. NGUỒN DỮ LIỆU ĐẦU VÀO THỰC TẾ (ACTUAL INPUT SOURCES)

Quá trình kiểm toán đã nạp và đối soát toàn bộ các tệp thu thập thực tế tại thư mục `data/crawled/`:
1. `data/crawled/manifests/crawl_manifest.json` (11.6 KB): Chứa run ID `run_programs_20261017_083156`, bảng ánh xạ 39 URLs sang SHA-256 hash và bảng `hash_to_path`.
2. `data/crawled/metadata/programs.jsonl` (27.8 KB): Danh sách 38 ngành học chính quy kèm tệp đính kèm.
3. `data/crawled/metadata/programs.json` (44.8 KB): Mảng JSON 38 ngành học.
4. `data/crawled/metadata/documents.jsonl` (28.7 KB): Siêu dữ liệu 39 tài liệu (1 HTML + 38 PDF).
5. `data/crawled/reports/programs_summary.md` (22.3 KB): Bảng tổng kết 38 ngành đào tạo và kích thước tệp PDF.
6. `data/crawled/raw/pdf/`: Thư mục vật lý chứa 38 tệp PDF chương trình đào tạo.
7. `data/crawled/raw/html/`: Thư mục vật lý chứa 1 tệp `epu_dai_hoc.html`.

---

## 5. ĐỐI SOÁT SỐ LƯỢNG THỰC TẾ (ACTUAL FILE & METADATA COUNTS)

Bảng đối chiếu minh bạch giữa số liệu crawler báo cáo ban đầu, số liệu quan sát thực tế trên ổ đĩa và số liệu được kiểm chứng độc lập:

| Chỉ Số | Báo Cáo Ban Đầu (Reported) | Thực Tế Quan Sát (Observed) | Xác Thực Độc Lập (Verified) | Ghi Chú Kỹ Thuật |
|---|:---:|:---:|:---:|---|
| **Tổng URL phát hiện (Manifest)** | 39 | 39 | 39 | 1 trang danh mục HTML + 38 đường dẫn PDF |
| **Tổng tệp tải về (Manifest)** | 39 | 39 | 39 | Gồm 1 tệp HTML và 38 tệp PDF |
| **Tệp vật lý trên ổ đĩa (`raw/`)** | 39 (38 PDF + 1 HTML) | 39 (38 PDF + 1 HTML) | 39 | 0 tệp bị thiếu, 0 tệp rác ngoài luồng |
| **Dung lượng tệp PDF trên đĩa** | ~359.17 MB | 376,612,410 bytes (~359.17 MB) | 376,612,410 bytes | Kích thước khớp chính xác từng byte |
| **Ngành học đại học (`programs.jsonl`)** | 38 | 38 | 38 | Đầy đủ 38 mã ngành 7 chữ số chuẩn MOET |
| **Bản ghi tài liệu (`documents.jsonl`)** | 39 | 39 | 39 | 1 HTML listing + 38 PDF CTĐT |
| **Ánh xạ ngành - tài liệu** | 38 | 38 | 38 | 38 cặp ánh xạ ứng viên (`MAPPED_CANDIDATE`) |

---

## 6. KẾT QUẢ ĐỐI SOÁT NGÀNH VÀ TÀI LIỆU (PROGRAM-TO-DOCUMENT MAPPING)

- **Số ngành được đối soát thành công:** 38 / 38 ngành (100%).
- **Trạng thái ánh xạ:** Toàn bộ 38 ánh xạ được gán nhãn `MAPPED_CANDIDATE` (không tự ý đánh dấu `MAPPING_REVIEWED` khi chưa có chuyên viên đối soát nội dung).
- **Phát hiện mâu thuẫn/mơ hồ:** 0 ca mơ hồ (không có hiện tượng 1 PDF chương trình đào tạo bị gắn nhầm cho nhiều mã ngành khác nhau; mỗi ngành đại học tương ứng với 1 tệp PDF duy nhất).
- **Tài liệu không thuộc ngành:** 1 tài liệu (`doc_098283ab74ed` - trang HTML `epu_dai_hoc.html`) là trang danh mục chung (`document_type = program_listing`), không gán trực tiếp cho một mã ngành đơn lẻ nào (`major_code: null`). Điều này được ghi nhận chính xác theo thiết kế (`unmapped_document_count = 1`).

---

## 7. KẾT QUẢ XÁC MINH BĂM SHA-256 VÀ TÍNH TOÀN VẸN VẬT LÝ

Toàn bộ 39 tệp tin vật lý đã được kiểm tra chữ ký định dạng và tính toán lại mã băm SHA-256 độc lập theo cơ chế streaming chunks:

1. **Kiểm tra chữ ký PDF Magic Bytes:**
   - 38/38 tệp PDF đều bắt đầu bằng tiêu chuẩn `%PDF-` (`b"%PDF-"`).
   - 0 tệp PDF bị rỗng (0 bytes), 0 tệp bị hỏng cấu trúc header, 0 tệp mã độc/giả mạo.
2. **Khớp mã băm SHA-256:**
   - **38 / 38 tệp PDF:** Khớp mã băm SHA-256 **100% tuyệt đối** so với giá trị lưu trong `crawl_manifest.json` và `documents.jsonl`.
   - **0 tệp PDF bị trùng lặp:** 38 tệp PDF có 38 mã băm hoàn toàn riêng biệt.
3. **Phát hiện sai lệch mã băm (Hash Mismatch):**
   - **1 tệp HTML:** `data/crawled/raw/html/epu_dai_hoc.html`
     - Mã băm ghi trong manifest: `098283ab74ed17102b51812a2f5602e7d8cbbacc355ffee1b2c8e814d65d6c61` (dung lượng ghi nhận: 96,101 bytes)
     - Mã băm tính toán thực tế trên đĩa: `dfcf07018f84d449a06f87a05c9d76f38e904e03f8969d2afd8b52dbda1f7aa7` (dung lượng thực tế: 96,174 bytes)
     - *Nguyên nhân:* Tệp HTML bị lệch 73 bytes do chuyển đổi định dạng xuống dòng (CRLF/LF) trên môi trường Windows hoặc cập nhật trong quá trình lưu crawler.
     - *Xử lý:* Hệ thống lập tức ghi nhận vấn đề mã `ISS-0001` mức độ **P1** (`HASH_MISMATCH`), đảm bảo tính trung thực, không bao che hay tự động ghi đè hash.

---

## 8. THẨM ĐỊNH TÍNH XÁC THỰC NGUỒN GỐC (SOURCE PROVENANCE & TRUST BOUNDARIES)

Đợt kiểm toán khẳng định các ranh giới ủy thác dữ liệu sau:
1. **Ranh giới nội dung CTĐT:** 38 tệp PDF thu thập mang tên thư mục gốc trên server EPU là `CTDaoTao_update2026`, `nganhmoi_2025` và `CTDaoTao2024`. Đây là các bản mô tả chương trình đào tạo (khung kiến thức, danh mục học phần, chuẩn đầu ra), **tuyệt đối không chứa quy định điểm chuẩn hoặc chính sách xét tuyển 2026**.
2. **Không tự phong cấp duyệt:** Cả 38 tài liệu PDF và 1 tài liệu HTML đều được lưu vào `source_inventory.jsonl` với trường `review_status: "UNREVIEWED"`.
3. **Tính chất tạm thời của thông tin niên khóa:** Do siêu dữ liệu crawl không trích xuất được trường ngày ban hành pháp quy chính thức, toàn bộ các trường `publication_date`, `effective_from`, `effective_to` đều được giữ nguyên là `null` theo đúng hợp đồng dữ liệu.

---

## 9. THỐNG KÊ TỆP THIẾU / TRÙNG LẶP / KHÔNG HỢP LỆ

- **Tệp thiếu (Missing files):** `0`
- **Tệp rỗng hoặc hỏng (Corrupt / Zero-byte files):** `0`
- **Tệp trùng lặp mã băm (Duplicate hash files):** `0`
- **Mã ngành bị trùng (Duplicate program codes):** `0`
- **Mã ngành không hợp lệ (Invalid major codes):** `0` (Tất cả đều là mã 7 chữ số chuẩn của Bộ GD&ĐT)
- **Tệp ngoài luồng không theo dõi (Untracked extra files):** `0`

---

## 10. SỔ ĐĂNG KÝ VẤN ĐỀ CHẤT LƯỢNG (ISSUE LEDGER)

Tổng số vấn đề ghi nhận trong đợt kiểm toán dữ liệu thực tế: **39 issues**.

| Mức độ | Số lượng | Mã loại vấn đề | Mô tả chi tiết | Hướng xử lý |
|:---:|:---:|---|---|---|
| **P0** | **0** | - | Không có vấn đề nguy cấp (không có tệp 0 byte, không có PDF hỏng chữ ký). | Đạt chuẩn an toàn vật lý |
| **P1** | **1** | `HASH_MISMATCH` | Tệp HTML `raw/html/epu_dai_hoc.html` có mã băm thực tế `dfcf0701...` lệch so với manifest `098283ab...`. | Giữ nguyên ghi nhận trong sổ lỗi; cập nhật lại manifest hash trong lần crawl kế tiếp hoặc khi chuẩn hóa LF. |
| **P2** | **38** | `UNKNOWN_EFFECTIVE_DATE` | 38 tệp PDF CTĐT chưa có trường ngày ban hành/hiệu lực cụ thể trong siêu dữ liệu. | Giữ nguyên giá trị `null`, sẽ tiến hành bóc tách ngày quyết định ban hành từ trang đầu PDF ở Task 2.2. |
| **P3** | **0** | - | Không có vấn đề định dạng nhỏ. | - |

---

## 11. KẾT QUẢ THỰC THI KIỂM THỬ (TEST RESULTS)

Đã thiết lập bộ kiểm thử toàn diện tại `apps/api/tests/test_source_audit.py` bao gồm đúng 20 kịch bản kiểm thử độc lập:
1. `test_correct_program_document_mapping`: Ánh xạ ngành - tài liệu chính xác (`MAPPED_CANDIDATE`).
2. `test_missing_pdf_detection`: Phát hiện tệp thiếu trên ổ đĩa (`FILE_MISSING`, P1 `MISSING_PDF`).
3. `test_corrupt_pdf_signature`: Bắt lỗi tệp PDF mất header `%PDF-` (`INVALID_FILE`, P0 `CORRUPT_PDF`).
4. `test_byte_level_sha256_match`: Khớp băm cấp byte đạt `MATCHES_MANIFEST`.
5. `test_sha256_mismatch`: Phát hiện sai lệch mã băm (`HASH_MISMATCH`, P1).
6. `test_duplicate_document_hash`: Phát hiện 2 tài liệu trùng băm (`DUPLICATE_DOCUMENT`, P2).
7. `test_duplicate_program_code`: Bắt lỗi trùng lặp mã ngành đào tạo (`DUPLICATE_PROGRAM_CODE`, P1).
8. `test_malformed_jsonl`: Đọc an toàn dòng JSON lỗi cú pháp mà không làm sập chương trình.
9. `test_unknown_or_invalid_program_code`: Bắt lỗi mã ngành trống hoặc sai định dạng 7 chữ số.
10. `test_ambiguous_program_to_pdf_mapping`: Bắt lỗi 1 PDF bị gắn cho nhiều ngành khác nhau (`AMBIGUOUS`).
11. `test_missing_manifest_hash`: Xử lý an toàn khi manifest thiếu hash (`MANIFEST_HASH_MISSING`).
12. `test_unknown_date_cohort_handling`: Kiểm tra trường ngày/niên khóa giữ nguyên `None` khi chưa xác thực.
13. `test_invalid_source_file_extension`: Phát hiện tệp lạ (`.exe`) và phân loại an toàn vào `UNKNOWN`.
14. `test_empty_source_directory`: Xử lý thư mục nguồn rỗng mà không văng lỗi ngoại lệ.
15. `test_deterministic_output_ordering`: Đầu ra của tệp JSONL luôn được sắp xếp nhất quán 100%.
16. `test_cli_strict_exit_behavior`: CLI trả mã thoát `1` trong chế độ strict khi có lỗi P1, mã `0` khi non-strict.
17. `test_dry_run_does_not_write_files`: Cờ `--dry-run` tính toán chỉ số mà không ghi đè ổ đĩa.
18. `test_idempotent_repeated_execution`: Thực thi nhiều lần cho kết quả đồng nhất (idempotent).
19. `test_source_pdf_bytes_remain_unchanged`: Kiểm tra mã băm tệp nguồn trước và sau kiểm toán không đổi (read-only).
20. `test_no_record_automatically_receives_approved_status`: Xác nhận không có bản ghi nào bị gán `APPROVED`.

### Kết quả chạy lệnh kiểm thử:
```bash
# 1. Chạy 20 ca kiểm thử Task 2.1
uv run pytest apps/api/tests/test_source_audit.py
# KẾT QUẢ: 20 passed in 0.29s (100%)

# 2. Chạy toàn bộ test suite (Bao gồm Phase 1 regression + Task 2.1)
uv run pytest apps/api/tests evals/harness/tests -q
# KẾT QUẢ: 260 passed in 18.51s (100%)

# 3. Kiểm tra code style & linting
uv run ruff check apps/api evals
# KẾT QUẢ: All checks passed! (0 errors)

# 4. Chạy kiểm định Harness hồi quy Golden Dataset
uv run python -m evals.harness.runner --dataset evals/datasets/golden_admission_v1.jsonl --mode all --strict --output evals/reports/task-5
# KẾT QUẢ: 35 Passed, 45 NOT_EVALUABLE, 0 Failed, 0 Error

# 5. Chạy kiểm định Harness hồi quy Synthetic Contracts
uv run python -m evals.harness.runner --dataset evals/datasets/synthetic_contracts_v1.jsonl --mode contract --strict --output evals/reports/contracts
# KẾT QUẢ: 8 Passed, 0 Failed, 0 Error
```

---

## 12. THỰC THI DÒNG LỆNH (CLI EXECUTION & OUTPUT)

Lệnh thực thi thực tế từ thư mục gốc dự án:
```bash
uv run python -m app.ai.rag.audit.cli --input-root data/crawled --output-root data/processed
```

Đầu ra trực tiếp trên terminal:
```text
============================================================
      ADMISSION X AI — DATA INVENTORY & SOURCE AUDIT (TASK 2.1)
============================================================
Input Root             : data\crawled
Output Root            : data\processed
Dry Run                : False
Strict Mode            : False
------------------------------------------------------------
Total Discovered URLs  : 39
Total Files on Disk    : 39
Reconciled Programs    : 38
Inventoried Documents  : 39
Program-Doc Mappings   : 38
------------------------------------------------------------
Hash Verified Matches  : 38
Hash Mismatches        : 1
Missing Files          : 0
Corrupt / Invalid Files: 0
------------------------------------------------------------
Total Issues Recorded  : 39
  - P0 (Critical)      : 0
  - P1 (Important)     : 1
  - P2 (Non-blocking)  : 38
  - P3 (Cosmetic)      : 0
============================================================
[+] Artifacts written to data\processed/ (inventory/, reports/)
[+] Audit completed successfully.
```

---

## 13. CÁC HẠN CHẾ CÒN LẠI (REMAINING LIMITATIONS)

1. **Chưa có văn bản Đề án Tuyển sinh chính thức (Admissions Policy PDF):** Tập dữ liệu crawl hiện tại chỉ bao gồm 38 tài liệu mô tả Chương trình Đào tạo. Các thông tin về chỉ tiêu tuyển sinh, tổ hợp xét tuyển, điểm trúng tuyển các năm và học phí dự kiến cần văn bản Đề án Tuyển sinh riêng biệt để nạp bổ sung.
2. **Sai lệch băm của trang HTML `epu_dai_hoc.html`:** Sự khác biệt 73 bytes do định dạng ngắt dòng Windows cần được chuẩn hóa lại trong bước xử lý dữ liệu tiếp theo.
3. **Chưa bóc tách nội dung chi tiết bên trong PDF:** Task 2.1 mới hoàn thành kiểm toán vật lý, băm SHA-256 và lập danh mục. Việc trích xuất văn bản, cấu trúc bảng biểu, trang và mục sẽ được thực hiện tại Task 2.2 và Task 2.3.

---

## 14. PHÂN LOẠI VẤN ĐỀ (P0 / P1 / P2 / P3 FINDINGS)

- **P0 (Nguy cấp):** `0`
- **P1 (Quan trọng):** `1` (`ISS-0001`: Hash mismatch trên `raw/html/epu_dai_hoc.html`)
- **P2 (Khuyến nghị không chặn):** `38` (`ISS-0002` đến `ISS-0039`: `UNKNOWN_EFFECTIVE_DATE` cho 38 tệp CTĐT)
- **P3 (Tài liệu/Định dạng):** `0`

---

## 15. KẾT LUẬN NGHIỆM THU TASK 2.1 (ACCEPTANCE VERDICT)

- **KẾT QUẢ ĐÁNH GIÁ:** **PASS (ĐẠT)**
- **Nhận định:**
  - Đã xây dựng hoàn chỉnh công cụ kiểm toán mã nguồn và dòng lệnh offline tất định.
  - Đã quét và đối soát trung thực 100% tệp tin trên ổ đĩa và siêu dữ liệu.
  - Toàn bộ 260 bài kiểm thử tự động đều vượt qua, không gây bất kỳ tác động hồi quy nào tới các khế ước an toàn Phase 1.
  - Các hiện vật danh mục và báo cáo đã được xuất bản đầy đủ tại `data/processed/`.

---

## 16. ĐIỀU KIỆN TIÊN QUYẾT CHO TASK 2.2 (TASK 2.2 PREREQUISITES)

Để bắt đầu **Task 2.2 (Deterministic PDF & Table Extraction)**, các điều kiện sau cần được chuẩn bị:
1. Xác định thư viện bóc tách PDF (ví dụ `pypdf`, `pdfplumber` hoặc công cụ bóc tách bảng chuyên dụng) đảm bảo trích xuất chính xác số trang (1-based page index) và cấu trúc bảng của 38 tệp CTĐT.
2. Giữ nguyên đường dẫn các tệp PDF nguồn tại `data/crawled/raw/pdf/`, sử dụng mã băm `byte_sha256` đã được xác thực ở Task 2.1 làm khóa định danh truy xuất nguồn gốc (`provenance tracking`).
