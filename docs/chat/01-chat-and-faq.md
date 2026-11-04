# Chat: hội thoại đã lưu và câu hỏi thường gặp (FAQ)

Làm trước khi tiếp tục luồng RAG cho PDF/DOCX (quyết định ngày 04/11/2026). Trước đó danh sách hội thoại và tin nhắn trong màn chat chỉ là dữ liệu mẫu trong trình duyệt.

## 1. Một lượt hỏi đáp

```text
Câu hỏi ─► khớp đúng nguyên văn với FAQ đã đăng? ── có ─► trả nguyên câu trả lời đã duyệt
   │ (bỏ qua hoa thường, dấu, dấu câu)
   ▼ không
Có tin trước trong hội thoại? ── có ─► gpt-4o-mini viết lại thành câu đầy đủ
   ▼                                   (lỗi model thì dùng nguyên câu gốc)
Embedding câu hỏi ─► tối đa 3 FAQ đã đăng gần nhất (≥ FAQ_MIN_SIMILARITY)
   │ có ─► gpt-4o-mini chọn câu trả lời nào trả lời trực tiếp và đủ ── có ─► câu trả lời đã duyệt
   ▼ không có (hoặc model không chọn câu nào, hoặc không kiểm tra được)
RAG (tài liệu đã duyệt) ─► trả lời có trích dẫn, hoặc chuyển cán bộ học vụ
```

- Trả lời bằng FAQ **không có mô hình nào viết câu trả lời**, nên không thể bịa. Câu khớp đúng nguyên văn không tốn lần gọi API nào; bấm câu gợi ý ở cột phải đi theo nhánh này.
- Câu không khớp nguyên văn thì cần **bước chọn bằng model** (1 lần gọi `gpt-4o-mini`, chỉ khi có ứng viên). Chỉ dùng độ tương đồng thì sai theo cả hai hướng, đều đã gặp khi chạy thật:
  - "...loại giỏi?" gần như giống "...loại xuất sắc?" nên nhận nhầm đáp án của loại xuất sắc.
  - Câu văn nói như "Em muốn tra cứu điểm thì vào đâu?" chỉ đạt 0,50 với FAQ đúng, thấp hơn cả FAQ sai về học phí (0,53).
- Model nhìn vào **câu trả lời** chứ không chỉ so hai câu hỏi: so câu hỏi thì "ở đâu" và "như thế nào" bị coi là khác dù câu trả lời vẫn đúng. Không kiểm tra được thì coi như không khớp.
- Câu trả lời FAQ có trích dẫn `{title: "Câu hỏi thường gặp", source: câu hỏi}` và nhãn "Câu hỏi thường gặp" trên tin nhắn.
- Ngưỡng `FAQ_MIN_SIMILARITY` chỉ để lọc ứng viên và tránh tốn lượt gọi, đặt **0,45**: câu văn nói đúng ý đo được 0,47–0,69 (`text-embedding-3-small`, 04/11/2026), còn câu không liên quan thường dưới 0,45.

## 2. Hội thoại

- Chỉ người đã đăng nhập mới có hội thoại đã lưu. Người khác gọi vào đều nhận 404 `conversation_not_found`.
- Khách (không có token) vẫn gọi được `POST /chat` nhưng không lưu gì. Chatbot ở trang chủ chưa làm.
- Hội thoại được đặt tên theo tin nhắn đầu tiên (tối đa 60 ký tự), đổi tên được.
- Tin nhắn của người dùng được lưu **trước** khi gọi model, nên lỗi giữa chừng không làm mất câu hỏi. Khi gửi lại (`retry: true`), hệ thống không lưu thêm bản sao; nếu lần trước đã trả lời xong thì trả lại đúng câu trả lời đó.
- Câu hỏi nối tiếp: gửi tối đa 6 tin gần nhất (mỗi tin tối đa 500 ký tự) cho `gpt-4o-mini` để viết lại câu hỏi, chỉ khi hội thoại đã có tin trước.

## 3. Dữ liệu (Alembic `0008_chat_and_faq`)

| Bảng | Nội dung |
|---|---|
| `chat_conversations` | Chủ sở hữu, tên, số tin, thời điểm tin cuối (dùng để sắp xếp; đổi tên không làm đổi thứ tự). |
| `chat_messages` | Vai trò, nội dung, trích dẫn (JSONB), nguồn trả lời (`faq`, `rag`, `handover`, `unavailable`), cờ chuyển cán bộ, đánh giá (`like`, `dislike`). |
| `faqs` | Câu hỏi, `question_key` (không dấu, duy nhất), câu trả lời, trạng thái đăng, số lần dùng, vector của câu hỏi cùng provider và model. Từ Alembic `0009_faq_metadata` có thêm `external_id` (id trong tệp seed), `category`, `keywords`, `source_url`. |

### Nạp FAQ từ tệp

`npm run seed:faq` đọc `data/faq/data.json` (`scripts/seed_faqs.py`), mặc định chỉ chạy thử. Thêm `-- --apply` để ghi, `-- --apply --replace` để ẩn các FAQ không có trong tệp (không xóa). Tệp được kiểm tra trước (đủ trường, không trùng `id` hoặc câu hỏi, nguồn là `https`); chạy lại không tạo trùng và chỉ tạo embedding cho câu hỏi mới hoặc đã đổi. `keywords` chỉ được lưu, chưa dùng để khớp.

## 4. API

| Method | Đường dẫn | Quyền | Việc |
|---|---|---|---|
| POST | `/chat` | Mọi người | `{message, conversation_id?, retry?}`; có `conversation_id` thì lưu lượt hỏi đáp |
| GET | `/conversations?limit&cursor` | Đã đăng nhập | Mới nhất trước, trả `next_cursor` |
| POST | `/conversations` | Đã đăng nhập | Tạo hội thoại |
| GET | `/conversations/{id}` | Chủ sở hữu | Kèm 200 tin gần nhất |
| PATCH / DELETE | `/conversations/{id}` | Chủ sở hữu | Đổi tên / xóa |
| DELETE | `/conversations/{id}/messages` | Chủ sở hữu | Xóa nội dung, giữ hội thoại |
| PUT | `/conversations/{id}/messages/{mid}/feedback` | Chủ sở hữu | `like`, `dislike` hoặc `null`; chỉ cho câu trả lời |
| GET | `/faqs/suggestions` | Mọi người | Câu hỏi đã đăng, dùng nhiều nhất trước |
| GET / POST | `/faqs` | ADMIN, cán bộ học vụ | Danh sách (tìm không dấu) / thêm (409 `faq_duplicate` nếu trùng) |
| PATCH | `/faqs/{id}` | ADMIN, cán bộ học vụ | Sửa; đổi câu hỏi thì tạo lại vector |
| POST | `/faqs/{id}/embed` | ADMIN, cán bộ học vụ | Tạo lại vector khi lỗi lúc lưu hoặc đổi model |
| DELETE | `/faqs/{id}` | ADMIN | Xóa |

Nếu không tạo được vector lúc lưu (thiếu key, OpenAI lỗi), FAQ vẫn được lưu và vẫn khớp được khi đúng nguyên văn. Giao diện báo "Chưa có embedding" kèm nút tạo lại.

## 5. Giao diện

- **Màn chat** (`/admin/chat`, `/candidate/chat`, `/staff/chat`):
  - Danh sách hội thoại thật, tải thêm theo trang; đổi tên, xóa, xóa nội dung đều lưu xuống server.
  - "Hội thoại mới" chỉ tạo hội thoại khi gửi câu đầu tiên, nên không sinh hội thoại rỗng.
  - Đánh giá câu trả lời được lưu; tin nhắn tải lại vẫn còn sau khi F5.
  - Cột phải hiện FAQ đã đăng; chưa có FAQ nào thì ẩn phần này.
- **Quản lý FAQ** (`/admin/documents/faq`, `/staff/faq`): tìm, thêm, sửa, đăng/ẩn, tạo lại embedding; nút xóa chỉ hiện với ADMIN.
- **Lịch sử hội thoại** (`/candidate/conversations`): danh sách thật, "Mở lại" mở đúng hội thoại trong chat.
- `/staff/chat` là trang mới, vì cán bộ học vụ không vào được `/admin/*`.

## 6. Kiểm thử

- `apps/api/tests/test_chat_faq_live.py` (Postgres và pgvector thật, embedding và LLM giả): quyền sở hữu, gửi lại không nhân đôi, đánh giá, phân trang, FAQ khớp nguyên văn và khớp nghĩa, FAQ ẩn không dùng, viết lại câu hỏi nối tiếp, model lỗi vẫn lưu lượt.
- `apps/api/tests/test_chat_schema.py`: migration khớp ORM. `apps/api/tests/test_chat.py`: khách và thiếu token.
- `apps/web/tests/chatConversations.test.ts`: ánh xạ dữ liệu, service.

## 7. Chưa làm

- Chatbot ở trang chủ cho khách.
- Tạo yêu cầu hỗ trợ từ câu trả lời "chuyển cán bộ" (`/handovers` vẫn lưu trong bộ nhớ).
- Tìm kiếm trong lịch sử hội thoại; nút đánh dấu và chia sẻ ở đầu hội thoại vẫn chỉ chạy trong trình duyệt.
- Trả lời từng phần (streaming).
- Guardrail chống prompt injection và lọc thông tin cá nhân trong luồng chat.
