# Thư mục Demo UI Flows — EPU Academic AI & Ticket Resolution System

Thư mục này lưu trữ các bản demo HTML tương tác và video mô phỏng chuyển động giao diện (UI Flows) phục vụ trực quan hóa các chức năng của đồ án tốt nghiệp Trường Đại học Điện lực (EPU).

---

## Danh sách các Flow Demo hiện có

### 1. [epu_admin_ticket_resolution_flow.html](./epu_admin_ticket_resolution_flow.html)
- **Tên flow:** Video UI Flow Quản trị viên / Cán bộ Đào tạo tiếp nhận & xử lý Ticket End-to-End.
- **Nội dung:** Mô phỏng quy trình cán bộ mở hàng đợi `/admin/handovers`, tiếp nhận ticket `#TK-0842` xin mở lớp ghép môn Kỹ thuật nhiệt, dùng AI Copilot thẩm định sĩ số & quy chế Điều 14, tự sinh mã xác nhận và phê duyệt xuất thành FAQ mới cho Chatbot Ebot.
- **Tính năng đặc biệt:** Hỗ trợ 2 chế độ: *Video tự động (có chuột ảo 🖱️ lướt click)* và *Chế độ tự do click thao tác*. Kèm bảng đặc tả kỹ thuật Database & API ở cuối trang.

### 2. [epu_system_ticket_flow_demo.html](./epu_system_ticket_flow_demo.html)
- **Tên flow:** Bản Demo Tương tác 3 Góc Nhìn Khớp 100% Giao diện Hệ Thống Hiện Tại.
- **Nội dung:** Thiết kế pixel-perfect theo giao diện Next.js hiện tại của EPU với 3 tab chuyển đổi góc nhìn:
  1. *Chatbot Sinh viên:* Có nút bấm 1 chạm tạo ticket trong khung chat.
  2. *Cổng Quản lý Ticket Sinh viên (`/candidate/support`):* Xem danh sách đơn từ và đồng hồ đếm ngược SLA.
  3. *Bàn làm việc Cán bộ (`/staff/handovers`):* Bảng tiếp nhận và khung AI Copilot soạn sẵn câu trả lời.

### 3. [academic_ticket_ui_flow_simulation.html](./academic_ticket_ui_flow_simulation.html)
- **Tên flow:** Video Mô phỏng Trực quan 5 Cảnh Vận hành Ngầm của AI.
- **Nội dung:** Trình chiếu video 5 cảnh tổng thể từ khâu sinh viên hỏi chatbot, AI tự động điền đơn & pre-check, AI Auto-Triage phân loại & gán SLA, cán bộ duyệt, đến vòng lặp tự học nạp ngược vào RAG.

---

## Cách sử dụng
- Click đúp vào bất kỳ file `.html` nào để mở trực tiếp trên Google Chrome, Microsoft Edge hoặc trình duyệt bất kỳ.
- Không cần cài đặt server hay môi trường phức tạp; tất cả đều là file HTML tự chứa (self-contained) với giao diện Dark Mode chuẩn EPU.
