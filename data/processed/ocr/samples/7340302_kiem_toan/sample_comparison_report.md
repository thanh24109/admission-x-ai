# BÁO CÁO ĐỐI SOÁT VÀ ĐÁNH GIÁ CHẤT LƯỢNG MẪU OCR (TASK 2.2.1 FIX)

- **Mã tài liệu:** `doc_f6203660a494`
- **Tệp nguồn:** `17_7340302_Kiem_toan.pdf`
- **Mã ngành đào tạo:** `7340302`
- **Động cơ OCR:** `rapidocr (v3.10.0)`
- **Mô hình nhận diện:** `vi_v6_medium_rec_run5b.onnx (medium_vi)`
- **Checkpoint SHA-256:** `2297ec45ea875187ef6c3b06e266843817fc3976e842889d658115a8de899f86`
- **Từ điển nhận diện:** `data\models\ocr\vi_charset_v6.txt (SHA-256: 5d801bf60472c4c1b184b6b6843aa2c754d8daf1429247e07658ee0bd79ab448)`
- **Mô hình phát hiện:** `PP-OCRv6_det_small.onnx (SHA-256: 090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f)`
- **Backend suy luận:** `onnxruntime (CPUExecutionProvider)`
- **Số luồng CPU:** `intra_op=2, inter_op=1`

---

## 1. TỔNG QUAN NĂM TRANG MẪU ĐƯỢC ĐỐI SOÁT (POC PAGES OVERVIEW)

| Trang (1-based) | Trọng Tâm Nội Dung | Vùng OCR Nhận Diện | Số Ký Tự | Số Bảng | Thời Gian (ms) | Cache | Peak RAM (MB) |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Trang 02** | Thông tin chung chương trình đào tạo (Mục tiêu, đối tượng, thời gian) | 53 | 1942 | 1 | 20472.3 ms | Miss | 238.5 |
| **Trang 03** | Đoạn văn và cấu trúc tài liệu (Quy định đào tạo, văn bằng, thang điểm) | 88 | 2378 | 2 | 25796.0 ms | Miss | 274.4 |
| **Trang 07** | Ma trận chuẩn đầu ra và ma trận học phần (Bảng ma trận phức tạp) | 199 | 1259 | 1 | 30061.1 ms | Miss | 302.1 |
| **Trang 10** | Cơ cấu chương trình đào tạo (Phục hồi hàng/cột khối kiến thức) | 327 | 1666 | 1 | 48147.0 ms | Miss | 326.7 |
| **Trang 11** | Danh mục học phần và số tín chỉ (Mã học phần, số tín chỉ, căn lề ô) | 306 | 1603 | 1 | 46493.6 ms | Miss | 352.5 |

---

## 2. KẾT QUẢ ĐỐI SOÁT NGUYÊN BẢN VS KẾT QUẢ OCR (SIDE-BY-SIDE COMPARISON)

### Trang 02: Thông tin chung chương trình đào tạo (Mục tiêu, đối tượng, thời gian)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_002/`
- **Trích đoạn văn bản OCR thực tế:**
```text
Phụ Iục
OỎH IÝI ỎI HNỊII OÝI OYO HNỊII ĐNOAHO YI ỌI NYI
Ngành Kiểm toán
Mã ngành 7340302
(Ban hành kèm theo Quyết định số 1625QĐ-ĐHĐL, ngàyới tháng 8 năm 2023
Của Trường Đại học Điện Iực)
1. Thông tin về chương trình đào tạo
Chương trình đào tạo:
Tên tiếng Việt:
Kiểm toán
Tên tiếng Anh:
Auditing
Mã ngành đào tạo:
7340302
Trình độ đào tạo:
Đại học
Thời gian đào tạo:
4năm
Tên văn bằng Sau tốt nghiệp...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p2_1)
- **Cảnh báo chất lượng:** Table contour detected, but cell segmentation was inconclusive or sparse.

### Trang 03: Đoạn văn và cấu trúc tài liệu (Quy định đào tạo, văn bằng, thang điểm)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_003/`
- **Trích đoạn văn bản OCR thực tế:**
```text
2
PLOS
Nội dung chuấn đầu ra
Phân tích và đánh giá được kiến thức cơ sở ngành, kiến thức ngành, kiến thức
chuyên ngành, chuyên sâu và các công cụ hiện đại của tĩnh vực kế toán, kiểm
PLO2
toán, kiểm soát, quản trị doanh nghiệp để giải quyết các vấn đề kỹ thuật 1iên
quan đến công việc của ngành kiểm toán:
Kỹ năng
Thế hiện tư duy phản biện, tư duy hệ thống, đổi mới sáng tạo, tính thần khởi
PLO3
nghiệ...
```
- **Tình trạng bảng biểu:** Phục hồi 2 bảng (tbl_doc_f6203660a494_p3_1, tbl_doc_f6203660a494_p3_2)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

### Trang 07: Ma trận chuẩn đầu ra và ma trận học phần (Bảng ma trận phức tạp)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_007/`
- **Trích đoạn văn bản OCR thực tế:**
```text
7
CHUẤN ĐÀU RA (PLO)
Ghi
TT
Nội dung kiến thức/tên học phần
Mã HP
TC
1
2
3
4
5
6
chú
1.1.5
Nguyên 1ý kế toán
001838
3
3
2
2
2
1.1.6
Quản lý tài chính
002208
3
3
2
2
T.2
Kiến thức cơ sở ngành tự chọn (chọn 2 TC
2
1.2.1
Phương pháp tối ưu trong kinh tế
004723
2
2
2
2
2
1.2.2
Kinh doanh và Công nghệ (BT-ACCA Diploma)
004764
2
2
2
3
2
2
1.2.3
Lập trình Python
003881
2
2
2
2
2
2
1.2.4
Ghi chép nghiệp v...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p7_1)
- **Cảnh báo chất lượng:** 4 text regions have low confidence (< 0.60).

### Trang 10: Cơ cấu chương trình đào tạo (Phục hồi hàng/cột khối kiến thức)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_010/`
- **Trích đoạn văn bản OCR thực tế:**
```text
10
12. Kế hoạch đào tạo dự kiến theo từng kỳ
MH
Khối
Quy
TT
Học
Mã HP
Tên Học phần
TC
LT
TH
tiên
kiến
Hình thức
Độn
Khoa QL
Ật
1ọÀNH
thức
thi
uộp
Ị
1
003923
Triết học Mác Lênin
3
45
Q
Không
GDĐC
Tiếu Iuận
2
KHCT
2
2
003925
Kinh tế Chính trị Mác Lênin
2
30
0
003923
GDĐC
Tiếu Iuận
2
KHCT
3
3
003926
Chủ nghĩa Xã hội khoa học
2
30
0
003925
GDĐC
Tiếu Iuận
2
KHCT
4
4
003505
Tư tưởng Hồ Chí Minh
2
30
0
0...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p10_1)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

### Trang 11: Danh mục học phần và số tín chỉ (Mã học phần, số tín chỉ, căn lề ô)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_011/`
- **Trích đoạn văn bản OCR thực tế:**
```text
11
MH
Khối
Quy
TT
Học
Ật
Mã HP
Tên Học phần
TC
LT
TH
tiên
Kiến
Hình thức
thi
sộn
Khoa QL
1ọẢNh
thức
điểm
Tịn học ứng dụng và hệ thống thông tin
27
6
004869
kế toán
4
30
60
001838
Ngành
Thực hành
2
KTQL
28
4
003216
Tiếng Anh chuyên ngành Kiếm toán
3
45
0
003144
Ngành
Tự luận
2
KTOL
29
6
004695
Phân tích kinh doanh
3
30
30
001023
Ngành
Tự luận
2
KTOL
30
5
004868
Thuế và thực hành
4
45
30
001838
Ngàn...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p11_1)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

---

## 3. PHÂN TÍCH TỶ LỆ CHÍNH XÁC KÝ TỰ TIẾNG VIỆT (VIETNAMESE ACCURACY ANALYSIS)

- **Kết quả đo kiểm đối soát chuẩn (Ground Truth Benchmark):**
  - **Tổng số mẫu đối soát:** 36 mẫu.
  - **Khớp tuyệt đối (Exact Match):** 27/36 (75.0%).
  - **Character Error Rate (CER):** 1.85%.
  - **Word Error Rate (WER):** 7.39%.
  - **Lỗi dấu thanh tiếng Việt (Accent Errors):** 3 lỗi.

---

## 4. KẾT QUẢ PHÁT HIỆN VÀ PHỤC HỒI BẢNG BIỂU (TABLE RECOVERY FINDINGS)

- Thuật toán hình thái học (Morphological Lines Detection) với OpenCV nhận diện viền kẻ ngang/dọc.
- **Quy tắc kiểm định chặt chẽ (Hardened Verification):**
  - Hệ thống **KHÔNG BAO GIỜ tự động gán nhãn `VERIFIED`** dựa thuần túy trên điểm confidence OCR.
  - Các ô trống hoặc thiếu đường kẻ không được gán confidence giả tạo `1.0` (phải là `null`).
  - Tất cả bảng tự động sinh ra đều duy trì cờ `UNREVIEWED` hoặc `NEEDS_TABLE_REVIEW` để chờ người kiểm định.
  - Toàn bộ vùng chữ OCR thô bên trong bảng được bảo toàn nguyên vẹn trong provenance và dữ liệu thô, không bị xóa bỏ.

---

## 5. HIỆU NĂNG TÍNH TOÁN VÀ SỬ DỤNG BỘ NHỚ (PERFORMANCE & RAM METRICS)

- **Môi trường đo kiểm:** Intel Core i7-10510U (4C/8T), 16 GB RAM, Windows host, ONNX Runtime CPU.
- **Thời gian xử lý trung bình mỗi trang:** ~34194.0 ms / trang (chạy lạnh).
- **Mức chiếm dụng RAM đỉnh (Peak RSS):** 352.5 MB.

---

## 6. KẾT LUẬN VÀ PHÁN QUYẾT SẴN SÀNG (READINESS VERDICT)

### PHÁN QUYẾT: **READY_FOR_REVIEW**

**Các lý do kỹ thuật chi tiết:**
- Mô hình đạt độ chính xác cao: CER=1.85% (<=5%), WER=7.39% (<=10%).
- Bộ từ điển hỗ trợ 100% tiếng Việt có dấu NFC, tỷ lệ khớp chính xác 75.0%.
- Dữ liệu OCR thô được bảo tồn toàn vẹn (CanonicalPage.raw_ocr_regions) độc lập với cấu trúc bảng.
- Bảng biểu tự động được đánh dấu NEEDS_TABLE_REVIEW, không tự ý cấp quyền VERIFIED.

**Khuyến nghị cho Giai đoạn tiếp theo:**
1. Project Owner thẩm định trực tiếp các tệp mẫu tại `data/processed/ocr/samples/7340302_kiem_toan/`.
2. Không chạy toàn bộ 38 tệp PDF cho đến khi có phê duyệt chính thức từ Project Owner.
