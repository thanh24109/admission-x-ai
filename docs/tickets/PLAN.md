# Kế hoạch: Vòng ticket khép kín (Closed-loop Academic Ticket)

**Trạng thái:** Đề xuất, chưa triển khai (lập ngày 2026-12-02)
**Liên quan:** `docs/agentic-rag/PLAN.md` (Giai đoạn 4 làm trước hoặc song song), `docs/ai/phase-1/tool-contracts.md` (§5 `offer_handover`, §6 `create_handover_ticket`), các bản mẫu giao diện trong `DemoUiFlow/`.

---

## 1. Ý tưởng

Câu nào bot không trả lời được thì chuyển cho cán bộ. Câu trả lời của cán bộ quay lại làm tri thức cho bot, để lần sau sinh viên hỏi câu tương tự thì bot tự trả lời được.

```
 Sinh viên hỏi
      │
      ▼
 Bot (FAQ → RAG → Agent) ──trả lời được──► Xong
      │
      │ không đủ căn cứ / sinh viên chưa hài lòng
      ▼
 ① Đề nghị chuyển cán bộ ──SV xác nhận──► ② Tạo ticket (kèm bối cảnh)
                                                │
                                                ▼
                                   ③ Phân loại, gán phòng ban + hạn xử lý
                                                │
                                                ▼
                                   ④ AI soạn nháp trả lời có trích dẫn
                                                │
                                                ▼
                                   ⑤ Cán bộ sửa, gửi trả lời
                                                │
                       ┌────────────────────────┼─────────────────────────┐
                       ▼                        ▼                         ▼
              ⑥ SV nhận trả lời      ⑦ "Đưa vào FAQ" (cán bộ duyệt)   ⑧ Đánh dấu thiếu tài liệu
                 trong hội thoại          → bot trả lời được lần sau      → admin bổ sung văn bản
```

Giá trị cho đồ án: thay vì "chatbot trả lời câu hỏi", đây là một hệ thống tự cải thiện có con người tham gia (human-in-the-loop). Có thể đo được tỷ lệ phải chuyển cán bộ giảm dần theo thời gian.

## 2. Hiện trạng (kiểm tra ngày 2026-12-02)

| Phần | Hiện trạng |
|---|---|
| Bot nhận biết khi cần chuyển cán bộ | ✅ `rag/generation` trả `HANDOVER_ANSWER` (`reason` = `no_sources`, `not_answerable`); agent cũng vậy; `chat_messages.source = 'handover'` |
| Bối cảnh tìm kiếm của từng lượt | ✅ `chat_turn_traces` (route, tool calls, latency, token) |
| FAQ và khớp FAQ trong chat | ✅ `faqs`, `rag/faq_match`, có các cột nguồn (0009) |
| Hợp đồng công cụ | ✅ Đã viết trong `tool-contracts.md` §5–6, chưa có code: LLM chỉ được đề nghị chuyển cán bộ, không được tự tạo ticket |
| Ticket lưu bền | ❌ `api/routes/handovers.py` giữ danh sách trong bộ nhớ, khởi động lại là mất; bảng `handovers` cũ trong `0001_init.sql` quá sơ sài |
| Giao diện | ❌ `/staff/handovers` là danh sách cố định; `/candidate/support`, `/candidate/notifications` là mock |
| Bản mẫu giao diện | ✅ `DemoUiFlow/*.html` (cổng ticket sinh viên, bàn làm việc cán bộ, AI Copilot, tạo FAQ, SLA) |

> Một bản mẫu mô tả cặp hỏi–đáp được "nạp tự động vào pgvector". Kế hoạch này **không** tự động nạp: cán bộ phải duyệt trước khi FAQ được xuất bản (xem §7).

## 3. Vòng đời ticket

```
  open ──nhận xử lý──► in_progress ──trả lời──► answered ──SV xác nhận / hết 7 ngày──► closed
   │                       │   ▲                    │
   │                       ▼   │                    └──SV hỏi tiếp──► in_progress
   │                waiting_student (cần SV bổ sung)
   └──SV hủy──► cancelled
```

- `open`: mới tạo, chưa có cán bộ nhận.
- `in_progress`: đã gán cán bộ.
- `waiting_student`: cán bộ hỏi lại, đồng hồ hạn xử lý tạm dừng.
- `answered`: đã có câu trả lời, chờ sinh viên phản hồi.
- `closed`: đã giải quyết; lưu điểm hài lòng nếu sinh viên đánh giá.
- `cancelled`: sinh viên rút yêu cầu.

## 4. Dữ liệu (Alembic `0012_support_tickets`)

**`support_tickets`**
- Định danh: `id`, `code` (`TK-000123`, tăng dần, dễ đọc).
- Liên kết: `student_id` → `users`, `conversation_id` → `chat_conversations` (nullable), `source_message_id` → `chat_messages` (nullable).
- Nội dung: `subject`, `question` (đã che PII cho phần hiển thị chung), `category` (`dao_tao | hoc_phi | hoc_bong | cong_tac_sv | tot_nghiep | khac`), `priority` (`low | normal | high`).
- Trạng thái: `status`, `assigned_staff_id`.
- Lý do và bối cảnh: `handover_reason` (`no_sources | not_answerable | student_requested | sensitive_case | agent_failed`), `context` (jsonb: route, các đoạn tài liệu đã tìm kèm độ tương đồng, câu trả lời bot đã đưa; lấy từ trace, không chứa key hay prompt).
- Thời gian: `sla_due_at`, `first_response_at`, `resolved_at`, `created_at`, `updated_at`.
- Đánh giá: `satisfaction` (1–5, nullable).
- Chống tạo trùng: `idempotency_key` (unique).

**`support_ticket_messages`**
- `id`, `ticket_id`, `author_id`, `author_role` (`student | staff | system`).
- `body`, `is_internal` (ghi chú nội bộ của cán bộ, sinh viên không thấy).
- `ai_draft` (bool: tin này có xuất phát từ nháp AI không), `citations` (jsonb), `created_at`.

**`support_ticket_events`** (nhật ký kiểm toán)
- `ticket_id`, `actor_id`, `event` (`created | assigned | status_changed | replied | faq_proposed | faq_published | doc_gap_flagged`), `data` (jsonb), `created_at`.

**Mở rộng bảng có sẵn**
- `faqs.source_ticket_id` (nullable): biết FAQ nào sinh ra từ ticket nào.
- Bảng `knowledge_gaps` (hoặc gộp vào events): `ticket_id`, `category`, `note`, `status` (`open | resolved`), `resolved_document_id`.

Bảng `handovers` cũ trong `0001_init.sql` giữ nguyên, không dùng nữa; route `/handovers` chuyển sang gọi service mới.

## 5. API

**Sinh viên** (đã đăng nhập, chỉ thấy ticket của mình; ticket của người khác trả 404):
- `POST /api/v1/tickets`: tạo ticket từ một tin nhắn chat (`source_message_id`) hoặc tạo trực tiếp. Server tự kiểm tra sinh viên là chủ hội thoại; bắt buộc gửi `idempotency_key`.
- `GET /api/v1/tickets`, `GET /api/v1/tickets/{id}`: tin nội bộ bị lọc bỏ.
- `POST /api/v1/tickets/{id}/messages`: bổ sung thông tin; nếu ticket đang `waiting_student` thì chuyển về `in_progress`.
- `POST /api/v1/tickets/{id}/close` (kèm `satisfaction`), `POST /api/v1/tickets/{id}/cancel`.

**Cán bộ** (ACADEMIC_STAFF, ADMIN):
- `GET /api/v1/staff/tickets`: lọc theo `status`, `category`, `assigned=me`, `sla=overdue`; phân trang.
- `GET /api/v1/staff/tickets/stats`: đếm theo trạng thái, số ticket quá hạn, thời gian phản hồi trung bình.
- `POST /api/v1/staff/tickets/{id}/assign` (nhận xử lý hoặc gán cho người khác), `PATCH …/{id}` (đổi category, priority).
- `POST /api/v1/staff/tickets/{id}/draft`: AI soạn nháp (§6).
- `POST /api/v1/staff/tickets/{id}/messages` (`is_internal` tùy chọn), `POST …/{id}/request-info`, `POST …/{id}/resolve`.
- `POST /api/v1/staff/tickets/{id}/faq-proposal`: AI đề xuất cặp hỏi–đáp đã khái quát hóa và bỏ thông tin cá nhân. Cán bộ sửa rồi `POST /faqs` như bình thường, kèm `source_ticket_id`.
- `POST /api/v1/staff/tickets/{id}/doc-gap`: đánh dấu thiếu tài liệu.

**Quyền:** sinh viên không xem được ticket của người khác; ACADEMIC_STAFF xem được tất cả (giai đoạn đầu, chưa tách theo phòng ban); thao tác nào cũng ghi `support_ticket_events` và `user_activity_logs`.

## 6. Tích hợp AI

**① Đề nghị chuyển cán bộ (trong chat)**
- Khi `source = handover`, phản hồi chat mang thêm `handover_offer: {reason, suggested_subject}`. Giao diện hiện nút "Gửi câu hỏi tới cán bộ học vụ".
- Sinh viên cũng có nút "Hỏi cán bộ" dưới mọi câu trả lời, kể cả câu bot đã trả lời.
- LLM **không** được gọi công cụ tạo ticket. Ticket chỉ được tạo khi sinh viên bấm và server xác thực (đúng `tool-contracts.md` §6).
- Khách chưa đăng nhập: hiện lời mời đăng nhập để gửi câu hỏi.

**③ Phân loại**
- Bước 1: dùng luật từ khóa có sẵn trong `ai/routing/rules.py` cộng một lần gọi LLM với JSON schema nghiêm ngặt: `category`, `priority`, `subject`.
- Bước 2 (tùy chọn): fine-tune PhoBERT thêm một đầu phân loại chủ đề.
- Hạn xử lý (`sla_due_at`) đọc từ cấu hình theo category (ví dụ 24h cho đăng ký học phần, 48h mặc định).

**④ AI soạn nháp cho cán bộ**
- Chạy `run_academic_agent` với câu hỏi đã chuẩn hóa cùng bối cảnh của ticket.
- Kết quả là bản nháp kèm trích dẫn và độ tự tin. Nếu không có căn cứ, nháp ghi rõ "Không tìm thấy quy định liên quan" và gợi ý đánh dấu thiếu tài liệu.
- Nháp không bao giờ tự gửi đi; cán bộ phải bấm gửi.

**⑦ Đề xuất FAQ**
- LLM viết lại câu hỏi ở dạng chung (bỏ tên, mã sinh viên, lớp…) và rút gọn câu trả lời của cán bộ.
- Chạy `mask_pii` để kiểm tra lại, sau đó cán bộ duyệt.
- FAQ mới lập tức được bước khớp FAQ trong chat sử dụng (đã có sẵn).

## 7. Nguyên tắc bắt buộc

1. Không có ticket nào được tạo khi sinh viên chưa xác nhận rõ ràng. Server kiểm tra quyền sở hữu hội thoại và `idempotency_key`.
2. AI chỉ soạn nháp, không tự gửi câu trả lời và không tự xuất bản FAQ.
3. FAQ sinh từ ticket không được chứa thông tin cá nhân (che PII rồi cán bộ duyệt).
4. Sinh viên chỉ thấy ticket của mình và không thấy ghi chú nội bộ.
5. Bối cảnh lưu kèm ticket chỉ gồm dữ liệu sinh viên được phép thấy, cộng các đoạn tài liệu công khai; không lưu prompt hệ thống hay khóa API.
6. Mọi thay đổi trạng thái đều có sự kiện kiểm toán.

## 8. Giao diện

| Màn hình | Vai trò | Nội dung |
|---|---|---|
| Chat: thẻ đề nghị chuyển cán bộ | SV | Nút gửi, xem trước tiêu đề và nội dung sẽ gửi, cho phép sửa trước khi gửi |
| `/candidate/support` | SV | Danh sách ticket, trạng thái, hạn xử lý; trang chi tiết dạng hội thoại; đánh giá khi đóng |
| `/candidate/notifications` | SV | Thông báo khi cán bộ trả lời hoặc yêu cầu bổ sung |
| `/staff/handovers` → hàng đợi ticket | Cán bộ | Bảng lọc theo trạng thái, category, quá hạn; nút "Nhận xử lý" |
| Chi tiết ticket | Cán bộ | Trái: hội thoại gốc và bối cảnh bot đã tìm. Phải: khung AI Copilot (nháp + trích dẫn), ô trả lời, ghi chú nội bộ, nút "Đưa vào FAQ", "Thiếu tài liệu" |
| `/admin/...` thống kê | Admin | Số ticket theo tuần, tỷ lệ chuyển cán bộ, thời gian xử lý, FAQ sinh ra từ ticket, danh sách thiếu tài liệu |

Bố cục tham khảo `DemoUiFlow/epu_system_ticket_flow_demo.html` và `epu_admin_ticket_resolution_flow.html`, nhưng dùng component và design system của `apps/web`.

## 9. Lộ trình triển khai

| Bước | Hạng mục | Nghiệm thu |
|---|---|---|
| T1 | Migration 0012, ORM, `ticket_service`, API sinh viên + cán bộ (chưa có AI) | Test quyền: SV không thấy ticket người khác, tạo trùng bị chặn; test schema khớp ORM |
| T2 | Nút chuyển cán bộ trong chat, `handover_offer`, `/candidate/support` | Từ một câu bot không trả lời được → tạo được ticket có đủ bối cảnh |
| T3 | Hàng đợi và chi tiết ticket cho cán bộ, trả lời và trạng thái, thông báo cho SV | Đi hết vòng đời `open → closed` trên giao diện thật |
| T4 | AI phân loại + hạn xử lý; AI soạn nháp | Nháp luôn có trích dẫn hoặc nói rõ không có căn cứ; không tự gửi |
| T5 | Đề xuất FAQ từ ticket, đánh dấu thiếu tài liệu | Câu hỏi tương tự sau khi duyệt FAQ được bot trả lời bằng FAQ |
| T6 | Thống kê cho admin, kịch bản demo và số liệu cho báo cáo | Có biểu đồ tỷ lệ chuyển cán bộ và FAQ sinh từ ticket |

T1–T3 là phần tối thiểu để demo; T4–T5 là phần "AI" làm nên giá trị đồ án.

## 10. Chỉ số đo cho báo cáo

- **Tỷ lệ chuyển cán bộ:** số lượt `handover` trên tổng số lượt hỏi, theo tuần.
- **Tỷ lệ chuyển thành ticket:** số đề nghị được sinh viên chấp nhận.
- **Thời gian phản hồi đầu tiên** và **thời gian giải quyết**; tỷ lệ đúng hạn.
- **Tỷ lệ nháp AI được dùng:** gửi nguyên văn, gửi sau khi sửa, hay bỏ đi.
- **FAQ sinh từ ticket** và **số lượt hỏi được các FAQ đó trả lời** về sau.
- **Điểm hài lòng** trung bình.

Có thể dựng kịch bản thực nghiệm:
1. Lấy N câu khó mà bot hiện chuyển cán bộ.
2. Cán bộ xử lý và xuất bản FAQ.
3. Hỏi lại các biến thể của những câu đó, rồi đo tỷ lệ trả lời được trước và sau.

## 11. Câu hỏi cần chốt

1. Ticket gán theo phòng ban ngay từ đầu, hay chỉ có một hàng đợi chung cho mọi cán bộ học vụ?
2. Hạn xử lý theo từng category là bao nhiêu giờ?
3. Sinh viên có được đính kèm file (ảnh minh chứng) không? Nếu có, dùng bucket riêng và giới hạn kích thước.
4. Thông báo chỉ trong ứng dụng, hay gửi thêm email?
5. Khi sinh viên không phản hồi, ticket ở trạng thái `answered` tự đóng sau bao nhiêu ngày?
