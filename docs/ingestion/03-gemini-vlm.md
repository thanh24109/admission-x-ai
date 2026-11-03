# Task 3: Gemini đọc trang scan, lớp chữ lỗi và ảnh

Tham chiếu: `docs/ADMISSION_X_AI_DOCUMENT_EXTRACTION_ARCHITECTURE.md` §3.1, §3.3, §7, §11.1 và §12 (Task 3); quyết định trong `docs/ingestion/01-audit.md` §6.

## 1. Luồng xử lý

```text
ADMIN bấm Trích xuất (chọn kiểu) ──> job extract (PyMuPDF / MarkItDown)
        │  trang ADMIN gửi Gemini → status needs_vlm
        ▼
version needs_vlm ──> job vlm (tự xếp hàng ngay sau extract)
        │  với mỗi trang needs_vlm hoặc failed:
        │    render PNG (PyMuPDF, VLM_RENDER_DPI) / ảnh JPG-PNG (thu nhỏ nếu > 3072 px)
        │    → Gemini (danh sách model, đổi model khi 429)
        │    → JSON khối → Markdown → ghi vào bản nháp + document_pages (ngay sau mỗi trang)
        ▼
version extracted + needs_extraction_review ──> ADMIN đối chiếu (HITL 1, Task 4)
```

- Gemini chỉ đọc những trang mà kiểu trích xuất đã gửi cho nó: Tự động gửi trang scan, trang có lớp chữ lỗi và ảnh; Chọn trang gửi các trang ADMIN nhập; Chỉ MarkItDown/PyMuPDF không gửi trang nào.
- Bước Gemini là một job riêng (`stage = vlm`, migration `0006_vlm_stage`), không nằm trong job `extract`. Nhờ vậy, khi mọi model hết hạn mức, job quay lại hàng đợi mà không phải trích xuất lại từ đầu.
- Kết quả được lưu sau từng trang. Job bị dừng giữa chừng (do quota, worker khởi động lại hoặc mất lease) sẽ chỉ đọc tiếp các trang còn `needs_vlm` hoặc `failed`.

## 2. Danh sách model động

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `GEMINI_API_KEY` | (trống) | Lấy tại Google AI Studio. Không có key thì job `vlm` dừng với mã `gemini_not_configured`, các trang vẫn chờ. |
| `GEMINI_VLM_MODELS` | `gemini-3.5-flash,gemini-3.8-flash,gemini-3.5-flash-lite` | Thứ tự ưu tiên của các model, đổi được tùy ý. |
| `GEMINI_TIMEOUT_SECONDS` | 180 | Thời gian chờ tối đa của một lần gọi. |
| `VLM_RENDER_DPI` | 200 | Độ phân giải khi chuyển trang PDF thành ảnh. |
| `VLM_MAX_REREADS_PER_PAGE` | 4 | Số vùng chữ mờ tối đa được cắt ra đọc lại trên mỗi trang. |

Worker chỉ đọc các biến này lúc khởi động, nên đổi `.env` xong phải khởi động lại worker. Danh sách model mà key gọi được xem tại Google AI Studio hoặc bằng `GET /v1beta/models`.

`app/ai/vlm/pool.py` (`ModelPool`) xử lý theo từng loại lỗi:

| Gemini trả về | Xử lý |
|---|---|
| 429 / `RESOURCE_EXHAUSTED` | Tạm bỏ qua model đó trong khoảng thời gian Gemini báo (`retryDelay`, mặc định 60 s) và chuyển sang model kế tiếp. Nhật ký ghi "model X hết hạn mức (429), chuyển model khác". |
| 404 | Tên model sai hoặc model đã ngừng cấp cho key (ví dụ `gemini-2.5-*` với key mới từ 11/2026): bỏ qua model trong 1 giờ. Nếu **mọi** model đều 404 thì job thất bại ngay với mã `gemini_models_unavailable`; cần sửa `GEMINI_VLM_MODELS`, vì chờ cũng không giải quyết được. |
| 5xx, hết thời gian chờ | Bỏ qua model trong 30 s. |
| Mọi model đều đang bị bỏ qua (hết hạn mức hoặc quá tải) | `RetryLater` (`gemini_busy`, nhật ký và banner ghi rõ lý do và giờ thử lại): job quay lại hàng đợi sau khoảng chờ ngắn nhất, không tính là một lần thất bại. |
| 401/403, `API_KEY_INVALID`, `FAILED_PRECONDITION` | Job thất bại với mã `gemini_auth`. Đổi model không giúp được vì lỗi nằm ở key. |
| 400 khác, bị chặn (safety), kết quả rỗng | Chỉ trang đó thất bại (`vlm_failed`), các trang khác vẫn đọc tiếp. |

Model nào đang bị bỏ qua được nhớ suốt thời gian worker chạy, áp dụng cho mọi trang và mọi job.

Gemini được gọi qua REST API (`generateContent`) bằng `httpx`, không dùng SDK `google-genai`. Lý do: SDK yêu cầu `websockets<17`, trong khi dự án đang dùng 17.2 cho uvicorn. Key được gửi trong header `x-goog-api-key`, không nằm trên URL hay trong log.

## 3. Đọc một trang (`app/ai/ingestion/vlm.py`)

1. **Lượt đọc cả trang.** Gemini trả JSON theo schema (`responseSchema`, `temperature 0`): danh sách khối theo đúng thứ tự đọc. Mỗi khối có `type` (heading, paragraph, list, table, other), `region` [x1, y1, x2, y2] tính theo tỉ lệ 0–1 (nếu Gemini trả theo thang 0–1000 thì hệ thống tự quy đổi) và cờ `unclear`. Trang nhiều cột và infographic được đọc theo từng khối, tiêu đề luôn đi liền nội dung của nó (§3.3).
2. **Lượt đọc lại vùng.** Khối có `unclear=true` và có `region` chiếm không quá nửa trang sẽ được cắt ra, phóng to (tối đa 3 lần, đến khoảng 1600 px) và gửi Gemini đọc riêng. Nếu đọc được, kết quả thay cho khối cũ; nếu không, giữ kết quả cũ kèm cảnh báo.
3. **Ghép Markdown.** Heading level 1–3 thành `##`–`####`, vì `#` dành cho tên tài liệu. Danh sách thành `- …`. Bảng thành bảng Markdown, xuống dòng trong ô thành `<br>`, ô gộp để trống.
4. **Không bịa nội dung.** Prompt yêu cầu chép đúng chữ, không tóm tắt, không sửa chính tả, chữ không đọc được thì ghi `[?]`. JSON đúng schema vẫn chỉ là bản nháp và phải qua ADMIN duyệt (§11.1).
5. **Mọi trường nội dung đều bắt buộc** trong schema (`text`, `items`, `rows`, `region`; khối không dùng trường nào thì để rỗng). Khi các trường này còn là tùy chọn, model flash chỉ trả khung khối mà không có chữ, ví dụ QĐ 543 v2 có trang 2, 7, 8 trống và trang 1, 5, 10 bị cắt ngắn.
6. **Kết quả sai cấu trúc** (JSON lỗi hoặc sai schema) thì hỏi lại 1 lần; vẫn sai thì trang thất bại với mã `vlm_bad_output`.

## 4. Cảnh báo, nguồn gốc và trạng thái

| Mã cảnh báo | Nhãn trên giao diện |
|---|---|
| `vlm_unclear_text` | Gemini có chỗ không đọc rõ ([?]) |
| `vlm_no_text` | Gemini không thấy chữ trên trang (trang bị bỏ qua) |
| `vlm_failed` | Gemini không đọc được trang (trang ở trạng thái `failed`) |
| `merged_cells`, `table_shape_irregular` | Bảng có ô gộp hoặc hàng thiếu ô: cần soát khi duyệt |

Trang do Gemini đọc được ghi `method = gemini` và `model` là model đã trả lời. Cảnh báo `unreadable_text_layer` vẫn được giữ để giải thích vì sao trang phải dùng Gemini.

Trạng thái phiên bản:
- Khi không còn trang nào chờ Gemini, phiên bản chuyển sang `extracted` + `needs_extraction_review`, kể cả khi có trang `failed`; trang lỗi vẫn hiện cảnh báo để ADMIN thấy.
- Nếu không trang nào đọc được, job thử lại theo backoff. Hết số lần thử thì phiên bản vẫn ở `needs_vlm`, kèm thông báo trong `processing_error`.
- Job `vlm` thất bại không bao giờ đặt phiên bản thành `extraction_failed`; trường hợp duy nhất là Gemini không thấy chữ trên bất kỳ trang nào (`empty_document`).

## 5. API và giao diện

- `POST /api/v1/knowledge-documents/{id}/vlm` (chỉ ADMIN): gửi lại cho Gemini các trang của phiên bản hiện tại đang `needs_vlm` hoặc `failed`, dùng sau khi đã điền key hoặc khi model hoạt động lại.
  - 409 `nothing_for_gemini`: không còn trang nào cần đọc, hoặc phiên bản đã được duyệt.
  - 409 `extraction_in_progress`: đang có job trích xuất hoặc job Gemini.
  - Khi có job Gemini đang chờ hoặc đang chạy, `extract` và `reprocess` cũng trả về 409 `extraction_in_progress`.
- Tab **Nội dung trích xuất**:
  - Banner tím báo "Gemini đang đọc", hoặc "Trang … chưa được Gemini đọc" kèm nút **Gửi Gemini đọc N trang** (chỉ ADMIN).
  - Bộ lọc "Chờ Gemini / lỗi".
  - Mỗi trang hiện huy hiệu `Gemini · <model>`.
- Tab **Xử lý & nhật ký**: job "Gemini đọc trang" ghi từng trang, các lần đổi model, các vùng được đọc lại và số giây chờ khi hết hạn mức. Nhật ký không chứa nội dung tài liệu.

## 6. Kiểm thử

- `apps/api/tests/test_vlm_unit.py` (không cần mạng, không cần DB): đổi model khi gặp 429, 404 hoặc timeout; dừng khi lỗi key; ánh xạ lỗi HTTP (`MockTransport`); ghép Markdown (heading, danh sách, bảng có ô gộp, `[?]`); quy đổi `region`; hỏi lại khi kết quả sai cấu trúc; cắt và đọc lại vùng chữ mờ.
- `apps/api/tests/test_vlm_live.py` (Postgres thật, Gemini giả): extract → job vlm → "flash" hết hạn mức thì chuyển sang "pro" → mọi model hết hạn mức thì job quay lại hàng đợi mà không mất trang 2 → chạy tiếp trang 3 → chờ duyệt. Ngoài ra kiểm tra trang lỗi được đánh dấu rồi gửi lại qua `POST /vlm`.
- `apps/api/tests/test_extraction_live.py`: khi không có `GEMINI_API_KEY`, job vlm thất bại với mã `gemini_not_configured` và tài liệu vẫn ở trạng thái `needs_vlm`.
- Chưa chạy với Gemini thật. Các bài kiểm tra theo §13 (QĐ 543, infographic học bổng) cần có `GEMINI_API_KEY` mới chạy được.

## 7. Chưa làm trong Task 3

- DOCX có bảng gộp phức tạp chưa được render để gửi Gemini (§3, dòng "DOCX nhiều bảng"); hiện chỉ đánh dấu cảnh báo `merged_cells`.
- `region` của từng khối chưa được lưu vào DB. Màn đối chiếu theo vùng sẽ làm ở Task 4 nếu cần.
- Chưa ghi nhận chi phí và số token của mỗi lần gọi (§11.3).
