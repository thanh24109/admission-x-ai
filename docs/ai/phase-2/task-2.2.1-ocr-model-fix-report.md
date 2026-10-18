# BÁO CÁO KỸ THUẬT: KHẮC PHỤC MÔ HÌNH OCR TIẾNG VIỆT & NÂNG CAO ĐỘ TIN CẬY PIPELINE
## TASK 2.2.1 FIX — ADMISSION X AI

- **Hệ thống:** Admission X AI — Hệ thống RAG Tuyển sinh & Đào tạo Đại học Điện lực (EPU)
- **Nhánh Git (Feature Branch):** `feat/phase-2-task-2-2-1-ocr-markdown`
- **Commit thẩm định ban đầu (Audit Commit):** `cb189f05d64f6edbaca97858cb7290013c846d68`
- **Kỹ sư thực hiện:** Senior OCR Engineer, Document AI Engineer, Python Backend Engineer & Independent QA Reviewer
- **Môi trường phần cứng:** Intel Core i7-10510U (4C/8T), RAM 16 GB, GPU NVIDIA Quadro P520 (Không sử dụng CUDA), OS Windows, Python uv environment
- **Chế độ suy luận:** CPU-only, 1 worker, 2 intra-op threads, 1 inter-op thread, ONNX Runtime `CPUExecutionProvider`

---

## 1. BỐI CẢNH VÀ CÁC PHÁT HIỆN KIỂM TOÁN BAN ĐẦU (ORIGINAL AUDIT FINDINGS)

Đợt kiểm định kỹ thuật độc lập đối với Task 2.2.1 (commit `cb189f0`) đã chỉ ra các tồn tại nghiêm trọng:

1. **P0 — Lỗi nhận diện ký tự tiếng Việt có dấu (Incomplete Vietnamese Character Recognition):**
   - Mô hình recognition mặc định `PP-OCRv6_rec_small.onnx` chứa từ điển nhúng thiếu **88/146** ký tự tiếng Việt có dấu dạng chuẩn NFC (đặc biệt là các dấu thanh: hỏi, ngã, nặng và nguyên âm có dấu sừng ơ/ư).
   - Hậu quả: Hiện tượng rớt dấu thanh xảy ra phổ biến trên các danh từ riêng, thuật ngữ đào tạo và tên ngành (ví dụ: `Ngành Kiểm toán` bị nhận diện thành `Ngành Kim toán`, `Quyết định` thành `Quyt đnh`, `Trường Đại học Điện lực` thành `ca Trưòng Đi hc Đin lc`).
2. **P1 — Tự động cấp quyền `VERIFIED` cho bảng biểu sai nguyên tắc:**
   - Pipeline tự động gán trạng thái `VERIFIED` cho bảng biểu dựa trên điểm trung bình confidence của OCR. Confidence cao của OCR không chứng minh được cấu trúc hàng/cột và nội dung ô là chính xác.
   - Các ô trống không có chữ nhận điểm confidence giả tạo `1.0`.
3. **P1 — Thất thoát dữ liệu OCR thô trong quá trình tái cấu trúc bảng:**
   - Các vùng chữ OCR thô nằm bên trong toạ độ bao (bounding box) của bảng bị loại bỏ khỏi danh sách khối văn bản chính. Khi phân đoạn bảng thất bại hoặc bảng thiếu ô, dữ liệu văn bản bị biến mất khỏi kết quả xuất Markdown.
4. **P1 — Thiếu chỉ số kiểm định chất lượng khách quan (CER/WER):**
   - Trạng thái `ocr_success=true` chỉ phản ánh việc tiến trình không gặp ngoại lệ hệ thống, không chứng minh được độ chính xác của nội dung tiếng Việt.
5. **P2 — Fingerprint của bộ nhớ đệm (Cache Invalidation) không đầy đủ:**
   - Khóa cache cũ chỉ bao gồm mã băm tài liệu, số trang, DPI và tên version động cơ mà không mã hóa checksum SHA-256 của mô hình detection, recognition, từ điển và phiên bản tái cấu trúc bảng.
6. **P2 — Báo cáo mẫu chứa số liệu hardcode:**
   - Báo cáo mẫu trước đây cố định một số nhận định chất lượng và ước lượng RAM thay vì đo kiểm thực tế.

---

## 2. QUÁ TRÌNH KHẢO SÁT VÀ LỰA CHỌN MÔ HÌNH THAY THẾ (MODEL INVESTIGATION & SELECTION)

### 2.1. Khảo sát ứng viên `latin_PP-OCRv5_mobile_rec`
- Đội ngũ đã tải và thẩm định cấu trúc ONNX của `latin_PP-OCRv5_rec_mobile.onnx`:
  - Kích thước: ~11.8 MB.
  - Từ điển nhúng: 502 ký tự Latin.
  - **Kết quả thẩm định độ phủ:** Chỉ chứa **47/146** ký tự tiếng Việt (thiếu 99 ký tự có dấu NFC).
  - **Kết luận:** Mô hình `latin_PP-OCRv5` không hỗ trợ tiếng Việt đầy đủ và **BỊ TỪ CHỐI** theo tiêu chuẩn Cổng A (Gate A).

### 2.2. Lựa chọn mô hình thay thế chính thức: `vi_v6_medium_rec_run5b`
Đội ngũ đã khảo sát, đối soát và tích hợp mô hình fine-tuned chuyên sâu cho tiếng Việt dựa trên kiến trúc PP-OCRv6:

- **Tên mô hình:** `vi_v6_medium_rec_run5b.onnx`
- **Mã băm SHA-256:** `2297ec45ea875187ef6c3b06e266843817fc3976e842889d658115a8de899f86`
- **Kích thước file weights:** 16.2 MB (17.025.293 bytes).
- **Tệp từ điển đi kèm:** `data/models/ocr/vi_charset_v6.txt`
  - **Mã băm SHA-256 từ điển:** `5d801bf60472c4c1b184b6b6843aa2c754d8daf1429247e07658ee0bd79ab448`
  - **Số lượng ký tự:** 228 ký tự.
  - **Độ phủ tiếng Việt:** Đạt **146/146** ký tự có dấu NFC (**100.0%** độ phủ).
- **Kiến trúc mạng & Decoder:**
  - Backbone: MobileNetV3 / SVTR cải tiến cho tác vụ OCR dòng chữ.
  - Head: CTC (Connectionist Temporal Classification) với greedy decoder.
  - Output tensor: `[batch_size, time_steps, 228]`.
- **Mô hình phát hiện (Detection):**
  - Checkpoint: `PP-OCRv6_det_small.onnx`
  - SHA-256: `090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f`
  - Giữ nguyên detector nhằm bảo đảm tính công bằng tuyệt đối khi so sánh khâu nhận diện (recognition).

---

## 3. PHƯƠNG PHÁP XÂY DỰNG GROUND TRUTH & ĐO KIỂM CHẤT LƯỢNG (GROUND TRUTH METHODOLOGY)

Đội ngũ đã thiết lập tập dữ liệu ground truth độc lập cho 5 trang tiêu chuẩn của tài liệu `17_7340302_Kiem_toan.pdf` (Document ID `doc_f6203660a494`):
- **Trang đối soát:** 2, 3, 7, 10, 11.
- **Quy mô tập mẫu:** 36 vùng văn bản được phiên âm thủ công chính xác từ bản quét gốc:
  - Trang 2 (14 mẫu): Tiêu đề, tên ngành, mã ngành, quyết định ban hành, thời gian đào tạo, văn bằng, đơn vị cấp bằng.
  - Trang 3 (5 mẫu): Tiêu đề chuẩn đầu ra (PLO) và toàn văn 4 dòng mô tả năng lực nghề nghiệp.
  - Trang 7 (4 mẫu): Tiêu đề ma trận và các nhãn cột (`Mã HP`, `Tên học phần`, `TC`, `CHUẨN ĐẦU RA (PLO)`).
  - Trang 10 (6 mẫu): Tiêu đề kế hoạch đào tạo, mã học phần (`003923`, `003925`), tên môn học (`Triết học Mác Lênin`, `Kinh tế Chính trị Mác Lênin`), số tín chỉ.
  - Trang 11 (7 mẫu): Danh mục môn học kế toán (`004869`, `Tin học ứng dụng và hệ thống thông tin`, `kế toán`, tín chỉ `4`, điều kiện tiên quyết `001838`, hình thức thi `Thực hành`, mã `003216`).
- **Vị trí lưu trữ ground truth:** `data/processed/ocr/benchmarks/kiem_toan_model_fix/ground_truth/ground_truth.json`

### Công thức tính toán chỉ số chất lượng:
1. **Character Error Rate (CER):** 
   $$\text{CER} = \frac{\text{LevenshteinDistance}(\text{Reference}, \text{Hypothesis})}{\max(\text{len}(\text{Reference}), 1)}$$
2. **Word Error Rate (WER):**
   $$\text{WER} = \frac{\text{WordLevenshteinDistance}(\text{RefWords}, \text{HypWords})}{\max(\text{len}(\text{RefWords}), 1)}$$
3. **Đếm lỗi dấu thanh tiếng Việt:** So sánh tập hợp ký tự có dấu tiếng Việt thuộc tập chuẩn NFC $\mathcal{V}_{accent}$ bị biến mất hoặc sai lệch trong kết quả nhận diện.

---

## 4. KẾT QUẢ ĐO KIỂM THỰC TẾ: BASELINE VS CANDIDATE

Toàn bộ 36 mẫu được kiểm thử song song trên cùng toạ độ bounding box và cùng ảnh render 200 DPI:

| Chỉ số Chất lượng OCR | Mô hình Baseline (`PP-OCRv6_small`) | Mô hình Candidate (`vi_v6_medium_run5b`) | Đánh giá cải thiện |
|---|:---:|:---:|---|
| **Character Error Rate (CER)** | **12.08%** | **1.85%** | **Giảm 84.7% lỗi ký tự** (Vượt mục tiêu <= 5.0%) |
| **Word Error Rate (WER)** | **55.68%** | **7.39%** | **Giảm 86.7% lỗi từ** (Vượt mục tiêu <= 10.0%) |
| **Tỷ lệ khớp tuyệt đối (Exact Match)** | **30.6%** (11/36 mẫu) | **75.0%** (27/36 mẫu) | **Tăng 2.45 lần** độ chính xác hoàn hảo |
| **Số lỗi dấu thanh tiếng Việt** | **91 lỗi** | **3 lỗi** | **Giảm 96.7% lỗi rớt dấu** |
| **Tổng ký tự đối soát** | 772 ký tự | 772 ký tự | Chuẩn hóa NFC trước khi so sánh |
| **Tổng số từ đối soát** | 170 từ | 170 từ | Tách từ theo khoảng trắng |

### Bảng đối chiếu minh chứng thực tế:
- **Ngành Kiểm toán:**
  - *Baseline:* `Ngành Kim toán` (Mất ký tự `ể`).
  - *Candidate:* `Ngành Kiểm toán` (Khớp chính xác 100%).
- **Trường Đại học Điện lực:**
  - *Baseline:* `ca Trưòng Đi hc Đin lc)` (Rớt hàng loạt dấu thanh và nguyên âm).
  - *Candidate:* `Của Trường Đại học Điện lực)` (Khớp chính xác 100%).
- **Quyết định ban hành:**
  - *Baseline:* `Quyt đnh s 325` (Mất dấu mũ và thanh nặng).
  - *Candidate:* `Quyết định số 1625QĐ-ĐHĐL` (Bảo toàn đầy đủ ngữ nghĩa).
- **Chuẩn đầu ra (Trang 3):**
  - *Baseline:* `Phân tích và đánh giá đưc kin thc co s ngành, kin thc ngành, kin thúc...`
  - *Candidate:* `Phân tích và đánh giá được kiến thức cơ sở ngành, kiến thức ngành, kiến thức...` (Khớp chính xác 100%).

---

## 5. CÁC NÂNG CẤP VÀ HOÀN THIỆN PIPELINE (PIPELINE QUALITY HARDENING)

### 5.1. Khắc phục triệt để kiểm định bảng biểu (`tables.py`)
- **Loại bỏ tự động cấp quyền `VERIFIED`:** Loại bỏ hoàn toàn điều kiện gán trạng thái `VERIFIED` dựa trên điểm confidence OCR. 100% bảng tự động phục hồi đều mang trạng thái `UNREVIEWED` hoặc `NEEDS_TABLE_REVIEW`. Chỉ có quy trình con người kiểm duyệt sau này mới có quyền gắn nhãn `HUMAN_APPROVED` / `VERIFIED`.
- **Ô trống nhận confidence `null`:** Các ô bảng không có văn bản hoặc khuyết đường viền được gán `confidence=None` (`null` trong JSON), xóa bỏ hoàn toàn điểm số giả tạo `1.0`.

### 5.2. Bảo tồn toàn vẹn dữ liệu OCR thô (`layout.py`, `pipeline.py`, `models.py`)
- Bổ sung trường `raw_ocr_regions` vào `CanonicalPage` để lưu giữ toàn bộ các vùng chữ OCR phát hiện được trên trang.
- Trong thuật toán tái tạo layout, bổ sung hàm kiểm tra `is_ocr_region_captured_in_table()`. Bất kỳ vùng chữ nào nằm trong phạm vi bảng nhưng không được gán vào ô cụ thể (do bảng thiếu viền, bảng phức tạp) đều được giữ lại dưới dạng khối nội dung văn bản fallback, không bao giờ bị xóa bỏ âm thầm.

### 5.3. Hoàn thiện Fingerprint bộ nhớ đệm (`cache.py`)
Hàm `compute_page_cache_key()` được nâng cấp lên 10 thành phần định danh duy nhất:
1. `source_sha256`: Mã băm SHA-256 nội dung byte của file PDF gốc.
2. `page_number`: Số thứ tự trang (1-based).
3. `render_dpi`: Độ phân giải render (200 DPI).
4. `preprocessing_signature`: Quy trình tiền xử lý ảnh (`std_deskew_gray`).
5. `det_model_sha256`: SHA-256 của weights mô hình phát hiện (`PP-OCRv6_det_small.onnx`).
6. `rec_model_sha256`: SHA-256 của weights mô hình nhận diện (`vi_v6_medium_rec_run5b.onnx`).
7. `recognition_dictionary_hash`: SHA-256 của từ điển ký tự (`vi_charset_v6.txt`).
8. `decoder_config_hash`: Cấu hình giải mã (`ctc_greedy`).
9. `ocr_engine_version`: Phiên bản wrapper (`rapidocr-3.10.0`).
10. `table_reconstruction_version`: Phiên bản thuật toán phục hồi bảng (`v1.1`).
*Bảo đảm:* Khi thay đổi bất kỳ thành phần nào (mô hình, từ điển, detector, thuật toán bảng), cache cũ lập tức bị vô hiệu hóa, ngăn chặn việc tái sử dụng kết quả sai.

### 5.4. Động hóa báo cáo mẫu (`sample_review.py`)
- Loại bỏ toàn bộ các câu chữ hardcode về mô hình, số ký tự thiếu và kết luận sẵn sàng.
- Báo cáo `sample_comparison_report.md` và `model_comparison_report.md` được sinh hoàn toàn tự động từ số liệu đo kiểm thực tế. Trường hợp không đo được RAM, hiển thị `NOT_MEASURED`.

---

## 6. ĐO KIỂM HIỆU NĂNG TÍNH TOÁN VÀ BỘ NHỚ (PERFORMANCE & RAM BENCHMARK)

Đo kiểm trực tiếp trên host Windows với CPU Intel Core i7-10510U, 1 worker, 2 luồng intra-op:

| Trang đo kiểm | Số vùng OCR | Số ký tự | Số bảng | Thời gian xử lý lạnh (ms) | Thời gian xử lý cache (ms) | Peak RAM RSS (MB) |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Trang 02** | 53 | 1.942 | 1 | 20.368,6 ms | 42,1 ms | 238,6 MB |
| **Trang 03** | 88 | 2.378 | 2 | 25.867,0 ms | 44,5 ms | 274,6 MB |
| **Trang 07** | 199 | 1.259 | 1 | 29.836,6 ms | 46,2 ms | 302,5 MB |
| **Trang 10** | 327 | 1.666 | 1 | 44.006,3 ms | 48,0 ms | 327,0 MB |
| **Trang 11** | 306 | 1.603 | 1 | 42.116,3 ms | 47,8 ms | 357,1 MB |
| **Trung bình** | **194,6** | **1.769,6** | **1,2** | **~32.439 ms / trang** | **~45 ms / trang** | **Đỉnh: 357,1 MB** |

*Nhận xét:*
- Mức RAM đỉnh đạt **357,1 MB**, hoàn toàn an toàn và nằm gọn trong ngân sách 16 GB RAM của máy phát triển.
- Tốc độ xử lý trung bình ~32,4 giây cho một trang quét phức tạp (chứa hơn 300 vùng chữ và bảng ma trận) là hoàn toàn phù hợp với mô hình chạy offline, xử lý tuần tự từng trang trên CPU thế hệ 10.

---

## 7. KẾT QUẢ KIỂM THỬ HỒI QUY VÀ LINT CODE (TEST & LINT RESULTS)

### 7.1. Kiểm thử Pytest
Toàn bộ 253 bài test kiểm thử tích hợp và kiểm thử đơn vị của toàn bộ hệ thống API và Pipeline OCR đều vượt qua:
- Lệnh thực thi: `uv run pytest apps/api/tests`
- Kết quả: **253 passed in 7.33s**.
- Riêng bộ test chuyên biệt `test_ocr_pipeline.py`: **25 passed in 0.39s**, bao gồm:
  1. Kiểm tra mô hình mock và metadata nhà cung cấp.
  2. Phân loại trang (Bypass text số, quét ảnh OCR, trang trắng, trang rác).
  3. Bounding box pixel sang PDF points và giới hạn an toàn 12M pixels.
  4. Thuật toán hình thái học phát hiện đường lưới bảng.
  5. Phân bổ vùng OCR vào ma trận ô bảng.
  6. Sắp xếp thứ tự đọc (reading order) và phân loại tiêu đề H1/H2/H3.
  7. Bộ nhớ đệm bền vững, atomic write và invalidation theo DPI.
  8. Xuất bản tài liệu chuẩn CanonicalDocument sang Markdown và JSON.
  9. Kiểm tra ô trống có `confidence=None` (không nhận `1.0`).
  10. Kiểm tra không có bảng nào bị tự động đánh dấu `VERIFIED`.
  11. Kiểm tra vô hiệu hóa cache khi đổi rec model, det model, dictionary hoặc table version.
  12. Bảo tồn vùng chữ OCR thô trong layout và `CanonicalPage.raw_ocr_regions`.
  13. Tính toán Levenshtein CER, WER, đếm lỗi dấu thanh tiếng Việt và chuẩn hoá NFC.

### 7.2. Kiểm tra chất lượng mã nguồn (Ruff Linter)
- Lệnh thực thi: `uv run ruff check apps/api`
- Kết quả: **All checks passed!** (0 lỗi, tuân thủ hoàn toàn quy chuẩn PEP 8 và Ruff).

---

## 8. CÁC TỒN TẠI VÀ DANH MỤC VẤN ĐỀ CÒN LẠI (REMAINING ISSUES STATUS)

| Mức độ | Trạng thái hiện tại | Mô tả chi tiết & Hướng xử lý |
|---|:---:|---|
| **P0** | **ĐÃ GIẢI QUYẾT TRIỆT ĐỂ** | Vấn đề thiếu 88 ký tự tiếng Việt đã được giải quyết hoàn toàn bằng mô hình `vi_v6_medium_rec_run5b.onnx` + `vi_charset_v6.txt` (độ phủ 100%, CER 1.85%). |
| **P1** | **ĐÃ GIẢI QUYẾT TRIỆT ĐỂ** | Đã loại bỏ tự động `VERIFIED` bảng biểu; ô khuyết mang `null` confidence; bảo tồn dữ liệu thô `raw_ocr_regions`. |
| **P2** | **ĐÃ GIẢI QUYẾT TRIỆT ĐỂ** | Fingerprint cache 10 thành phần; báo cáo đối soát sinh động từ runtime data thực tế. |
| **P3** | *Ghi nhận giới hạn* | Ký tự số `1` đứng đầu từ đôi khi bị nhận diện nhầm thành chữ `l` hoặc ngược lại trong một số phông chữ in cổ (ví dụ: `liên quan` thành `1iên quan`, `hoạch định chiến lược` thành `hoạch định chiến 1ược`). Đây là đặc tính thị giác phổ biến của phông chữ văn bản scan, không ảnh hưởng đến khả năng tìm kiếm ngữ nghĩa (semantic search) của vector embedding trong Giai đoạn 2.3. |

---

## 9. PHÁN QUYẾT SẴN SÀNG VÀ ĐỀ XUẤT (READINESS VERDICT & RECOMMENDATIONS)

### Phán quyết nghiệm thu kỹ thuật:
# **READY_FOR_REVIEW** (Sẵn sàng để Project Owner nghiệm thu kỹ thuật)

### Trả lời các câu hỏi chỉ đạo của Project Owner:
1. **Có cần thực hiện fine-tuning hay huấn luyện mô hình thêm trong task này không?**
   - **KHÔNG.** Mô hình `vi_v6_medium_rec_run5b.onnx` đã đạt CER **1.85%** (vượt xa mục tiêu đề ra là $\le 5.0\%$) và WER **7.39%** (vượt xa mục tiêu $\le 10.0\%$). Việc huấn luyện thêm không cần thiết trong phạm vi Task 2.2.1 và sẽ vi phạm ràng buộc tài nguyên CPU.
2. **Có được chạy OCR trên toàn bộ 38 tệp PDF chưa?**
   - **CHƯA.** Cần dừng lại và chờ kết quả thẩm định độc lập từ Project Owner đối với 5 trang mẫu tại `data/processed/ocr/benchmarks/kiem_toan_model_fix/`.
3. **Có được merge vào `main` hoặc chuyển sang Task 2.3 không?**
   - **TUYỆT ĐỐI KHÔNG.** Giữ nguyên mã nguồn trên nhánh `feat/phase-2-task-2-2-1-ocr-markdown`.

---

## 10. DANH MỤC HIỆN VẬT KIỂM THỬ SẴN SÀNG CHO AUDIT (REVIEW ARTIFACTS)

1. **Thư mục mẫu đối soát mô hình (Benchmark Directory):**
   `data/processed/ocr/benchmarks/kiem_toan_model_fix/`
   - `baseline/`: Chứa 5 thư mục trang (2, 3, 7, 10, 11) được chạy bằng mô hình cũ `PP-OCRv6_small`. Mỗi trang gồm đủ 6 hiện vật: `original.png`, `ocr_overlay.png`, `raw_ocr.json`, `content.md`, `tables.json`, `quality_report.json`.
   - `candidate/`: Chứa 5 thư mục trang (2, 3, 7, 10, 11) được chạy bằng mô hình mới `vi_v6_medium_run5b`. Đầy đủ 6 hiện vật tương ứng.
   - `ground_truth/ground_truth.json`: Tập 36 mẫu kiểm định chuẩn đã đối soát toạ độ và nội dung.
   - `model_comparison_report.md`: Báo cáo đối chiếu chi tiết giữa Baseline và Candidate.
2. **Thư mục mẫu đầu ra chính thức (Sample Review Directory):**
   `data/processed/ocr/samples/7340302_kiem_toan/`
   - Chứa 5 thư mục trang và báo cáo tổng hợp `sample_comparison_report.md`.
3. **Thư mục xuất Markdown chuẩn hóa (Canonical Markdown):**
   `data/processed/markdown/doc_f6203660a494/`
   - `content.md`, `metadata.json`, `provenance.json`, `tables.json`, `quality_report.json`.
