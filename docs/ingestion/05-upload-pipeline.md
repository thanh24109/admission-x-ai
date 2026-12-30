# Luồng nạp tài liệu upload (làm lại theo kho văn bản EPU, 2026-12-29)

Tài liệu ADMIN tải lên giờ được đọc, làm sạch và cắt đoạn **giống hệt** cách crawldataepu đã làm
với 71 văn bản của kho EPU, để chatbot tìm và trích dẫn chúng như nhau. Thay cho phần duyệt hai
bước của `04-review-index-chat.md` (mục 1, 3 và 6 ở đó đã cũ).

## 1. Luồng

```
Tải lên → Trích xuất (trên máy) → Duyệt & đưa vào kho (1 màn hình) → Index → Chat
```

| Bước | Làm gì | Ở đâu |
|---|---|---|
| Đọc trang PDF | Lớp chữ dùng được (> 100 ký tự, tỉ lệ chữ có dấu tiếng Việt > 0,08) thì lấy luôn; không thì Tesseract OCR 300 dpi, `vie` (tessdata_fast) | `ai/ingestion/pdf.py`, `ocr.py` |
| Đọc ảnh | Chế độ `auto`: Tesseract; chế độ `vlm`: Gemini | `ai/ingestion/image.py` |
| Đọc DOCX | python-docx: đoạn văn và dòng bảng `a \| b` (không còn Docling) | `epu_chunks.docx_lines` |
| Làm sạch | Sửa lỗi chính tả OCR (`sua_chung`); trang OCR bỏ dòng mộc/chữ ký (`la_rac`) | `epu_text.py`, `epu_chunks.clean_page` |
| Gemini | Chỉ khi ADMIN chọn (`by_page` cho các trang khó, `vlm` cho ảnh) | `services/vlm_service.py` (không đổi) |
| Chuẩn hóa Markdown | Trang Gemini (và chỗ ADMIN gõ Markdown) đổi về dạng bộ cắt đoạn hiểu: tiêu đề `## Cha > Con` (văn bản có đánh số thì xếp cấp theo số I. → 1. → 2.4. → a), không theo số dấu `#`), dòng in đậm có số là tiêu đề con, tên văn bản ở đầu vào đoạn mở đầu, số trang bị bỏ; bỏ `**`, `- ` trước số, dòng kẻ bảng (`a \| b`). Trên trang Gemini, dòng có số nối tiếp đúng thứ tự cũng thành tiêu đề. Chữ OCR, lớp chữ, DOCX và trang kho EPU không đổi | `ai/ingestion/markdown_norm.py` |
| Cắt đoạn | Nhận dạng cấu trúc rồi cắt: `theo_dieu` (Chương/Điều), `theo_de_muc`, `theo_buoc`, `bieu_mau`, `tu_do`; giới hạn 1600 ký tự (2600 cho biểu mẫu) | `epu_chunks.build_chunks` |
| Index | Mỗi đoạn được giữ = 1 chunk, embed BGE-M3 | `services/index_service.py` |

Chế độ trích xuất: PDF `auto` hoặc `by_page`; DOCX `auto`; ảnh `auto` hoặc `vlm`. `parser_only`
cũ vẫn được nhận và chạy như `auto`. Không gửi gì ra ngoài trừ khi chọn Gemini, nên mặc định
không tốn phí.

Chữ của chunk (thứ được embed và tìm) có cùng dạng với kho EPU:

```
Quy chế đào tạo (số 1835/QĐ-ĐHĐL)
[Lưu ý hiệu lực: …]            ← chỉ khi có ghi chú
Chương II > Điều 9

<nội dung>
```

`chunk_key` = `<doc_code>#NNN` (ví dụ `qd-1835#007`); `doc_code` lấy từ số hiệu
(`1835/QĐ-ĐHĐL` → `qd-1835`, `ai/ingestion/document_info.py`).

## 2. Màn hình duyệt (tab "Duyệt & đưa vào kho", chỉ ADMIN sửa)

Ba cột cạnh nhau: **file gốc** (PDF tại trang, hoặc ảnh) · **chữ đã đọc** (sửa được) ·
**các đoạn** (xem trước ngay khi sửa, bỏ tick đoạn không cần). Bên dưới là **thông tin văn bản**:
loại, số hiệu, ngày ban hành, hiệu lực, ghi chú hiệu lực, khóa áp dụng (D18…), văn bản bị thay
thế; nút "Dùng gợi ý từ trang đầu" điền các ô trống từ số hiệu/ngày đọc được.

Bấm **Đưa vào kho** một lần là: lưu `reviewed.md`, lưu các đoạn (giữ/bỏ) vào `document_sections`,
lưu `curated.md`, ghi thông tin văn bản, đánh dấu văn bản bị thay thế, rồi xếp job index.
"Mở lại" đưa tài liệu đã vào kho về màn duyệt (xóa chunk, nhớ các đoạn đã bỏ).

**Văn bản bị thay thế:** các văn bản được chọn chuyển `validity = superseded`,
`superseded_by = <doc_code của văn bản này>` và không còn được chatbot tìm; bỏ chọn thì chúng về
lại `in_force`. `scripts/import_epu_corpus.py` giữ nguyên thay thế làm trên web khi nhập lại kho.

## 3. API (`api/routes/document_reviews.py`)

| Endpoint | Ai | Việc |
|---|---|---|
| `GET …/{id}/review` | ADMIN, cán bộ | Bản nháp, các đoạn, lịch sử, `info`, `supersedes` |
| `PUT …/{id}/review` | ADMIN | Lưu nháp chữ |
| `POST …/{id}/review/preview` | ADMIN | Chia đoạn thử (không lưu) + gợi ý thông tin |
| `POST …/{id}/review/publish` | ADMIN | Đưa vào kho (`markdown`, `excluded` = vị trí đoạn bỏ, `info`), 202 |
| `POST …/{id}/review/reject` | ADMIN | Từ chối (phải trích xuất lại) |
| `POST …/{id}/review/reopen` | ADMIN | Mở lại tài liệu đã vào kho |

Đã bỏ: `/review/approve`, `/sections`, `/curation/approve`, `/curation/reopen`. Mọi thay đổi mang
`version_id` (409 `version_changed`). Lỗi mới: 422 `invalid_document_info`, 409 `doc_code_taken`.
Cả `needs_extraction_review` và `needs_curation_review` đều tính là "chờ duyệt"; đưa vào kho
chuyển thẳng sang `curation_approved`.

## 4. Kiểm thử

- `tests/test_upload_chunking.py`: cắt đoạn theo từng dạng, làm sạch OCR, định dạng chunk, đoán số
  hiệu, và **so với kho thật**: cắt lại PDF trong `data/` phải ra đúng các chunk của
  `data/chunks.jsonl` (34/34 văn bản đọc từ OCR đã lưu khớp; bỏ qua khi không có `data/`).
- `tests/test_ingestion_router.py`: lớp chữ hay Tesseract, DOCX, ảnh, các chế độ.
- `tests/test_markdown_norm.py`: từng quy tắc chuẩn hóa Markdown, và bản Gemini kiểu "Tuyển sinh 2026" cắt thành đoạn sạch.
- Web: `apps/web/tests/review.test.ts`, `ingestion.test.ts`.
- `test_image_flow_live.py`, `test_extraction_live.py`, `test_vlm_live.py` đã sửa theo luồng mới
  nhưng cần `AUTH_TEST_DATABASE_URL` để chạy.

## 5. Phụ thuộc

`tesserocr` (wheel có sẵn Tesseract 5.5, không cần cài riêng) và file `vie.traineddata`
(tessdata_fast, Apache-2.0) trong `ai/ingestion/tessdata/`. Khoảng 4–6 giây mỗi trang scan.
