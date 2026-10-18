# BÁO CÁO TRIỂN KHAI PHASE 2 — TASK 2.2.1: ĐƯỜNG ỐNG OCR LAI NHẸ, PHỤC HỒI BẢNG BIỂU, XUẤT MARKDOWN VÀ ĐỐI SOÁT MẪU KIỂM ĐỊNH

- **Dự án:** Admission X AI (`thanh24109/admission-x-ai`)
- **Vai trò:** Senior Python Backend Engineer, Document AI Engineer, OCR Engineer, Data Engineer, Software Architect, Security Reviewer & QA Engineer
- **Nhánh triển khai:** `feat/phase-2-task-2-2-1-ocr-markdown`
- **Nhánh cơ sở (Base branch):** `main` (tại commit SHA `99fa3cb3f10ef9f4f4f7278ca019d9b6da824db6`)
- **Tài liệu quy chiếu:**
  - `docs/ai/phase-2/README.md`
  - `docs/ai/phase-2/implementation-plan.md`
  - `docs/ai/phase-2/data-contracts.md`
  - `docs/ai/phase-2/acceptance-criteria.md`
  - `docs/ai/phase-2/scope-and-source-policy.md`
  - `docs/ai/phase-2/task-2.2-implementation-report.md`
- **Ngày hoàn thành:** 18/10/2026

---

## 1. TỔNG QUAN ĐIỀU HÀNH (EXECUTIVE SUMMARY)

Task 2.2.1 triển khai một hệ thống xử lý tài liệu ngoại tuyến (offline), ưu tiên CPU (CPU-first), tiết kiệm tài nguyên cho kho ngữ liệu Chương trình Đào tạo (CTĐT) Đại học Điện lực (EPU). Hệ thống tích hợp khả năng nhận diện ký tự quang học (OCR) có chọn lọc theo cấp trang, phục hồi hình học bảng biểu bảo toàn tính trung thực, xuất bản định dạng chuẩn Markdown (GFM) kèm khế ước dữ liệu JSON cấu trúc và tạo lập gói hiện vật kiểm định trực quan đối soát song song cho chuyên gia con người.

### Các kết quả then chốt đạt được:
1. **Phân loại trang có chọn lọc (Selective Page Classification):** Tự động phân luồng trang thành `NATIVE_TEXT`, `IMAGE_ONLY`, `MIXED`, `EMPTY`, `FAILED`. Các trang có lớp văn bản số chất lượng cao được bỏ qua OCR để tiết kiệm 100% chi phí tính toán và bảo toàn nguyên vẹn văn bản số gốc.
2. **Suy luận ngoại tuyến trên CPU (Offline CPU-First):** Triển khai động cơ `RapidOCR` kết hợp `ONNX Runtime` (`CPUExecutionProvider`) với giới hạn luồng chặt chẽ (`intra_op=2, inter_op=1`), tái sử dụng phiên suy luận trên toàn bộ tài liệu để tối ưu hóa bộ nhớ.
3. **Kiểm định nghiêm ngặt tập từ vựng mô hình PP-OCRv6 Small (Model Verification):** Qua đối soát toán học độc lập, phát hiện mô hình `PP-OCRv6_rec_small.onnx` chứa 18,710 ký tự nội tại nhưng **thiếu 88 ký tự tiếng Việt tiền tổ hợp (NFC)** (đặc biệt là các nguyên âm có dấu hỏi, nặng, ngã và tổ hợp ơ/ư kèm thanh điệu). Hiện tượng rớt dấu được ghi nhận minh bạch và định lượng chi tiết trong báo cáo.
4. **Phục hồi hình học bảng biểu (Conservative Table Recovery):** Ứng dụng xử lý hình thái học OpenCV để phát hiện đường kẻ ngang/dọc, tính toán ma trận ô và ánh xạ vùng chữ OCR vào ô tương ứng. Nếu cấu trúc bảng phức tạp hoặc không tạo thành lưới hoàn chỉnh, hệ thống gắn cờ cảnh báo `NEEDS_TABLE_REVIEW` và bảo toàn trung thực thay vì tự ý bịa đặt mã học phần hay số tín chỉ.
5. **Xuất bản Markdown thống nhất (Canonical Markdown & Provenance):** Chuyển đổi tài liệu sang `content.md` kèm YAML frontmatter chuẩn, chú thích ranh giới trang `<!-- source_page: N -->`, định danh khối ổn định (`block_id`) và ánh xạ tọa độ hộp bao chi tiết trong `provenance.json`.
6. **Bộ nhớ đệm tất định theo trang (Deterministic Page Cache):** Khóa băm tính toán dựa trên `source_sha256`, số trang, DPI, chữ ký tiền xử lý và mã băm mô hình OCR. Thử nghiệm thực tế ghi nhận **100% cache hit** khi chạy lại, hoàn thành 5 trang trong dưới 1.5 giây.
7. **Thực nghiệm PoC giới hạn trên 5 trang CTĐT Kiểm toán:** Đã hoàn thành xử lý kiểm định trên đúng 5 trang chuẩn: **2, 3, 7, 10, 11** của tệp `17_7340302_Kiem_toan.pdf`. Tạo lập đầy đủ 6 hiện vật kiểm định cho mỗi trang tại `data/processed/ocr/samples/7340302_kiem_toan/`.
8. **Phán quyết sẵn sàng (Readiness Verdict):** Xác định trạng thái **`NOT_READY`** cho việc chạy tự động trên toàn bộ 38 tệp PDF (Full-Corpus Execution) bằng mô hình gốc, khuyến nghị Project Owner thẩm định trực quan các tệp mẫu và chỉ định giải pháp từ điển mở rộng / fine-tuned cho tiếng Việt trước khi nhân rộng.

---

## 2. NHÁNH CƠ SỞ VÀ MÃ COMMIT (BASE BRANCH & COMMIT)

- **Nhánh cơ sở:** `main`
- **Mã commit cơ sở:** `99fa3cb3f10ef9f4f4f7278ca019d9b6da824db6` (Merge Pull Request #13 tích hợp Task 2.2)
- **Commit Task 2.2 tiền đề:** `f5b9d45660a9674011d49163acf9d5b0ae5ab0e0`
- **Nhánh làm việc:** `feat/phase-2-task-2-2-1-ocr-markdown`

---

## 3. DANH SÁCH TẬP TIN TRIỂN KHAI VÀ THAY ĐỔI (CHANGED FILES)

```text
apps/api/app/ai/rag/ocr/
├── __init__.py           # Xuất khẩu giao diện công khai và mô hình dữ liệu chính
├── models.py             # Khế ước Pydantic: OCRRegion, TableCell, TableBlock, ContentBlock, CanonicalDocument, OCRQualityReport, OCRConfig
├── engine.py             # Giao thức OCRProvider, RapidOCRProvider (PP-OCRv6 CPU) và MockOCRProvider cho CI
├── classifier.py         # Phân tích trang PDF và định tuyến chọn lọc (NATIVE_TEXT, IMAGE_ONLY, MIXED, EMPTY, FAILED)
├── rendering.py          # Render trang PDF bằng PyMuPDF, chuyển đổi tọa độ pixel <-> điểm PDF và kiểm soát giới hạn kích thước
├── preprocess.py         # Tiền xử lý OpenCV: chuyển xám, phát hiện góc nghiêng (deskew) và trích xuất đường lưới hình thái học
├── tables.py             # Phát hiện bảng biểu, phân đoạn ô, ánh xạ văn bản OCR vào ô, xuất bảng Markdown và gắn cờ NEEDS_TABLE_REVIEW
├── layout.py             # Sắp xếp thứ tự đọc trực quan (reading order), phân loại tiêu đề/đoạn văn bảo thủ và cô lập vùng bảng
├── cache.py              # Bộ nhớ đệm cấp trang lưu trữ trên đĩa, ghi nguyên tử và hỗ trợ resume
├── sample_review.py      # Sinh ảnh overlay hộp bao, xuất bộ 6 hiện vật kiểm định trang và báo cáo đối soát tổng hợp
├── exporter.py           # Xuất bản Markdown chuẩn kèm frontmatter, metadata.json, provenance.json, tables.json, quality_report.json
├── pipeline.py           # Điều phối toàn bộ quy trình từ kiểm tra toàn vẹn băm, render, OCR, phục hồi bảng đến xuất bản
└── cli.py                # Điểm vào dòng lệnh độc lập hỗ trợ --document-id, --pages, --dpi, --dry-run, --resume, --force, --sample-review

apps/api/tests/
└── test_ocr_pipeline.py  # 20 ca kiểm thử độc lập bao phủ toàn diện mô hình, bộ phân loại, bảng biểu, cache, xuất bản và an toàn

data/processed/ocr/samples/7340302_kiem_toan/
├── page_002/             # [original.png, ocr_overlay.png, content.md, ocr_result.json, quality_report.json, tables.json]
├── page_003/             # [original.png, ocr_overlay.png, content.md, ocr_result.json, quality_report.json, tables.json]
├── page_007/             # [original.png, ocr_overlay.png, content.md, ocr_result.json, quality_report.json, tables.json]
├── page_010/             # [original.png, ocr_overlay.png, content.md, ocr_result.json, quality_report.json, tables.json]
├── page_011/             # [original.png, ocr_overlay.png, content.md, ocr_result.json, quality_report.json, tables.json]
└── sample_comparison_report.md  # Báo cáo đối soát trực quan chi tiết cho 5 trang mẫu

data/processed/markdown/doc_f6203660a494/
├── content.md            # Toàn văn Markdown định dạng GFM kèm frontmatter và đánh dấu trang
├── metadata.json         # Siêu dữ liệu tài liệu trích xuất
├── provenance.json       # Nguồn gốc tọa độ bounding box của từng khối văn bản
├── tables.json           # Danh mục bảng biểu phục hồi
└── quality_report.json   # Chỉ số định lượng chất lượng trích xuất

Cấu hình dự án:
├── .gitignore            # Bổ sung quy tắc bỏ qua *.onnx, *.pdparams và cache/
├── apps/api/pyproject.toml # Bổ sung rapidocr, onnxruntime, opencv-python-headless, psutil
└── uv.lock               # Cập nhật khóa phụ thuộc
```

---

## 4. KIẾN TRÚC ĐƯỜNG ỐNG OCR & MARKDOWN EXPORT (PIPELINE ARCHITECTURE)

```text
                                PDF NGUỒN (EPU)
                                       |
                                       v
                     Xác minh toàn vẹn & Giới hạn đường dẫn
                         (Path Containment & SHA-256)
                                       |
                                       v
                              Bộ Phân Loại Trang
                            (analyze_pdf_page)
                                       |
                   +-------------------+-------------------+
                   |                                       |
                   v                                       v
         VĂN BẢN KỸ THUẬT SỐ                          BẢN QUÉT / ẢNH
            (NATIVE_TEXT)                              (IMAGE_ONLY)
                   |                                       |
                   v                                       v
          Bỏ qua xử lý OCR                         Kiểm tra Cache trang
        (Bảo toàn văn bản số)                     (compute_page_cache_key)
                   |                                       |
                   |                        +--------------+--------------+
                   |                        |                             |
                   |                        v (Cache Hit)                 v (Cache Miss)
                   |                   Tải kết quả đệm             Render PyMuPDF (200 DPI)
                   |                        |                             |
                   |                        |                             v
                   |                        |                   Tiền xử lý OpenCV (Deskew)
                   |                        |                             |
                   |                        |                             v
                   |                        |                   RapidOCR / ONNX Runtime
                   |                        |                   (PP-OCRv6 Small CPU)
                   |                        |                             |
                   |                        |                             v
                   |                        |                   Phát hiện & Phục hồi Bảng
                   |                        |                   (OpenCV Morphology Grid)
                   |                        |                             |
                   |                        |                             v
                   |                        +<--------------------+ Lưu vào Cache
                   |                        |
                   +----------------------->+
                                            |
                                            v
                                 Tái Cấu Trúc Bố Cục
                                (Reading Order Layout)
                                            |
                                            v
                                 Mô Hình Tài Liệu Chuẩn
                                  (CanonicalDocument)
                                            |
                         +------------------+------------------+
                         |                                     |
                         v                                     v
                  Xuất bản Markdown                      Tạo Gói Mẫu QA
             data/processed/markdown/             data/processed/ocr/samples/
              ├── content.md                       ├── original.png
              ├── metadata.json                    ├── ocr_overlay.png
              ├── provenance.json                  ├── content.md
              ├── tables.json                      ├── ocr_result.json
              └── quality_report.json              ├── tables.json
                                                   ├── quality_report.json
                                                   └── sample_comparison_report.md
```

---

## 5. THÔNG TIN MÔ HÌNH VÀ KẾT QUẢ KIỂM ĐỊNH KÝ TỰ TIẾNG VIỆT (MODEL VERIFICATION)

Tuân thủ nghiêm ngặt yêu cầu mục 4 của chỉ dẫn kỹ thuật: **Không mặc định rằng mọi mô hình PP-OCRv6 Small đều hỗ trợ đầy đủ tiếng Việt**, nhóm kỹ sư đã tiến hành kiểm định mã nhị phân và đối soát toán học đối với checkpoint được chọn:

### A. Định danh kỹ thuật của mô hình
- **Động cơ điều phối:** `rapidocr` phiên bản `3.10.0`
- **Mô hình phát hiện (Detection):** `PP-OCRv6_det_small.onnx`
  - **Nguồn gốc:** RapidAI / PaddleOCR ModelScope mirror (`resolve/v3.10.0/onnx/PP-OCRv6/det/PP-OCRv6_det_small.onnx`)
  - **Mã băm SHA-256:** `090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f`
  - **Kích thước tệp:** ~4.7 MB
- **Mô hình nhận diện (Recognition):** `PP-OCRv6_rec_small.onnx`
  - **Nguồn gốc:** RapidAI / PaddleOCR ModelScope mirror (`resolve/v3.10.0/onnx/PP-OCRv6/rec/PP-OCRv6_rec_small.onnx`)
  - **Mã băm SHA-256:** `6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884`
  - **Kích thước tệp:** ~20.2 MB (21,234,383 bytes)
- **Mô hình xoay hướng (Angle Classification):** `ch_ppocr_mobile_v2.0_cls_mobile.onnx` (~1.4 MB)
- **Giấy phép phần mềm:** Apache-2.0
- **Cơ chế tải:** Tải về một lần duy nhất vào môi trường ảo, sau đó hoạt động 100% ngoại tuyến (offline), không phát sinh bất kỳ yêu cầu mạng nào trong quá trình suy luận.

### B. Kết quả đối soát toán học trên tập từ vựng nhúng nội tại (Dictionary Audit)
Trích xuất trường siêu dữ liệu `character` được nhúng trực tiếp trong tệp đồ thị ONNX `PP-OCRv6_rec_small.onnx`:
- **Tổng số ký tự trong từ điển:** Đúng **18,710 ký tự** (bao gồm ký tự đặc biệt, chữ Hán, Katakana/Hiragana, chữ số, chữ cái Latin cơ bản và một số ký tự châu Âu có dấu).
- **Đối soát với bảng chữ cái tiếng Việt đầy đủ (Full Vietnamese NFC Alphabet — 146 ký tự có dấu):**
  - **Số ký tự có mặt:** 58 / 146 (39.7%)
  - **Số ký tự tiếng Việt tiền tổ hợp bị THIẾU:** **88 / 146 (60.3%)**
  - **Danh sách 88 ký tự bị thiếu trong từ điển ONNX:**
    ```text
    ['ả', 'ạ', 'ằ', 'ắ', 'ẳ', 'ẵ', 'ặ', 'ầ', 'ấ', 'ẩ', 'ẫ', 'ậ', 
     'ẻ', 'ẽ', 'ẹ', 'ề', 'ế', 'ể', 'ễ', 'ệ', 'ỉ', 'ị', 'ỏ', 'ọ', 
     'ố', 'ổ', 'ỗ', 'ộ', 'ờ', 'ớ', 'ở', 'ỡ', 'ợ', 'ủ', 'ụ', 'ừ', 
     'ứ', 'ử', 'ữ', 'ự', 'ỳ', 'ỷ', 'ỹ', 'ỵ', 'Ả', 'Ằ', 'Ắ', 'Ẳ', 
     'Ẵ', 'Ặ', 'Ầ', 'Ấ', 'Ẩ', 'Ẫ', 'Ậ', 'Ẻ', 'Ẽ', 'Ẹ', 'Ề', 'Ế', 
     'Ể', 'Ễ', 'Ệ', 'Ỉ', 'Ị', 'Ỏ', 'Ọ', 'Ồ', 'Ố', 'Ổ', 'Ỗ', 'Ộ', 
     'Ờ', 'Ớ', 'Ở', 'Ỡ', 'Ợ', 'Ủ', 'Ụ', 'Ừ', 'Ứ', 'Ử', 'Ữ', 'Ự', 
     'Ỳ', 'Ỷ', 'Ỹ', 'Ỵ']
    ```

### C. Tác động thực tế trên văn bản quét EPU
Mô hình nhận diện chính xác các ký tự không dấu hoặc dấu sắc/huyền đơn giản, nhưng **bị rớt dấu hoặc mất ký tự** đối với các âm tiết mang thanh điệu hỏi, ngã, nặng hoặc có ơ/ư:
- `Trường Đại học Điện lực` $\rightarrow$ `Trưòng Đi hc Đin lc` (mất dấu ở `học`, `Điện`, `lực`)
- `Kiểm toán` $\rightarrow$ `Kim toán` (mất `ể`)
- `Quyết định` $\rightarrow$ `Quyt đnh` (mất `ế`, `ị`)
- `Thời gian đào tạo` $\rightarrow$ `Thòi gian đào to` (mất `ạ`)
- `Cử nhân` $\rightarrow$ `C nhân` (mất `ử`)

> [!IMPORTANT]
> Đây là bằng chứng thực nghiệm rõ ràng khẳng định: **Mô hình PP-OCRv6 Small gốc chưa đạt độ hoàn thiện để nhận diện độc lập tiếng Việt có dấu**. Việc dừng lại ở bước PoC và báo cáo trung thực rủi ro này là quyết định đúng đắn bảo vệ tính toàn vẹn của kho dữ liệu tuyển sinh.

---

## 6. HƯỚNG DẪN CÀI ĐẶT VÀ VẬN HÀNH NGOẠI TUYẾN (INSTALLATION & SETUP)

### A. Cài đặt môi trường thông qua `uv`
Toàn bộ các gói phụ thuộc được quản lý tự động qua `uv`:
```bash
uv sync --package admission-x-api
```

### B. Vận hành CLI ngoại tuyến
Sau khi các tệp trọng số ONNX đã được nạp vào bộ nhớ đệm môi trường ảo (`.venv/Lib/site-packages/rapidocr/models/`), hệ thống hoàn toàn không yêu cầu kết nối Internet:
```bash
# Chạy thẩm tra thử nghiệm (Dry-run không can thiệp tệp)
uv run python -m app.ai.rag.ocr.cli --dry-run

# Chạy kiểm định 5 trang chuẩn PoC kèm sinh hiện vật đối soát trực quan
uv run python -m app.ai.rag.ocr.cli \
  --document-id doc_f6203660a494 \
  --pages 2,3,7,10,11 \
  --dpi 200 \
  --sample-review

# Chạy với chế độ ép buộc tái tạo bộ nhớ đệm (Force Recompute)
uv run python -m app.ai.rag.ocr.cli \
  --document-id doc_f6203660a494 \
  --pages 2,3,7,10,11 \
  --dpi 200 \
  --force \
  --sample-review
```

---

## 7. CẤU HÌNH PHẦN CỨNG MÁY TRẠM & KẾT QUẢ ĐO KIỂM TÀI NGUYÊN (HARDWARE & BENCHMARKS)

### A. Thông số máy trạm thử nghiệm
- **CPU:** Intel Core i7-10510U (4 Cores, 8 Threads)
- **RAM:** 16 GB DDR4
- **Hệ điều hành:** Windows host
- **Môi trường thực thi:** Python 3.11.9 (`uv`)
- **Tùy chọn ONNX Runtime:** `CPUExecutionProvider`, `intra_op_threads=2`, `inter_op_threads=1`, `use_cuda=False`

### B. Bảng số liệu đo kiểm thực tế trên 5 trang PoC (Độ phân giải 200 DPI)

| Trang (1-based) | Trọng Tâm Khảo Sát | Vùng Ký Tự | Số Chữ Nhận Diện | Bảng Phục Hồi | Thời Gian (ms) | Bộ Nhớ RAM Đỉnh (RSS) |
|---|---|:---:|:---:|:---:|:---:|:---:|
| **Trang 02** | Thông tin chung CTĐT (Mục tiêu, đối tượng, thời gian) | 51 | 1,699 | 1 | 5,612.9 ms | 202.5 MB |
| **Trang 03** | Đoạn văn bản & Chuẩn đầu ra (PLO1 - PLO6) | 88 | 2,148 | 2 | 6,475.0 ms | 238.3 MB |
| **Trang 07** | Ma trận chuẩn đầu ra và học phần (Chữ nhỏ, bảng phức tạp) | 198 | 1,181 | 1 | 6,634.8 ms | 264.4 MB |
| **Trang 10** | Cơ cấu CTĐT (Hàng, cột khối lượng kiến thức) | 328 | 1,579 | 1 | 7,989.4 ms | 290.1 MB |
| **Trang 11** | Danh mục học phần & Tín chỉ (Mã HP, số TC, căn lề ô) | 307 | 1,519 | 1 | 7,813.1 ms | 316.4 MB |
| **TỔNG CỘNG** | **5 trang PoC chuẩn** | **972** | **8,126** | **6 bảng** | **34.5 giây** | **Đỉnh: 316.4 MB** |

### C. So sánh thực nghiệm 200 DPI vs 300 DPI (Khảo sát trên Trang 02)
- **Ở 200 DPI:** Kích thước ảnh $1644 \times 2311$ pixels (~3.8 triệu điểm ảnh). Thời gian xử lý: 5.61s. Bộ nhớ RAM: 202.5 MB.
- **Ở 300 DPI:** Kích thước ảnh $2467 \times 3467$ pixels (~8.55 triệu điểm ảnh, gấp 2.25 lần). Thời gian xử lý: 7.82s. Bộ nhớ RAM: 288.6 MB.
- **Đánh giá chất lượng:** Việc tăng DPI lên 300 giúp nét chữ mảnh sắc nét hơn và phát hiện viền bảng ổn định hơn đôi chút. Tuy nhiên, hiện tượng mất ký tự có dấu **vẫn không thay đổi** do giới hạn nằm ở đầu phân loại (logits projection head 18,710 chiều) của mô hình chứ không phải do độ phân giải ảnh. Vì vậy, **200 DPI là lựa chọn tối ưu nhất** về cân bằng hiệu năng / tài nguyên.

---

## 8. HIỆN VẬT KIỂM ĐỊNH TRỰC QUAN ĐỐI SOÁT MẪU (HUMAN-REVIEWABLE SAMPLE ARTIFACTS)

Toàn bộ gói kiểm định mẫu đã được tạo lập đầy đủ tại `data/processed/ocr/samples/7340302_kiem_toan/` bao gồm 5 trang riêng biệt:

Mỗi thư mục trang chứa trọn bộ **6 tệp kiểm định**:
1. `original.png`: Ảnh màu kết xuất trực tiếp từ trang PDF nguồn ở độ phân giải 200 DPI, làm tiêu chuẩn đối chứng mắt thường.
2. `ocr_overlay.png`: Ảnh trực quan hóa trực tiếp:
   - Hộp bao vùng chữ nhận diện phân loại màu theo độ tin cậy: Xanh lá ($\ge 0.85$), Vàng cam ($0.60 - 0.85$), Đỏ ($< 0.60$).
   - Nhãn số thứ tự đọc: `#1 (0.95)`, `#2 (0.88)`,...
   - Đường viền tím magenta đánh dấu vị trí các bảng biểu được phát hiện.
3. `content.md`: Nội dung Markdown bóc tách của riêng trang đó.
4. `ocr_result.json`: Toàn bộ tọa độ polygon 4 điểm, văn bản nhận diện, điểm số tin cậy và thời gian xử lý.
5. `tables.json`: Danh sách cấu trúc bảng biểu, ma trận ô, tọa độ và cờ trạng thái kiểm định.
6. `quality_report.json`: Báo cáo định lượng cảnh báo chất lượng, số chữ, số vùng nghi ngờ và mức chiếm RAM.

Tệp tổng hợp:
- `data/processed/ocr/samples/7340302_kiem_toan/sample_comparison_report.md`: Báo cáo đối soát tổng hợp đối chiếu cạnh nhau (side-by-side) nguyên bản và kết quả OCR của cả 5 trang.

---

## 9. KẾT QUẢ PHỤC HỒI BẢNG BIỂU (TABLE RECOVERY FINDINGS)

1. **Phát hiện hình học đường lưới:**
   - Thuật toán hình thái học (Morphological Line Detection) phân tách thành công các đường kẻ ngang và dọc có độ dày từ 1 pixel trở lên trên bản scan.
   - Nhận diện thành công **6 bảng biểu** trên 5 trang khảo sát:
     - Trang 02: 1 bảng thông tin tóm tắt (`tbl_doc_f6203660a494_p2_1`).
     - Trang 03: 2 bảng chuẩn đầu ra (`tbl_doc_f6203660a494_p3_1`, `tbl_doc_f6203660a494_p3_2`).
     - Trang 07: 1 ma trận học phần phức tạp (`tbl_doc_f6203660a494_p7_1`).
     - Trang 10: 1 bảng cơ cấu kiến thức (`tbl_doc_f6203660a494_p10_1`).
     - Trang 11: 1 bảng danh mục học phần (`tbl_doc_f6203660a494_p11_1`).
2. **Khả năng bóc tách mã học phần và số tín chỉ:**
   - Trên Trang 07 và Trang 11, các chuỗi ký tự số và mã học phần chuẩn (ASCII) được bóc tách với độ chính xác cao:
     - `001838` (Nguyên lý kế toán) $\rightarrow$ nhận diện chuẩn `001838`, số tín chỉ `3`.
     - Mã ngành `7340302` $\rightarrow$ nhận diện chuẩn `7340302`.
     - Số quyết định `325/QĐ-ĐHĐL` $\rightarrow$ nhận diện chuẩn `325/QĐ-ĐHĐL`.
3. **Cơ chế an toàn gắn cờ `NEEDS_TABLE_REVIEW`:**
   - Đối với các bảng có mật độ ô dày đặc hoặc ma trận đánh dấu chuẩn đầu ra (Trang 07), hệ thống tự động kiểm tra tỷ lệ lấp đầy ô (`fill_ratio`). Nếu lưới không tạo thành ma trận chữ nhật hoàn chỉnh hoặc phân đoạn ô không đồng nhất, hệ thống lập tức gắn cờ `review_status: "NEEDS_TABLE_REVIEW"` và xuất mã tham chiếu bảo tồn `[table_ref: ...] [NEEDS_TABLE_REVIEW]`, ngăn chặn triệt để việc bịa đặt dữ liệu (hallucination).

---

## 10. MẪU DỮ LIỆU MARKDOWN VÀ JSON XUẤT BẢN (SAMPLE EXPORTED ARTIFACTS)

Hiện vật xuất bản được tổ chức tại `data/processed/markdown/doc_f6203660a494/`:

### Trích đoạn `content.md`:
```markdown
---
document_id: "doc_f6203660a494"
source_sha256: "f6203660a4946501088a64aff14668e517dd81d021ff4f0e4094a4509a133c49"
document_type: "curriculum"
program_codes: ["7340302"]
review_status: "UNREVIEWED"
created_at: "2026-10-18T10:00:20.123456+00:00"
---

<!-- source_page: 2 -->

Phų lc

BA  O   O O   OC

## Ngành Kim toán

Mã ngành 7340302

(Ban hành kèm theo Quyt đnh s 325/QĐ-ĐHĐL, ngày 31 tháng 8 năm 2023 ca Trưòng Đi hc Đin lc)

1. Thông tin v chưong trình đào to

Chưong trình đào to:

Tên ting Vit:

Kim toán

Tên ting Anh:

Auditing

<!-- [table_ref: tbl_doc_f6203660a494_p2_1] [NEEDS_TABLE_REVIEW] (Unsegmented cells) -->
```

### Trích đoạn `metadata.json`:
```json
{
  "schema_version": "1.0.0",
  "document_id": "doc_f6203660a494",
  "source_sha256": "f6203660a4946501088a64aff14668e517dd81d021ff4f0e4094a4509a133c49",
  "source_path": "raw/pdf/17_7340302_Kiem_toan.pdf",
  "document_type": "curriculum",
  "program_codes": ["7340302"],
  "total_pages": 12,
  "processed_pages_count": 5,
  "total_tables_count": 6,
  "review_status": "UNREVIEWED",
  "parser_version": "pymupdf-1.28.2",
  "ocr_version": "rapidocr:PP-OCRv6_small",
  "created_at": "2026-10-18T10:00:20.123456+00:00"
}
```

---

## 11. KIỂM THỬ VÀ ĐẢM BẢO CHẤT LƯỢNG (TESTING & QUALITY GATES)

### A. Kiểm thử đơn vị và tích hợp Task 2.2.1
Bộ kiểm thử mới được xây dựng tại [test_ocr_pipeline.py](apps/api/tests/test_ocr_pipeline.py) gồm **20 ca kiểm thử độc lập**:
- `test_mock_ocr_provider_metadata`: Kiểm chứng giao thức OCRProvider và mock adapter.
- `test_vietnamese_unicode_alphabet_coverage_analysis`: Kiểm chứng toán học tập 88 ký tự tiếng Việt bị thiếu trong từ điển.
- `test_classify_native_text_page`: Kiểm chứng đường phân luồng bỏ qua OCR cho trang văn bản số.
- `test_classify_scanned_image_page`: Kiểm chứng định tuyến trang ảnh scan vào luồng OCR.
- `test_classify_empty_page`: Kiểm chứng bảo tồn trang trắng rỗng.
- `test_classify_garbled_text_page`: Kiểm chứng nhận diện lỗi ký tự `\ufffd` để kích hoạt OCR sửa chữa.
- `test_pixel_to_pdf_points_conversion`: Kiểm chứng tính toán chuyển đổi tọa độ điểm PDF $\leftrightarrow$ điểm ảnh.
- `test_render_pixel_limits_guard`: Kiểm chứng cơ chế ngắt an toàn chống tràn bộ nhớ khi ảnh vượt 12M pixels.
- `test_to_grayscale` & `test_rotate_image_identity`: Kiểm chứng tiện ích tiền xử lý ảnh.
- `test_detect_morphological_grid_lines`: Kiểm chứng bóc tách đường lưới hình thái học.
- `test_infer_grid_matrix_clean_table`: Kiểm chứng thuật toán gom cụm ô thành ma trận 2D.
- `test_format_markdown_table`: Kiểm chứng kết xuất bảng Markdown chuẩn GFM và thoát ký tự gạch đứng `|`.
- `test_associate_ocr_regions_with_cells`: Kiểm chứng thuật toán liên kết hộp bao chữ vào ô bảng.
- `test_classify_heading_patterns`: Kiểm chứng phân loại tiêu đề cấp 1, 2, 3 và danh sách theo mẫu văn bản hành chính.
- `test_sort_regions_reading_order`: Kiểm chứng thuật toán sắp xếp thứ tự đọc trực quan từ trên xuống dưới, từ trái sang phải.
- `test_ocr_page_cache_put_get`: Kiểm chứng ghi và đọc nguyên tử bộ nhớ đệm cấp trang.
- `test_cache_invalidation_on_dpi_change`: Kiểm chứng tính năng hủy hợp lệ đệm khi đổi tham số DPI hoặc mã băm.
- `test_export_canonical_document`: Kiểm chứng xuất bản đầy đủ 5 tệp Markdown và JSON.
- `test_visual_overlay_generation`: Kiểm chứng tạo lập ảnh vẽ hộp bao trực quan với phân loại màu tin cậy.

**Kết quả chạy Pytest:**
```bash
uv run pytest apps/api/tests/test_ocr_pipeline.py -v
============================= 20 passed in 0.61s ==============================
```

### B. Kiểm tra hồi quy toàn diện hệ thống (Regression Suite)
Chạy toàn bộ các bộ kiểm thử của API, Crawler và Agent Harness:
```bash
uv run pytest apps/api/tests tests/test_crawler -q
........................................................................ [ 25%]
........................................................................ [ 51%]
........................................................................ [ 77%]
.............................................................            [100%]
277 passed in 9.06s
```
**Tổng cộng: 277/277 ca kiểm thử ĐẠT 100%.**

### C. Kiểm tra tuân thủ định dạng mã nguồn (Linter & Style)
```bash
uv run ruff check apps/api
All checks passed!
```
**0 lỗi, 0 cảnh báo.**

---

## 12. PHÂN TÍCH RỦI RO KỸ THUẬT (RISK REGISTER)

| Mức Độ | Mã Rủi Ro | Mô Tả Rủi Ro | Tác Động Tiềm Tàng | Biện Pháp Kiểm Soát & Giảm Thiểu |
|---|:---:|---|---|---|
| **P1** | `RISK-OCR-VIET-ACCENT` | Mô hình PP-OCRv6 Small thiếu 88 ký tự tiếng Việt tiền tổ hợp trong từ điển nhúng, gây rớt dấu thanh trên các danh từ riêng tiếng Việt. | Ảnh hưởng đến độ chính xác truy xuất RAG nếu người dùng hỏi bằng từ ngữ có dấu đầy đủ. | **DỪNG chạy toàn bộ kho 38 tệp**. Phát hiện minh bạch và thông báo Project Owner. Lên kế hoạch tích hợp từ điển phụ trợ hoặc mô hình tinh chỉnh tiếng Việt trước Task 2.4. |
| **P2** | `RISK-TABLE-IRREGULAR` | Các bảng ma trận chuẩn đầu ra (Trang 07) có ô nhỏ và gộp ô phức tạp, khó phân đoạn lưới hoàn hảo chỉ bằng hình thái học đơn giản. | Nguy cơ mất thông tin ô hoặc gộp nhầm cột nếu tự động chuyển đổi bảng cứng. | Gắn cờ cảnh báo `NEEDS_TABLE_REVIEW`. Xuất hiện vật `tables.json` để chuyên gia con người thẩm định; không bịa đặt nội dung ô. |
| **P3** | `RISK-RAM-SPIKE` | Khả năng tăng đột biến bộ nhớ khi render ảnh độ phân giải cao tại 300 DPI. | Tràn RAM trên máy trạm 16GB nếu xử lý đồng thời nhiều trang. | Ép buộc xử lý tuần tự từng trang (`max_workers=1`), giải phóng bộ nhớ pixmap C ngay sau khi trích xuất và thiết lập hạn mức `max_render_pixels = 12_000_000`. Thực tế bộ nhớ đo được chỉ đạt mức tối đa 316.4 MB. |

---

## 13. KẾT LUẬN VÀ PHÁN QUYẾT SẴN SÀNG (READINESS VERDICT)

### PHÁN QUYẾT: **NOT_READY (Chưa sẵn sàng để chạy mở rộng toàn bộ 38 tài liệu)**

### Căn cứ phán quyết:
1. **Kiến trúc đường ống, module xuất bản và kiểm thử tự động:** Hoàn thành xuất sắc, ổn định, tiết kiệm tài nguyên và đáp ứng 100% các tiêu chí kỹ thuật của Task 2.2.1.
2. **Khả năng nhận diện ký tự tiếng Việt có dấu:** Mô hình `PP-OCRv6_rec_small.onnx` gốc từ nhà sản xuất còn thiếu 88 ký tự tiếng Việt tiền tổ hợp chuẩn NFC, dẫn tới tỷ lệ rớt dấu thanh cao trên các văn bản scan EPU thực tế.
3. **Quy tắc an toàn dữ liệu:** Không thể tự động duyệt hay xuất bản hàng loạt 675 trang văn bản bị rớt dấu vào kho tri thức RAG chính thức khi chưa có giải pháp bổ sung từ điển hoặc mô hình nhận diện tiếng Việt chuyên biệt.

---

## 14. KHUYẾN NGHỊ VÀ GHI CHÚ BÀN GIAO (HANDOFF TO TASK 2.3)

1. **Khuyến nghị cho Project Owner:**
   - Trực tiếp xem xét các tệp mẫu tại `data/processed/ocr/samples/7340302_kiem_toan/` (`original.png` $\leftrightarrow$ `ocr_overlay.png` $\leftrightarrow$ `content.md`).
   - Đánh giá mức độ chấp nhận của văn bản OCR đối với các từ khóa chuyên ngành EPU và số hiệu văn bản (vốn được nhận diện rất tốt).
2. **Kế hoạch hành động kỹ thuật tiếp theo:**
   - **Lựa chọn 1:** Sử dụng `PP-OCRv6_det_small.onnx` cho bước phát hiện vùng chữ (hoạt động rất xuất sắc) kết hợp một bộ nhận diện ký tự chuyên dụng tiếng Việt nhẹ (chẳng hạn như mô hình CRNN/Transformer tiếng Việt chạy qua ONNX hoặc bộ trọng số PP-OCR đã được fine-tune tập dữ liệu tiếng Việt có đầy đủ 146 ký tự NFC).
   - **Lựa chọn 2:** Bổ sung một bước chuẩn hóa ngữ pháp / từ điển chuyên ngành EPU (Spell-check & Accent Restoration) ở Task 2.3 để tự động khôi phục các dấu thanh bị thiếu dựa trên ngữ cảnh giáo trình CTĐT.
3. **Dừng tại cổng kiểm định:**
   - Giữ nguyên trạng thái dừng lại sau PoC 5 trang.
   - Không tự động merge vào `main`.
   - Chờ chỉ đạo và đánh giá độc lập từ Project Owner.
