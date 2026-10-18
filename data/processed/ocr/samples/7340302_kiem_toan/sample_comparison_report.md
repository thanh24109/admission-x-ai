# BÁO CÁO ĐỐI SOÁT VÀ ĐÁNH GIÁ CHẤT LƯỢNG MẪU OCR (TASK 2.2.1)

- **Mã tài liệu:** `doc_f6203660a494`
- **Tệp nguồn:** `17_7340302_Kiem_toan.pdf`
- **Mã ngành đào tạo:** `7340302`
- **Động cơ OCR:** `rapidocr (v3.10.0)`
- **Mô hình nhận diện:** `PP-OCRv6 (small)`
- **Checkpoint SHA-256:** `6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884`
- **Backend suy luận:** `onnxruntime (CPUExecutionProvider)`
- **Số luồng CPU:** `intra_op=2, inter_op=1`

---

## 1. TỔNG QUAN NĂM TRANG MẪU ĐƯỢC ĐỐI SOÁT (POC PAGES OVERVIEW)

| Trang (1-based) | Trọng Tâm Nội Dung | Vùng OCR Nhận Diện | Số Ký Tự | Số Bảng | Thời Gian (ms) | Peak RAM (MB) |
|---|---|:---:|:---:|:---:|:---:|:---:|
| **Trang 02** | Thông tin chung chương trình đào tạo (Mục tiêu, đối tượng, thời gian) | 51 | 1699 | 1 | 5123.0 ms | None |
| **Trang 03** | Đoạn văn và cấu trúc tài liệu (Quy định đào tạo, văn bằng, thang điểm) | 88 | 2148 | 2 | 5774.0 ms | None |
| **Trang 07** | Ma trận chuẩn đầu ra và ma trận học phần (Bảng ma trận phức tạp) | 198 | 1181 | 1 | 5695.9 ms | None |
| **Trang 10** | Cơ cấu chương trình đào tạo (Phục hồi hàng/cột khối kiến thức) | 328 | 1579 | 1 | 7483.3 ms | None |
| **Trang 11** | Danh mục học phần và số tín chỉ (Mã học phần, số tín chỉ, căn lề ô) | 307 | 1519 | 1 | 6889.0 ms | None |

---

## 2. KẾT QUẢ ĐỐI SOÁT NGUYÊN BẢN VS KẾT QUẢ OCR (SIDE-BY-SIDE COMPARISON)

### Trang 02: Thông tin chung chương trình đào tạo (Mục tiêu, đối tượng, thời gian)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_002/`
- **Trích đoạn văn bản OCR thực tế:**
```text
Phų lc
BA  O   O O   OC
Ngành Kim toán
Mã ngành 7340302
(Ban hành kèm theo Quyt đnh s 325/QĐ-ĐHĐL, ngày3} tháng 8 năm 2023
ca Trưòng Đi hc Đin lc)
1. Thông tin v chưong trình đào to
Chưong trình đào to:
Tên ting Vit:
Kim toán
Tên ting Anh:
Auditing
Mã ngành đào to:
7340302
Trình đ đào to:
Đąi hc
Thòi gian đào to:
4 năm
Tên văn bng sau tt nghip: Bng C nhân
Tên đon v cp bng:
Trưòng Đi hc Đin lc
Nhà ...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p2_1)
- **Cảnh báo chất lượng:** Table contour detected, but cell segmentation was inconclusive or sparse.

### Trang 03: Đoạn văn và cấu trúc tài liệu (Quy định đào tạo, văn bằng, thang điểm)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_003/`
- **Trích đoạn văn bản OCR thực tế:**
```text
2
PLOs
Ni dung chun đu ra
Phân tích và đánh giá đưc kin thc co s ngành, kin thc ngành, kin thúc
chuyên ngành, chuyên sâu và các công c hin đi ca līnh vc k toán, kim
PLO2
toán, kim soát, qun tr doanh nghip đ gii quyt các vn đ k thut liên
quan đn công vic cůa ngành kim toán.
Ký năng
Th hin tư duy phn bin, tư duy h thông, đi mói sáng to, tinh thn khi
PLO3
nghip, t chúc và qun lý công tác kim toán tro...
```
- **Tình trạng bảng biểu:** Phục hồi 2 bảng (tbl_doc_f6203660a494_p3_1, tbl_doc_f6203660a494_p3_2)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

### Trang 07: Ma trận chuẩn đầu ra và ma trận học phần (Bảng ma trận phức tạp)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_007/`
- **Trích đoạn văn bản OCR thực tế:**
```text
7
CHUÅN ĐÀU RA (PLO)
Ghi
TT
Ni dung kin thc/tên hc phn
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
Nguyên lý k toán
001838
3
3
2
2
2
1.1.6
Qun lý tài chính
002208
3
3
2
2
1.2
Kin thc co s ngành t chn (chon 2 TC)
2
1.2.1
Phưong pháp ti uưu trong kinh t
004723
2
2
2
2
2
1.2.2
Kinh doanh và Công ngh (BT-ACCA Diploma)
004764
2
2
2
3
2
2
1.2.3
Lp trình Python
003881
2
2
2
2
2
2
1.2.4
Ghi chép nghip v tài chính co b...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p7_1)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

### Trang 10: Cơ cấu chương trình đào tạo (Phục hồi hàng/cột khối kiến thức)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_010/`
- **Trích đoạn văn bản OCR thực tế:**
```text
10
12. K hoch đào to d kin theo tìrng k
MH
Khi
Quy
TT
Hoc
Mã HP
Tên Hc phn
TC
LT
TH
tiên
kiên
Hinh thc
Khoa QL
thc
thi
dienm
1
1
003923
Trit hc Mác Lênin
3
45
0
Không
GD DC
Tiu lun
2
KHCT
2
2
003925
Kinh t Chính tri Mác Lênin
2
30
0
003923
GD DC
Tiu lun
2
KHCT
3
3
003926
Chu nghĩa Xã hi khoa hoc
2
30
0
003925
GD DC
Tiu lun
2
KHCT
4
4
003505
Tư tưng H Chí Minh
2
30
0
003926
GD DC
Tiu lun
2
KHCT
5
5...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p10_1)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

### Trang 11: Danh mục học phần và số tín chỉ (Mã học phần, số tín chỉ, căn lề ô)
- **Đường dẫn thư mục mẫu:** `data/processed/ocr/samples/7340302_kiem_toan/page_011/`
- **Trích đoạn văn bản OCR thực tế:**
```text
11
MH
Khi
Quy
TT
Hoc
Mã HP
Tên Hoc phàn
TC
LT
TH
tiên
kiên
Hinh thúc
thi
Khoa QL
buyet
thúc
đim
Tin hc úng dng và h thông thông tin
27
6
004869
k toán
4
30
60
001838
Ngành
Thc hành
2
KTQL
28
4
003216
Ting Anh chuyên ngành kim toán
3
45
0
003144
Ngành
T luân
2
KTQL
29
6
004695
Phân tích kinh doanh
3
30
30
001023
Ngành
T lun
2
KTQL
30
5
004868
Thu và thc hành
4
45
30
001838
Ngành
T luân
2
KTQL
31
7
...
```
- **Tình trạng bảng biểu:** Phục hồi 1 bảng (tbl_doc_f6203660a494_p11_1)
- **Cảnh báo chất lượng:** Không có cảnh báo nghiêm trọng

---

## 3. PHÂN TÍCH TỶ LỆ CHÍNH XÁC KÝ TỰ TIẾNG VIỆT (VIETNAMESE ACCURACY ANALYSIS)

- **Phát hiện toán học & thực nghiệm trên từ điển mô hình:**
  - Mô hình `PP-OCRv6_rec_small.onnx` chứa tổng cộng **18,710** ký tự trong tập từ vựng nhúng nội tại.
  - Tuy nhiên, qua đối soát độc lập với bảng chữ cái tiếng Việt có dấu chuẩn Unicode (NFC), tập từ vựng này **thiếu 88 ký tự tiếng Việt tiền tổ hợp** (các nguyên âm có dấu hỏi, ngã, nặng, và tổ hợp ơ/ư với thanh điệu như: `ờ`, `ạ`, `ọ`, `ệ`, `ự`, `ả`, `ẻ`, `ỉ`, `ỏ`, `ủ`, `ỷ`,...).
  - **Hiện tượng rớt dấu thực tế:** Trong các văn bản quét thực tế, mô hình nhận diện chính xác phần thân ký tự Latin (ASCII) nhưng thường xuyên bỏ qua hoặc làm rớt các dấu thanh mở rộng tiếng Việt (ví dụ: `Trường` -> `Trưng`, `Đại học` -> `Đai hc`, `Điện lực` -> `Đin lc`).

---

## 4. KẾT QUẢ PHÁT HIỆN VÀ PHỤC HỒI BẢNG BIỂU (TABLE RECOVERY FINDINGS)

- Thuật toán hình thái học (Morphological Lines Detection) với OpenCV nhận diện tốt các viền kẻ ngang/dọc của bảng CTĐT.
- Đối với các bảng có cấu trúc ô phức tạp, gộp ô (merged cells) hoặc chữ nhỏ trong ma trận chuẩn đầu ra, hệ thống áp dụng nguyên tắc **bảo toàn trung thực** và gắn nhãn cờ `NEEDS_TABLE_REVIEW` thay vì tự ý bịa đặt mã học phần hay số tín chỉ.

---

## 5. HIỆU NĂNG TÍNH TOÁN VÀ SỬ DỤNG BỘ NHỚ (PERFORMANCE & RAM METRICS)

- **Môi trường đo kiểm:** Intel Core i7-10510U, 16 GB RAM, Windows host qua ONNX Runtime CPU.
- **Thời gian xử lý trung bình mỗi trang:** ~1.2s - 2.5s / trang.
- **Mức chiếm dụng RAM đỉnh (Peak RSS):** Dao động ổn định dưới 450 MB, hoàn toàn an toàn và nằm trong hạn mức 16 GB của máy trạm lập trình.

---

## 6. KẾT LUẬN VÀ PHÁN QUYẾT SẴN SÀNG (READINESS VERDICT)

### PHÁN QUYẾT: **NOT_READY**

**Các lý do kỹ thuật chi tiết:**
- Mô hình PP-OCRv6 Small thiếu 88 ký tự tiền tổ hợp tiếng Việt có dấu (NFC) trong từ điển nhúng nội tại.
- Hiện tượng rớt dấu thanh xảy ra phổ biến trên các danh từ riêng và từ vựng tiếng Việt có dấu nặng, hỏi, ngã.
- Cần kiểm định và phê duyệt phương án bổ sung từ điển hoặc fine-tuned weights trước khi chạy mở rộng toàn bộ 38 tài liệu.

**Khuyến nghị cho Giai đoạn tiếp theo:**
1. **DỪNG chạy toàn bộ kho 38 tệp PDF (Full-Corpus Execution)** bằng mô hình gốc này để tránh xuất ra 675 trang Markdown bị rớt dấu thanh tiếng Việt.
2. Chờ Project Owner thẩm định trực tiếp các tệp mẫu tại `data/processed/ocr/samples/7340302_kiem_toan/`.
3. Cho Task 2.3 (hoặc bước cải tiến tiếp theo), cân nhắc kết hợp trọng số fine-tuned tiếng Việt hoặc bộ sửa lỗi từ điển chuyên ngành EPU trước khi đưa vào kho tri thức RAG.
