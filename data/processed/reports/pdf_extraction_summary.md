# Báo Cáo Trích Xuất Dữ Liệu PDF & Cấu Trúc Bảng Biểu (Task 2.2)

- **Thời gian trích xuất (UTC):** `2026-10-18T06:53:35.981260+00:00`
- **Trạng thái trích xuất:** `ĐẠT (CLEAN)`
- **Tổng thời gian thực thi:** `1.59 giây`

## 1. Đối Soát Tổng Thể (Extraction Counts & Coverage)

| Chỉ Số | Giá Trị Thực Tế | Tỷ Lệ / Chi Tiết |
|---|:---:|---|
| **Tổng tài liệu PDF ứng viên** | 38 | 100% kho tài liệu CTĐT |
| **Tài liệu trích xuất kỹ thuật số (EXTRACTED)** | 1 | Tài liệu có văn bản số |
| **Tài liệu dạng ảnh/bản quét (REQUIRES_OCR_REVIEW)** | 37 | Toàn bộ các trang là bản quét cần OCR |
| **Tài liệu trích xuất một phần (PARTIAL)** | 0 | Tài liệu lai (hybrid) |
| **Tài liệu thất bại (FAILED)** | 0 | 0 tệp lỗi cú pháp / hỏng |
| **Tài liệu bị bỏ qua (SKIPPED)** | 0 | 0 tệp vi phạm bảo mật / hash |
| **Tổng số trang PDF quan sát** | 687 | Mẫu số toàn bộ các trang |
| **Số trang trích xuất kỹ thuật số** | 12 | Tỷ lệ: 1.75% |
| **Số trang dạng ảnh quét (OCR Review)** | 675 | Trang chỉ có ảnh bản quét |
| **Số trang rỗng (EMPTY)** | 0 | Không có chữ và không có ảnh |
| **Tổng khối văn bản trích xuất (Text Blocks)** | 25 | Khối văn bản kèm tọa độ |
| **Tổng bảng biểu trích xuất (Tables)** | 0 | Bảng có cấu trúc ô và hàng |
| **Số bảng có cảnh báo (Warnings)** | 0 | Cảnh báo chất lượng bảng |
| **Lỗi toàn vẹn / SHA-256 (Integrity Failures)** | 0 | Khớp băm 100% |

## 2. Nhận Định Kỹ Thuật Về Kho Tài Liệu Thực Tế

1. **Đặc thù tài liệu EPU:** Qua kiểm tra toàn diện 38 tệp PDF trong kho dữ liệu, có **37 tệp PDF** là các bản quyết định ban hành CTĐT đã được quét (scan) kèm chữ ký và con dấu đỏ (mỗi trang là một hình ảnh đơn, không chứa lớp văn bản số).
2. **Phân định rõ ranh giới xử lý (No Hallucination):** Hệ thống không bịa đặt nội dung và tuân thủ nguyên tắc không gọi dịch vụ OCR bên ngoài khi chưa được phê duyệt. Toàn bộ 675 trang quét được gắn cờ `REQUIRES_OCR_REVIEW` để chuyển tiếp sang quy trình thẩm định chuyên gia tại Task 2.4.
3. **Tài liệu có lớp văn bản số:** Tệp `06_7510605_Logistic_va_quan_ly_chuoi_cung_ung.pdf` gồm 12 trang văn bản số đã được bóc tách thành công toàn bộ các khối văn bản, bảo toàn nguyên vẹn tiếng Việt có dấu.

## 3. Sổ Đăng Ký Vấn Đề Chất Lượng Dữ Liệu (Issues Ledger)

- **Tổng số vấn đề ghi nhận:** `37`
  - **P0 (Critical - Nguy cấp):** `0`
  - **P1 (Important - Quan trọng):** `0`
  - **P2 (Non-blocking - Khuyến nghị / Cần OCR):** `37`
  - **P3 (Cosmetic - Định dạng):** `0`

### Danh sách các vấn đề tiêu biểu:

| Mã Issue | Mức Độ | Loại Vấn Đề | Tệp Bị Ảnh Hưởng | Mô Tả | Khuyến Nghị |
|---|:---:|---|---|---|---|
| `EXT-0001` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\31_7510402_Cong_nghe_vat_lieu.pdf` | All 10 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0002` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\32_7510407_Cong_nghe_ky_thuat_hat_nhan.pdf` | All 21 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0003` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\22_7480106_Ky_thuat_may_tinh.pdf` | All 27 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0004` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\26_7340205_Cong_nghe_tai_chinh.pdf` | All 57 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0005` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\12_7510203_Cong_nghe_ky_thuat_co_dien_tu.pdf` | All 57 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0006` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\07_7510303_Cong_nghe_ky_thuat_dieu_khien_va_tu_dong_hoa.pdf` | All 27 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0007` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\21_7460108_Khoa_hoc_du_lieu.pdf` | All 18 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0008` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\33_7340120_Kinh_doanh_quoc_te.pdf` | All 5 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0009` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\38_7580302_Quan_ly_xay_dung.pdf` | All 6 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0010` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\15_7340201_Tai_chinh_ngan_hang.pdf` | All 14 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0011` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\13_7510102_Cong_nghe_ky_thuat_cong_trinh_xay_dung.pdf` | All 25 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0012` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\05_7510602_Quan_ly_nang_luong.pdf` | All 14 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0013` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\27_7480107_Tri_tue_nhan_tao.pdf` | All 24 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0014` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\02_7520115_Ky_thuat_Nhiet.pdf` | All 18 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0015` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\03_7510403_Cong_nghe_ky_thuat_Nang_luong.pdf` | All 12 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0016` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\10_7510406_Cong_nghe_ky_thuat_moi_truong.pdf` | All 14 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0017` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\29_7380107_Luat_kinh_te.pdf` | All 15 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0018` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\01_7510301_Cong_nghe_ky_thuat_dien_dien_tu.pdf` | All 31 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0019` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\35_7520117_Ky_thuat_cong_nghiep.pdf` | All 6 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0020` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\09_7480201_Cong_nghe_thong_tin.pdf` | All 28 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0021` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\25_7340115_Marketing.pdf` | All 14 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0022` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\23_7510205_Cong_nghe_ky_thuat_o_to.pdf` | All 15 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0023` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\18_7340122_Thuong_mai_dien_tu.pdf` | All 13 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0024` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\24_7810201_Quan_tri_khach_san.pdf` | All 15 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0025` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\34_7480102_Mang_may_tinh_va_truyen_thong_du_lieu.pdf` | All 6 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0026` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\19_7810103_Quan_tri_dich_vu_du_lich_va_lu_hanh.pdf` | All 10 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0027` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\20_7520107_Ky_thuat_Robot.pdf` | All 24 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0028` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\08_7510302_Cong_nghe_ky_thuat_Dien_tu_Vien_thong.pdf` | All 35 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0029` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\30_7220201_Ngon_ngu_Anh.pdf` | All 22 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0030` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\16_7340301_Ke_toan.pdf` | All 14 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0031` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\37_7520401_Vat_ly_ky_thuat.pdf` | All 6 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0032` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\36_7520118_Ky_thuat_he_thong_cong_nghiep.pdf` | All 6 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0033` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\04_7510601_Quan_ly_cong_nghiep.pdf` | All 13 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0034` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\17_7340302_Kiem_toan.pdf` | All 12 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0035` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\11_7510201_Cong_nghe_ky_thuat_co_khi.pdf` | All 16 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0036` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\14_7340101_Quan_tri_kinh_doanh.pdf` | All 15 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |
| `EXT-0037` | **P2** | `REQUIRES_OCR_REVIEW` | `E:\admission-x-ai\data\crawled\raw\pdf\28_7460117_Toan_tin.pdf` | All 10 pages are scanned images with zero extractable digital text | Flag for future OCR processing in Task 2.4 / Phase 2 review |

---
*Báo cáo được tạo tự động bởi `app.ai.rag.extraction` — Tuân thủ tuyệt đối quy tắc bảo toàn nguồn gốc và phân định ranh giới xác thực.*
