# Kế hoạch: Ticket hỗ trợ sinh viên (chatbot hướng dẫn tạo ticket)

**Trạng thái:** T1 (backend) và T2 (giao diện) xong ngày 2026-12-12; T3 (chatbot hướng dẫn) xong ngày 2026-12-28; T4–T6 chưa làm. Lập ngày 2026-12-02, viết lại ngày 2026-12-10 theo hướng mới (§1). Các câu hỏi 1–6 ở §12 đã chốt theo phương án mặc định.
**Liên quan:** `docs/intent/DESIGN.md` (registry ý định, giai đoạn I2), `docs/ai/phase-1/tool-contracts.md` (§5 `offer_handover`, §6 `create_handover_ticket`), `docs/CHATBOT_PLAN.md`, các bản mẫu giao diện trong `DemoUiFlow/`.

---

## 1. Hướng đi

Bản đầu (02/12) coi ticket là **nhánh cuối của chatbot**: bot trả lời không được thì chuyển cán bộ. Bản này đổi lại:

1. **Ticket là một module độc lập.** Có API, giao diện, hàng đợi riêng. Sinh viên tạo ticket trực tiếp bằng form, không cần qua chatbot, và hệ thống vẫn chạy khi mô hình AI gặp sự cố.
2. **Chatbot là một cửa vào, đóng vai người hướng dẫn.** Bot nhận ra khi nào sinh viên cần cán bộ, hỏi phần thông tin còn thiếu, soạn sẵn nội dung và chọn đúng bộ phận. Kết quả là một **bản nháp** mở trong form; sinh viên xem, sửa và tự bấm gửi.
3. **Ba bộ phận tiếp nhận:** Công tác sinh viên, Học vụ (cán bộ học vụ), Trung tâm Công nghệ thông tin. Bộ phận được suy ra từ một **danh mục loại yêu cầu** cố định (§3), không để LLM tự chọn tùy ý.
4. **Ticket chỉ dành cho việc cần con người.** Câu hỏi tra cứu quy định, thủ tục là việc của chatbot và FAQ. Chỉ tạo ticket loại này khi bot không có căn cứ hoặc sinh viên vẫn cần hỏi thêm.

```
                 ┌─ Form "Gửi yêu cầu" (/candidate/support/new) ─────────────────┐
 Sinh viên ──────┤                                                               ├──► ticket_service ──► Hàng đợi bộ phận
                 └─ Chatbot: nhận diện → hỏi phần thiếu → soạn nháp → mở form ───┘          │
                    (điền sẵn loại yêu cầu, bộ phận, tiêu đề, nội dung, link hội thoại)     ▼
                                                                         Cán bộ xử lý (AI soạn nháp trả lời)
                                                                                     │
                                                          ┌──────────────────────────┼─────────────────────────┐
                                                          ▼                          ▼                         ▼
                                                  SV nhận trả lời           "Đưa vào FAQ"               Đánh dấu thiếu tài liệu
                                                  (trong ticket)            (cán bộ duyệt)              → admin bổ sung văn bản
```

Vòng cải thiện bot vẫn giữ: ticket loại hỏi quy định mà bot chưa trả lời được có thể thành FAQ. Ticket về việc cá nhân (cấp lại thẻ, sửa điểm, khôi phục tài khoản) thường không thành FAQ.

## 2. Hiện trạng (kiểm tra ngày 2026-12-10)

| Phần | Hiện trạng |
|---|---|
| Bot nhận biết khi cần chuyển cán bộ | ✅ `rag/generation` trả `HANDOVER_ANSWER` (`reason` = `no_sources`, `not_answerable`); agent cũng vậy; `chat_messages.source = 'handover'` |
| Nhận diện ý định | ✅ một phần: `app/ai/intents/` (40 ý định, slots, dạng câu hỏi `personal_case`, `exception`, `status`, cờ `sensitive`, trường `handover`). Đang chạy `INTENT_MODE=shadow`; điều phối theo hành động (`on`) là giai đoạn I2 |
| Bối cảnh từng lượt | ✅ `chat_turn_traces` (route, tool calls, intent, slots) |
| FAQ và khớp FAQ trong chat | ✅ `faqs`, `rag/faq_match` |
| Vai trò cán bộ | ✅ `ACADEMIC_STAFF`, `STUDENT_AFFAIRS` (Alembic `0013`). ❌ Chưa có vai trò hay tài khoản cho Trung tâm CNTT |
| Ticket lưu bền | ❌ `api/routes/handovers.py` giữ danh sách trong bộ nhớ; bảng `handovers` trong `0001_init.sql` quá sơ sài |
| Giao diện | ❌ `/staff/handovers` là danh sách cố định; `/candidate/support`, `/candidate/notifications` là mock |
| Bản mẫu giao diện | ✅ `DemoUiFlow/*.html`, `apps/web/public/chatbot-ticket-landing.html` |

## 3. Danh mục loại yêu cầu

### 3.1 Bốn nhóm

| Nhóm | Ý nghĩa | Ai tạo ticket |
|---|---|---|
| `inquiry` | Hỏi quy định, thủ tục mà bot chưa trả lời được | Bot trả lời trước; chỉ gợi ý ticket khi không có căn cứ hoặc SV bấm "Hỏi cán bộ" |
| `request` | Yêu cầu cán bộ làm một việc (cấp giấy, xử lý đơn, khôi phục tài khoản) | Bot hướng dẫn ngay, soạn nháp |
| `incident` | Sự cố hoặc sai sót của riêng sinh viên (điểm sai, lỗi hệ thống) | Bot hỏi chi tiết (mã học phần, ảnh chụp lỗi, thời điểm), soạn nháp |
| `confidential` | Tư vấn cá nhân, nhạy cảm | Ticket bảo mật: chỉ bộ phận nhận xem được, không đưa vào FAQ, không dùng nội dung cho thống kê chi tiết |

### 3.2 Danh mục (bản đầu, 34 loại)

Mã loại `<bộ phận>.<tên>`. "Ô bắt buộc" là thông tin form yêu cầu ngoài tiêu đề và nội dung; MSSV, họ tên, lớp, ngành lấy từ hồ sơ. "Ý định" là id trong `registry.yaml`; *(mới)* = phải thêm vào registry.

**Công tác sinh viên (`ctsv`)**

| Mã | Tên hiển thị | Nhóm | Ô bắt buộc | Ý định |
|---|---|---|---|---|
| `ctsv.giay_xac_nhan` | Xin giấy xác nhận sinh viên (vay vốn, tạm hoãn NVQS, xin việc…) | request | mục đích, số bản | `giay_to.xac_nhan_sinh_vien`, *(mới)* `giay_to.nghia_vu_quan_su` |
| `ctsv.the_sinh_vien` | Cấp mới, cấp lại thẻ sinh viên | request | lý do (mất, hỏng, sai thông tin) | `giay_to.the_thong_tin_ca_nhan` |
| `ctsv.bao_hiem_y_te` | Bảo hiểm y tế: đăng ký, gia hạn, sai thông tin | request | vấn đề | *(mới)* `chinh_sach.bao_hiem_y_te` |
| `ctsv.diem_ren_luyen` | Khiếu nại điểm rèn luyện | request | học kỳ, điểm hiện tại, điểm đề nghị, minh chứng | `ren_luyen.cach_tinh` |
| `ctsv.hoc_bong` | Thắc mắc kết quả xét học bổng của tôi | request | học kỳ | `hoc_bong.dieu_kien`, `hoc_bong.muc_hoc_bong`, `hoc_bong.lich_xet` |
| `ctsv.che_do_chinh_sach` | Miễn giảm học phí, trợ cấp, chế độ chính sách: nộp hồ sơ, hỏi tình trạng | request | đối tượng chính sách, học kỳ | `hoc_phi.mien_giam`, `ho_tro.hoan_canh_kho_khan` |
| `ctsv.khen_thuong_ky_luat` | Hồ sơ khen thưởng, thắc mắc quyết định kỷ luật | request | số quyết định (nếu có) | `ren_luyen.khen_thuong_ky_luat` |
| `ctsv.hoat_dong` | Xác nhận tham gia hoạt động ngoại khóa, tình nguyện, cộng điểm rèn luyện | request | tên hoạt động, thời gian, minh chứng | *(mới)* `ren_luyen.hoat_dong_ngoai_khoa` |
| `ctsv.tu_van_ca_nhan` | Khó khăn trong học tập, đời sống, tâm lý | confidential | (không bắt buộc) | `ho_tro.suc_khoe_tam_ly`, `ho_tro.hoan_canh_kho_khan` |
| `ctsv.phan_anh` | Phản ánh, kiến nghị, đề xuất | request | | |
| `ctsv.khac` | Câu hỏi về chế độ, quy định sinh viên (bot chưa trả lời được) | inquiry | | (theo bộ phận của ý định) |

**Học vụ (`hoc_vu`)**

| Mã | Tên hiển thị | Nhóm | Ô bắt buộc | Ý định |
|---|---|---|---|---|
| `hoc_vu.dang_ky_hoc_phan` | Không đăng ký, hủy, điều chỉnh được học phần (hết chỗ, chưa đủ điều kiện, vượt hạn mức) | incident | học kỳ, mã học phần, mô tả | `dkhp.han_muc_tin_chi`, `dkhp.rut_hoc_phan`, `dkhp.hoc_vuot_hoc_he` |
| `hoc_vu.hoc_lai_cai_thien` | Đăng ký học lại, học cải thiện | request | học kỳ, mã học phần | `dkhp.hoc_lai_cai_thien` |
| `hoc_vu.diem_sai` | Điểm thành phần, điểm thi bị sai hoặc thiếu | incident | học kỳ, mã học phần, mô tả | `diem.thang_diem_quy_doi`, `diem.gpa_xep_loai` |
| `hoc_vu.phuc_khao` | Đăng ký phúc khảo điểm thi | request | học kỳ, mã học phần, ngày thi | `thi.phuc_khao` |
| `hoc_vu.lich_thi` | Trùng lịch thi, không có tên trong danh sách thi | incident | học kỳ, mã học phần | `thi.lich_thi`, `thi.dieu_kien_du_thi` |
| `hoc_vu.hoan_thi` | Xin hoãn thi | request | mã học phần, lý do, minh chứng | `thi.hoan_thi` |
| `hoc_vu.bao_luu` | Bảo lưu, tạm dừng học, quay lại học | request | học kỳ, lý do | `bien_dong.bao_luu_tam_dung`, `bien_dong.thoi_hoc_quay_lai` |
| `hoc_vu.thoi_hoc_chuyen_nganh` | Đơn thôi học, chuyển ngành, chuyển trường, học song ngành | request | nguyện vọng, lý do | `bien_dong.chuyen_nganh_chuyen_truong`, `bien_dong.song_nganh_van_bang_2` |
| `hoc_vu.hoc_phan_thay_the` | Xét học phần thay thế, miễn học phần, công nhận tín chỉ | request | mã học phần | `tan_sv.chuong_trinh_dao_tao` |
| `hoc_vu.do_an` | Đăng ký đồ án, khóa luận; đổi giảng viên hướng dẫn | request | học kỳ | `tot_nghiep.do_an_thuc_tap` |
| `hoc_vu.xet_tot_nghiep` | Kiểm tra điều kiện xét tốt nghiệp của tôi | request | đợt xét | `tot_nghiep.dieu_kien`, `tot_nghiep.dot_xet`, `tot_nghiep.chuan_dau_ra` |
| `hoc_vu.van_bang_bang_diem` | Bảng điểm, giấy chứng nhận tốt nghiệp tạm thời, văn bằng | request | loại giấy, số bản | `tot_nghiep.van_bang_bang_diem` |
| `hoc_vu.canh_bao_hoc_vu` | Tư vấn khi bị cảnh báo học vụ, lập kế hoạch học tập | confidential | | `diem.canh_bao_thoi_hoc` |
| `hoc_vu.khac` | Câu hỏi về chương trình đào tạo, quy chế học vụ (bot chưa trả lời được) | inquiry | | (theo bộ phận của ý định) |

**Trung tâm Công nghệ thông tin (`cntt`)**

| Mã | Tên hiển thị | Nhóm | Ô bắt buộc | Ý định |
|---|---|---|---|---|
| `cntt.tai_khoan` | Cấp, kích hoạt, khôi phục tài khoản; quên mật khẩu | request | hệ thống | `tan_sv.tai_khoan_he_thong` |
| `cntt.email` | Email sinh viên: cấp mới, không đăng nhập được | request | | *(mới)* `cntt.email` |
| `cntt.loi_truy_cap` | Không truy cập được cổng sinh viên, LMS, thư viện số | incident | hệ thống, thông báo lỗi, ảnh chụp, thời điểm | `tan_sv.tai_khoan_he_thong` |
| `cntt.loi_dang_ky_hoc_phan` | Hệ thống báo lỗi khi đăng ký học phần trực tuyến | incident | thông báo lỗi, ảnh chụp, thời điểm | `dkhp.loi_dang_ky` |
| `cntt.hoc_truc_tuyen` | Lỗi khi vào lớp học trực tuyến hoặc nền tảng học online | incident | nền tảng, thông báo lỗi | *(mới)* `cntt.hoc_truc_tuyen` |
| `cntt.wifi` | Không kết nối được Wi-Fi của trường | incident | vị trí, thiết bị | *(mới)* `cntt.wifi` |
| `cntt.phan_mem` | Cài đặt, bản quyền phần mềm phục vụ học tập | request | tên phần mềm | *(mới)* `cntt.phan_mem` |
| `cntt.su_co_he_thong` | Báo sự cố, gián đoạn hệ thống | incident | hệ thống, thời điểm | |
| `cntt.khac` | Câu hỏi hướng dẫn sử dụng hệ thống (bot chưa trả lời được) | inquiry | | (theo bộ phận của ý định) |

Các mục "Tư vấn…", "Hướng dẫn…", "Giải đáp…" trong danh sách gốc của phòng ban (ví dụ hướng dẫn thủ tục học bổng, quy định bảo lưu, cách đổi mật khẩu) **không thành loại ticket riêng**: chatbot trả lời từ văn bản; khi không trả lời được thì rơi vào `<bộ phận>.khac`. "Tổ chức hoạt động ngoại khóa" là chức năng của phòng, được đổi thành `ctsv.hoat_dong`. Các mục trùng nhau đã gộp: lỗi đăng nhập và lỗi truy cập cổng; LMS và nền tảng học trực tuyến; sự cố và gián đoạn hệ thống; chính sách và nội quy sinh viên.

### 3.3 Ranh giới giữa các bộ phận

| Tình huống | Quy tắc | Bot hỏi để phân biệt |
|---|---|---|
| Đăng ký học phần không được | Hệ thống báo lỗi, treo, không vào được → `cntt.loi_dang_ky_hoc_phan`. Hết chỗ, chưa đủ điều kiện, sai lớp, vượt hạn mức → `hoc_vu.dang_ky_hoc_phan` | "Hệ thống có hiện thông báo lỗi kỹ thuật không, hay báo hết chỗ / không đủ điều kiện?" |
| Điểm | Điểm thi, điểm thành phần → Học vụ. Điểm rèn luyện → CTSV | (tự rõ theo từ khóa) |
| Tài khoản | Đăng nhập, mật khẩu, email → CNTT. Sai họ tên, ngày sinh trên hệ thống → CTSV (`ctsv.the_sinh_vien`) | "Anh/chị không đăng nhập được, hay đăng nhập được nhưng thông tin bị sai?" |
| Học phí | Xem §12, câu hỏi 1 | |

Khi không chắc: bot đưa hai lựa chọn cho sinh viên chọn. Sinh viên không chọn được thì ticket vào **hàng đợi chung** (mặc định Học vụ) để cán bộ phân lại.

### 3.4 Danh mục là cấu hình

Danh mục nằm trong `apps/api/app/services/tickets/catalog.yaml`, nạp và kiểm tra bởi `catalog.py` (cùng cách làm với `app/ai/intents/registry.yaml`): mỗi loại có `id`, `unit`, `kind`, `label`, `description`, `fields` (kiểu, nhãn, bắt buộc), `intents`, `sla_hours`, `active`. Phòng ban sửa tên, thêm loại, đổi hạn xử lý mà không sửa code. Một test kiểm tra mọi `intents` trong danh mục có trong registry, và mọi ý định có `handover` khác `never` đều thuộc ít nhất một loại (hoặc rơi vào `<bộ phận>.khac`).

## 4. Vòng đời ticket

```
  open ──nhận xử lý──► in_progress ──trả lời──► answered ──SV xác nhận / hết N ngày──► closed
   │                     │   ▲   │                    │
   │                     ▼   │   └─chuyển bộ phận──► open (hàng đợi bộ phận mới)
   │             waiting_student (cần SV bổ sung)     └──SV hỏi tiếp──► in_progress
   └──SV hủy──► cancelled
```

- `open`: mới tạo hoặc vừa được chuyển bộ phận, chưa có cán bộ nhận.
- `in_progress`: đã gán cán bộ.
- `waiting_student`: cán bộ hỏi lại; đồng hồ hạn xử lý tạm dừng.
- `answered`: đã trả lời, chờ sinh viên phản hồi.
- `closed`: đã giải quyết; lưu điểm hài lòng nếu sinh viên đánh giá.
- `cancelled`: sinh viên rút yêu cầu.

Chuyển bộ phận (`forward`) đưa ticket về `open` ở hàng đợi mới, giữ nguyên lịch sử, bắt buộc ghi lý do; được tính vào chỉ số "gửi sai bộ phận" (§11).

## 5. Dữ liệu (Alembic `0014_support_tickets`)

`0012` (intent trace) và `0013` (vai trò STUDENT_AFFAIRS) đã dùng. Cùng cách làm như các revision trước: SQL idempotent trong `migrations/sql/`, ORM trong `app/db/models/`, test so khớp cột ORM với SQL.

**`support_units`**: `code` (`ctsv | hoc_vu | cntt`), `name`, `is_default_queue`, `active`. Đặt tên `support_units` để không nhầm với `users.department` (ngành, khoa của sinh viên).

**`support_unit_members`**: `unit_code`, `user_id`. Một cán bộ có thể thuộc nhiều bộ phận. Gợi ý gán mặc định khi seed: `STUDENT_AFFAIRS` → `ctsv`, `ACADEMIC_STAFF` → `hoc_vu`; cán bộ CNTT xem §12, câu hỏi 2.

**`support_tickets`**
- Định danh: `id`, `code` (`TK-000123`, tăng dần).
- Phân loại: `request_type` (mã trong danh mục, lưu dạng chuỗi để danh mục đổi không làm hỏng dữ liệu cũ), `unit_code`, `kind`, `priority` (`low | normal | high`), `confidential` (bool).
- Liên kết: `student_id` → `users`, `conversation_id` → `chat_conversations` (nullable), `source_message_id` → `chat_messages` (nullable).
- Nội dung: `subject`, `body`, `fields` (jsonb: giá trị các ô bắt buộc).
- Nguồn tạo: `origin` (`form | chatbot`), `bot_draft_edited` (bool: sinh viên có sửa nháp của bot không), `suggested_unit_code` (bộ phận bot đề xuất, để đo độ chính xác).
- Bối cảnh: `context` (jsonb: ý định, route, các đoạn tài liệu bot đã tìm kèm độ tương đồng, câu trả lời bot đã đưa; lấy từ trace; không chứa prompt hay khóa API).
- Trạng thái và thời gian: `status`, `assigned_staff_id`, `sla_due_at`, `first_response_at`, `resolved_at`, `created_at`, `updated_at`.
- Đánh giá: `satisfaction` (1–5, nullable).
- Chống tạo trùng: `idempotency_key` (unique).

**`support_ticket_messages`**: `id`, `ticket_id`, `author_id`, `author_role` (`student | staff | system`), `body`, `is_internal` (ghi chú nội bộ, sinh viên không thấy), `ai_draft` (bool), `citations` (jsonb), `created_at`.

**`support_ticket_events`** (nhật ký kiểm toán): `ticket_id`, `actor_id`, `event` (`created | assigned | forwarded | status_changed | replied | faq_proposed | faq_published | doc_gap_flagged`), `data` (jsonb), `created_at`.

**Mở rộng bảng có sẵn**
- `faqs.source_ticket_id` (nullable).
- `knowledge_gaps`: `ticket_id`, `unit_code`, `note`, `status` (`open | resolved`), `resolved_document_id`.

Bảng `handovers` cũ trong `0001_init.sql` giữ nguyên, không dùng nữa; route `/handovers` chuyển sang gọi service mới rồi bỏ dần.

## 6. API

**Danh mục** (mọi người dùng đã đăng nhập):
- `GET /api/v1/tickets/catalog`: bộ phận, loại yêu cầu đang `active`, ô bắt buộc, hạn xử lý.

**Sinh viên** (chỉ thấy ticket của mình; ticket của người khác trả 404):
- `POST /api/v1/tickets`: tạo ticket. Kiểm tra `request_type` có trong danh mục, đủ ô bắt buộc, `unit_code` khớp loại (hoặc là bộ phận sinh viên tự đổi sang); nếu có `conversation_id` thì sinh viên phải là chủ hội thoại; bắt buộc `idempotency_key`.
- `GET /api/v1/tickets`, `GET /api/v1/tickets/{id}`: tin nội bộ bị lọc bỏ.
- `POST /api/v1/tickets/{id}/messages`: bổ sung; nếu đang `waiting_student` thì về `in_progress`.
- `POST /api/v1/tickets/{id}/close` (kèm `satisfaction`), `POST /api/v1/tickets/{id}/cancel`.

**Cán bộ** (thành viên bộ phận; ADMIN thấy mọi bộ phận):
- `GET /api/v1/staff/tickets`: mặc định là các bộ phận của mình; lọc theo `status`, `request_type`, `assigned=me`, `sla=overdue`; phân trang. Ticket `confidential` chỉ hiện cho thành viên bộ phận nhận.
- `GET /api/v1/staff/tickets/stats`: theo bộ phận và trạng thái, số quá hạn, thời gian phản hồi trung bình.
- `POST …/{id}/assign`, `POST …/{id}/forward` (bộ phận mới + lý do), `PATCH …/{id}` (priority, `request_type` trong cùng bộ phận).
- `POST …/{id}/draft`: AI soạn nháp trả lời (§7).
- `POST …/{id}/messages` (`is_internal` tùy chọn), `POST …/{id}/request-info`, `POST …/{id}/resolve`.
- `POST …/{id}/faq-proposal`: AI đề xuất cặp hỏi–đáp khái quát hóa, đã bỏ thông tin cá nhân. Cán bộ sửa rồi `POST /faqs` với `source_ticket_id`. Không áp dụng cho ticket `confidential`.
- `POST …/{id}/doc-gap`: đánh dấu thiếu tài liệu.

**Chat:** `ChatResponse` thêm trường `ticket_draft` (xem §7.1). Không có API nào để chatbot tự tạo ticket.

**Quyền:** mọi thao tác ghi `support_ticket_events` và `user_activity_logs` trong cùng transaction. `core/permissions.py` cập nhật quyền ticket theo vai trò.

## 7. Tích hợp AI

### 7.1 Chatbot hướng dẫn tạo ticket

Chạy trong `answer_turn`, dựa trên khung ý định (`IntentFrame`) và danh mục.

**Khi nào bot chuyển sang hướng dẫn tạo ticket**
- Ý định thuộc một loại `request`, `incident` hoặc `confidential`, và dạng câu hỏi là `personal_case`, `exception` hoặc `status` → hướng dẫn ngay, không tra RAG trước. Ví dụ: "em mất thẻ sinh viên", "điểm giữa kỳ môn X của em bị thiếu".
- Ý định chỉ có loại `inquiry`, hoặc dạng câu hỏi là `lookup`, `procedure`, `deadline` → bot trả lời như hiện nay. Nếu rơi vào `HANDOVER_ANSWER` thì đề nghị gửi ticket `<bộ phận>.khac`.
- Sinh viên bấm "Hỏi cán bộ" dưới bất kỳ câu trả lời nào.
- Ý định `sensitive` (`ho_tro.suc_khoe_tam_ly`): bot hiện ngay thông tin hỗ trợ khẩn cấp và đầu mối liên hệ trực tiếp, rồi mới gợi ý ticket `ctsv.tu_van_ca_nhan`. Ticket không thay cho hỗ trợ khẩn cấp.

**Các bước**
1. Từ ý định chọn loại yêu cầu theo danh mục. Ý định ứng với nhiều loại, hoặc rơi vào ranh giới ở §3.3 → hỏi sinh viên một câu để phân biệt.
2. Hỏi các ô bắt buộc còn thiếu, **một lần**, gộp trong một câu (dùng cơ chế hỏi slot sẵn có của `policy.decide`). Thông tin có trong hồ sơ thì không hỏi.
3. Soạn nháp: `subject`, `body` trình bày đủ ý theo lời sinh viên (không bịa thêm sự kiện), `fields`, cộng các văn bản liên quan bot đã tìm được để cán bộ đỡ phải tra lại.
4. Trả `ticket_draft: {request_type, unit_code, subject, body, fields, missing_fields, conversation_id}`. Giao diện hiện thẻ "Xem và gửi" → mở form đã điền sẵn; sinh viên có thể đổi loại, đổi bộ phận, sửa nội dung trước khi gửi.

**Ràng buộc**
- LLM **không** được gọi công cụ tạo ticket (đúng `tool-contracts.md` §6). Ticket chỉ được tạo khi sinh viên bấm gửi và server xác thực.
- Bộ phận suy ra từ danh mục, không do LLM viết ra; mã loại do LLM chọn phải nằm trong `enum` của danh mục.
- Khách chưa đăng nhập: bot vẫn hướng dẫn, nhưng thẻ "Xem và gửi" đổi thành lời mời đăng nhập; nháp được giữ lại sau khi đăng nhập.
- Bước nhận diện cần ý định chạy thật (`INTENT_MODE=on`, giai đoạn I2 của `docs/intent/DESIGN.md`). Trước khi có I2, chỉ dùng hai cửa: `HANDOVER_ANSWER` và nút "Hỏi cán bộ"; khi mô hình lỗi, `rules.classify_by_rules` vẫn cho ra ý định để chọn loại.

**Đã làm (2026-12-28), khác thiết kế ở ba điểm**
- Chọn loại bằng luật trong `catalog.yaml` (`phrases`, `boundaries`, `safety_note`; `services/tickets/draft.py`), không cần `INTENT_MODE=on` và không gọi thêm mô hình.
- Bot vẫn trả lời từ văn bản như cũ rồi gắn thẻ "Xem và gửi" bên dưới, thay vì bỏ qua tra cứu: câu "em mất thẻ sinh viên" cần cả hướng dẫn lẫn yêu cầu.
- Ô còn thiếu do sinh viên điền trong form (thẻ có ghi tên các ô đó), bot không hỏi lại trong chat. Nháp chưa kèm văn bản liên quan; ticket có lưu `conversation_id` nhưng trang cán bộ chưa hiển thị hội thoại.

### 7.2 AI hỗ trợ cán bộ

- **Soạn nháp trả lời:** chạy `run_academic_agent` với nội dung ticket và bối cảnh. Kết quả là nháp kèm trích dẫn và độ tự tin; không có căn cứ thì ghi rõ "Không tìm thấy quy định liên quan" và gợi ý đánh dấu thiếu tài liệu. Nháp không bao giờ tự gửi.
- **Kiểm tra bộ phận:** khi cán bộ mở ticket, nếu nội dung khớp loại của bộ phận khác hơn, hiện gợi ý "Có thể thuộc …" kèm nút chuyển. Không tự chuyển.

### 7.3 Đề xuất FAQ

- LLM viết lại câu hỏi ở dạng chung (bỏ tên, MSSV, lớp…) và rút gọn câu trả lời của cán bộ; chạy `mask_pii` kiểm tra lại; cán bộ duyệt.
- Chỉ cho ticket `inquiry`, `request`; không cho `confidential`.
- FAQ mới được bước khớp FAQ trong chat dùng ngay (đã có sẵn).

## 8. Nguyên tắc bắt buộc

1. Không có ticket nào được tạo khi sinh viên chưa bấm gửi. Server kiểm tra quyền sở hữu hội thoại và `idempotency_key`.
2. Chatbot chỉ soạn nháp ticket; AI phía cán bộ chỉ soạn nháp trả lời. Không có gì tự gửi, không có FAQ nào tự xuất bản.
3. Bộ phận nhận được quyết định bởi danh mục và lựa chọn của sinh viên, không bởi văn bản tự do của LLM.
4. FAQ sinh từ ticket không chứa thông tin cá nhân; ticket `confidential` không bao giờ thành FAQ.
5. Sinh viên chỉ thấy ticket của mình và không thấy ghi chú nội bộ. Ticket `confidential` chỉ thành viên bộ phận nhận và ADMIN xem được.
6. Bối cảnh lưu kèm ticket chỉ gồm dữ liệu sinh viên được phép thấy và các đoạn tài liệu công khai; không lưu prompt hệ thống hay khóa API.
7. Mọi thay đổi trạng thái, gán và chuyển bộ phận đều có sự kiện kiểm toán.
8. Ý định nhạy cảm (nguy cơ tự hại) luôn hiện thông tin hỗ trợ khẩn cấp trước, không chờ ticket.

## 9. Giao diện

| Màn hình | Vai trò | Nội dung |
|---|---|---|
| `/candidate/support/new` | SV | Chọn bộ phận → loại yêu cầu (có mô tả ngắn và gợi ý "Hỏi chatbot trước" cho loại `inquiry`) → form động theo ô bắt buộc của loại. Nhận nháp từ chatbot qua tham số (đã điền sẵn) |
| Chat: thẻ nháp ticket | SV | Tóm tắt loại, bộ phận, tiêu đề; nút "Xem và gửi", "Không cần" |
| `/candidate/support` | SV | Danh sách ticket, trạng thái, hạn xử lý; trang chi tiết dạng hội thoại; đánh giá khi đóng |
| `/candidate/notifications` | SV | Thông báo khi cán bộ trả lời, yêu cầu bổ sung hoặc chuyển bộ phận |
| `/staff/tickets` (thay `/staff/handovers`) | Cán bộ | Hàng đợi theo bộ phận của mình; lọc theo trạng thái, loại, quá hạn; nút "Nhận xử lý" |
| Chi tiết ticket | Cán bộ | Trái: nội dung, các ô bắt buộc, hội thoại gốc và bối cảnh bot đã tìm. Phải: khung AI Copilot (nháp + trích dẫn), ô trả lời, ghi chú nội bộ, nút "Chuyển bộ phận", "Đưa vào FAQ", "Thiếu tài liệu" |
| `/admin/tickets/catalog` (sau) | Admin | Xem danh mục đang chạy; giai đoạn đầu chỉ đọc, sửa qua YAML |
| `/admin/...` thống kê | Admin | Ticket theo bộ phận và tuần, tỷ lệ gửi sai bộ phận, thời gian xử lý, FAQ sinh từ ticket, danh sách thiếu tài liệu |

Cán bộ CNTT cần một khu làm việc chỉ có ticket (không có quản lý tài liệu, FAQ). Bố cục tham khảo `DemoUiFlow/epu_system_ticket_flow_demo.html` và `epu_admin_ticket_resolution_flow.html`, nhưng dùng component và design system của `apps/web`.

## 10. Lộ trình triển khai

| Bước | Hạng mục | Nghiệm thu |
|---|---|---|
| T1 ✅ | `catalog.yaml` + loader; bổ sung các ý định *(mới)* vào `registry.yaml`; migration `0014`, ORM, `ticket_service`, API danh mục + sinh viên + cán bộ (chưa có AI) | Test: SV không thấy ticket người khác; tạo trùng bị chặn; thiếu ô bắt buộc bị từ chối; cán bộ chỉ thấy hàng đợi bộ phận mình; ticket `confidential` bị ẩn đúng; danh mục khớp registry; schema khớp ORM |
| T2 ✅ | Form `/candidate/support/new` theo danh mục, `/candidate/support`, hàng đợi `/staff/tickets`, chi tiết ticket, chuyển bộ phận, thông báo trong ứng dụng | Đi hết vòng đời `open → closed` trên giao diện thật cho cả ba bộ phận, kể cả một lần chuyển bộ phận |
| T3 | Chatbot hướng dẫn: chọn loại từ ý định, hỏi phần thiếu, `ticket_draft`, thẻ "Xem và gửi", lời mời đăng nhập cho khách | Từ câu "em mất thẻ sinh viên" → nháp `ctsv.the_sinh_vien` đúng bộ phận; từ một câu bot không có căn cứ → nháp `<bộ phận>.khac`; các ca ranh giới ở §3.3 hỏi đúng câu phân biệt |
| T4 | AI phía cán bộ: soạn nháp trả lời, gợi ý bộ phận khác | Nháp luôn có trích dẫn hoặc nói rõ không có căn cứ; không tự gửi |
| T5 | Đề xuất FAQ từ ticket, đánh dấu thiếu tài liệu | Câu hỏi tương tự sau khi duyệt FAQ được bot trả lời bằng FAQ |
| T6 | Thống kê cho admin, kịch bản demo và số liệu cho báo cáo | Có biểu đồ tỷ lệ chuyển cán bộ, tỷ lệ gửi đúng bộ phận, FAQ sinh từ ticket |

T1–T2 là phần tối thiểu để có hệ thống ticket chạy được độc lập.

**Đã làm (2026-12-12):** T1: `apps/api/app/services/tickets/` (`catalog.yaml` 3 bộ phận, 35 loại; `catalog.py`; `service.py`), Alembic `0014_support_tickets`, `api/routes/tickets.py` (18 đường dẫn), bucket `ticket-attachments`, vai trò `IT_SUPPORT`; test `test_ticket_schema.py`, `test_tickets_live.py`. T2: `apps/web/src/lib/tickets.ts`, `services/ticketService.ts`, `components/tickets/TicketUi.tsx`; trang `/candidate/support` (danh sách), `/candidate/support/new` (chọn bộ phận → loại → ô động, đính kèm; nhận sẵn `type`, `subject`, `body`, `conversation` qua query để T3 dẫn sang), `/candidate/support/[id]` (trao đổi, bổ sung, hủy, đánh giá và đóng), `/candidate/notifications` (thông báo trong ứng dụng), `/staff/tickets` (hàng đợi, số liệu làm bộ lọc nhanh, nhận xử lý), `/staff/tickets/[id]` (trả lời, yêu cầu bổ sung, ghi chú nội bộ, ưu tiên, đổi loại, chuyển bộ phận, đính kèm); `/staff/handovers` chuyển hướng sang `/staff/tickets`; `IT_SUPPORT` chỉ thấy ticket và chat thử. Test `apps/web/tests/tickets.test.ts`. Chưa nghiệm thu vòng đời trên trình duyệt. T3 cần giai đoạn I2 của ý định để chạy đủ (§7.1). T4–T5 là phần AI làm nên giá trị đồ án.

## 11. Chỉ số đo cho báo cáo

- **Tỷ lệ chuyển cán bộ:** số lượt `handover` trên tổng số lượt hỏi, theo tuần.
- **Tỷ lệ tự giải quyết:** câu hỏi `inquiry` bot trả lời được mà không cần ticket.
- **Độ chính xác chọn bộ phận:** ticket từ chatbot mà `suggested_unit_code` trùng bộ phận cuối cùng xử lý (không bị sinh viên đổi, không bị chuyển).
- **Tỷ lệ nháp của bot được gửi:** nguyên văn, có sửa (`bot_draft_edited`), hay bỏ đi.
- **Thời gian phản hồi đầu tiên** và **thời gian giải quyết** theo bộ phận; tỷ lệ đúng hạn.
- **Tỷ lệ nháp AI trả lời được cán bộ dùng.**
- **FAQ sinh từ ticket** và **số lượt hỏi được các FAQ đó trả lời** về sau.
- **Điểm hài lòng** trung bình theo bộ phận.

Kịch bản thực nghiệm:
1. Bộ câu hỏi có nhãn loại yêu cầu và bộ phận đúng, gồm các ca ranh giới §3.3 → đo độ chính xác chọn loại và bộ phận của chatbot.
2. Lấy N câu khó mà bot hiện chuyển cán bộ; cán bộ xử lý và xuất bản FAQ; hỏi lại các biến thể → đo tỷ lệ trả lời được trước và sau.

## 12. Câu hỏi cần chốt

**Đã chốt ngày 2026-12-12 (phương án mặc định):** (1) học phí tạm do Học vụ nhận (`hoc_vu.hoc_phi`); (2) vai trò mới `IT_SUPPORT`, chỉ có quyền ticket; (3) hạn 48 giờ, 24 giờ cho sự cố CNTT và đăng ký học phần (giờ liên tục, chưa trừ ngày nghỉ); (4) cho đính kèm PDF/JPG/PNG, 10 MB mỗi tệp, tối đa 10 tệp, bucket riêng; (5) chỉ thông báo trong ứng dụng; (6) tự đóng sau 7 ngày. Câu 7 và cách bot hỏi phần còn thiếu (§7.1: hỏi trong chat hay để sinh viên điền form) còn mở.

1. **Học phí** (mức thu, hạn nộp, hoàn phí, nộp nhầm): bộ phận nào nhận? Miễn giảm học phí đã giao CTSV (`ctsv.che_do_chinh_sach`). Phần còn lại thường thuộc Phòng Kế hoạch – Tài chính, không nằm trong ba bộ phận. Lựa chọn: thêm bộ phận thứ tư, hoặc tạm để Học vụ tiếp nhận (`hoc_vu.hoc_phi`) rồi chuyển tiếp.
2. **Tài khoản cán bộ CNTT:** thêm vai trò mới (ví dụ `IT_SUPPORT`, chỉ có quyền ticket), hay dùng vai trò sẵn có kèm thành viên bộ phận `cntt`? Đề xuất: vai trò mới, vì `ACADEMIC_STAFF` mở cả quản lý tài liệu và FAQ.
3. **Hạn xử lý** theo từng loại yêu cầu (đề xuất mặc định 48 giờ làm việc; sự cố CNTT và đăng ký học phần 24 giờ).
4. **Đính kèm file** (ảnh minh chứng, ảnh chụp lỗi): cho phép không? Nếu có, dùng bucket riêng, giới hạn kích thước và định dạng. Nhiều loại ở §3.2 cần minh chứng.
5. **Thông báo:** chỉ trong ứng dụng, hay gửi thêm email?
6. **Tự đóng:** ticket `answered` tự đóng sau bao nhiêu ngày nếu sinh viên không phản hồi (đề xuất 7 ngày)?
7. **Danh mục 34 loại** ở §3.2 cần đại diện từng phòng xác nhận tên gọi, ô bắt buộc và loại nào thực tế phòng có xử lý.

## 13. Lịch sử thay đổi

- **2026-12-02:** bản đầu: ticket là nhánh chuyển cán bộ của chatbot, một hàng đợi chung.
- **2026-12-10:** tách ticket thành module độc lập; chatbot đóng vai hướng dẫn và soạn nháp; ba bộ phận (CTSV, Học vụ, CNTT) với danh mục loại yêu cầu dạng cấu hình; thêm nhóm `inquiry / request / incident / confidential`, chuyển bộ phận, ticket bảo mật; migration đổi sang `0014`; câu hỏi "gán theo phòng ban hay hàng đợi chung" đã chốt (theo bộ phận, có hàng đợi chung dự phòng).
- **2026-12-12:** T1 và T2 xong; chốt câu hỏi 1–6 ở §12.
