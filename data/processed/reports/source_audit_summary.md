# Báo Cáo Kiểm Toán Nguồn Dữ Liệu & Danh Mục Tài Liệu (Task 2.1)

- **Thời gian kiểm toán (UTC):** `2026-10-18T05:05:28.932752+00:00`
- **Thư mục đầu vào:** `data\crawled`
- **Thư mục kết quả:** `data\processed`
- **Trạng thái kiểm toán:** `CÓ VẤN ĐỀ CẦN XỬ LÝ (ISSUES FOUND)`

## 1. Đối Soát Số Lượng (Reported vs Observed vs Verified)

| Chỉ Số | Báo Cáo Ban Đầu | Thực Tế Quan Sát | Xác Thực Tính Toàn Vẹn |
|---|:---:|:---:|:---:|
| URL Thu Thập (Manifest) | 39 | 39 | - |
| Tệp Trên Ổ Đĩa (Disk) | 39 | 39 | 39 |
| Ngành Đào Tạo (Programs) | 38 | 38 | 38 |
| Tài Liệu Nguồn (Documents) | - | 39 | 38 khớp hash |
| Khế Ước Ánh Xạ (Mappings) | 38 | 38 | 38 ứng viên |

## 2. Kết Quả Kiểm Tra Tính Toàn Vẹn Băm (SHA-256)

- **Số tệp khớp hash manifest hoàn toàn:** `38`
- **Số tệp lệch hash (Hash Mismatch):** `1`
- **Số tệp thiếu (Missing Files):** `0`
- **Số tệp hỏng / sai định dạng (Corrupt / Invalid):** `0`

## 3. Sổ Đăng Ký Vấn Đề Chất Lượng Dữ Liệu (Issues Ledger)

- **Tổng số vấn đề ghi nhận:** `39`
  - **P0 (Critical - Nguy cấp):** `0`
  - **P1 (Important - Quan trọng):** `1`
  - **P2 (Non-blocking - Khuyến nghị):** `38`
  - **P3 (Cosmetic - Tài liệu/Định dạng):** `0`

### Danh sách vấn đề chi tiết:

| Mã Issue | Mức Độ | Loại Vấn Đề | Nguồn Bị Ảnh Hưởng | Mô Tả | Khuyến Nghị |
|---|:---:|---|---|---|---|
| `ISS-0001` | **P1** | `HASH_MISMATCH` | `https://epu.edu.vn/page/dai-hoc` | SHA-256 hash mismatch: disk=dfcf07018f84d449... manifest=098283ab74ed1710... | Investigate if the file was modified, truncated, or replaced during/after download. |
| `ISS-0002` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/5_%20CNKT%20Dien%2C%20Dien%20tu.pdf` | Document doc_a723fa4b5459 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0003` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/12_%20Ky%20thuat%20nhiet.pdf` | Document doc_781dab12601a has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0004` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/8_%20CNKT%20Nang%20luong.pdf` | Document doc_80822b44067c has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0005` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/14_%20Quan%20ly%20cong%20nghiep.pdf` | Document doc_ef0469f8c0a0 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0006` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/15_%20Quan%20ly%20nang%20luong.pdf` | Document doc_732cffe1ddab has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0007` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/13_%20Logistics%20va%20QL%20chuoi%20cung%20ung.pdf` | Document doc_135efc01c7a6 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0008` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/6_%20CNKT%20Dieu%20khien_Tu%20dong%20hoa.pdf` | Document doc_4778caf86a03 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0009` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/4_%20CNKT%20Dien%20tu%20-%20Vien%20thong.pdf` | Document doc_def4022807c2 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0010` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/9_%20Cong%20nghe%20thong%20tin.pdf` | Document doc_b3b2d7919fc1 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0011` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/7_%20CNKT%20Moi%20truong.pdf` | Document doc_8adb10079912 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0012` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/3_%20CNKT%20Co%20khi.pdf` | Document doc_f88b234c0f82 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0013` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao2024/1684-QD%20ban%20hanh%20Ban%20mo%20ta%20CTDT%20DH%20nganh%20CNKTCDT-đã%20nén.pdf` | Document doc_32b1d88cc171 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0014` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/1_%20CNKT%20Cong%20trinh%20Xay%20dung.pdf` | Document doc_7173a2a8cc14 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0015` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/16_%20Quan%20tri%20kinh%20doanh.pdf` | Document doc_f8f158e2f623 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0016` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/17_%20Tai%20chinh%20Ngan%20hang.pdf` | Document doc_6dac675c9841 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0017` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/10_%20Ke%20toan.pdf` | Document doc_e32e309f3aca has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0018` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/11_%20Kiem%20toan.pdf` | Document doc_f6203660a494 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0019` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/18_%20Thuong%20mai%20dien%20tu.pdf` | Document doc_baa8dd5becca has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0020` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/19_%20Quan%20tri%20dich%20vu_lu%20hanh.pdf` | Document doc_d487d00bc0a0 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0021` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/21_%20Ky%20thuat%20Robot.pdf` | Document doc_d8239577e612 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0022` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/22_%20Khoa%20hoc%20du%20lieu.pdf` | Document doc_51c9ae242d6a has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0023` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/23_%20Ky%20thuat%20may%20tinh.pdf` | Document doc_1b3dece123ad has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0024` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/24_%20CN%20ky%20thuat%20oto.pdf` | Document doc_b8bb0b4a89a7 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0025` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/25_%20Quan%20tri%20khach%20san.pdf` | Document doc_be4ef72c17dc has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0026` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/26_%20Marketing.pdf` | Document doc_b52efad1e84f has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0027` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://tuyensinh.epu.edu.vn/Uploads/files/nganhmoi_2025/415-QD%20ban%20hanh%20ban%20mo%20ta%20CTDT%20nganh%20CN%20tai%20chinh_0001_compressed.pdf` | Document doc_2c81c08783f5 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0028` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/30_%20Tri%20tue%20nhan%20tao.pdf` | Document doc_73a50a776455 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0029` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/29_%20Toan%20tin.pdf` | Document doc_f9c7822a22af has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0030` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/28_%20Luat%20kinh%20te.pdf` | Document doc_936798878264 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0031` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/31_%20Ngon%20ngu%20Anh.pdf` | Document doc_e2d0f6f77cde has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0032` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/32_%20CN%20vat%20lieu.pdf` | Document doc_11fce0c71a32 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0033` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/20_%20Cong%20nghe%20ky%20thuat%20hat%20nhan.pdf` | Document doc_12e5f8dc74a1 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0034` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/33_%20Kinh%20doanh%20quoc%20te.pdf` | Document doc_52e03401d704 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0035` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/34_%20Mang%20may%20tinh%20va%20truyen%20thong%20du%20lieu.pdf` | Document doc_c142a35eba9d has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0036` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/35_%20Ky%20thuat%20cong%20nghiep.pdf` | Document doc_b2c7a7633a9f has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0037` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/36_%20Ky%20thuat%20he%20thong%20cong%20nghiep.pdf` | Document doc_e75776ed6d95 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0038` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/37_%20Vat%20ly%20ky%20thuat.pdf` | Document doc_e37b656ea752 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |
| `ISS-0039` | **P2** | `UNKNOWN_EFFECTIVE_DATE` | `https://old.epu.edu.vn/Uploads/files/CTDaoTao_update2026/38_%20Quan%20ly%20xay%20dung.pdf` | Document doc_5b2274b09585 has no explicit effective_from or publication_date in metadata. | Retain date as unknown; do not guess cohort from filename. |

---
*Báo cáo được tạo tự động bởi `app.ai.rag.audit` tuân thủ nguyên tắc không bịa đặt và phân định rõ ranh giới xác thực.*
