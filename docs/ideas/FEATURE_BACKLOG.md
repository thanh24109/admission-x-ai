# Kho ý tưởng tính năng (Feature Backlog)

**Lập ngày:** 2026-12-02. Đây là danh sách brainstorm, chưa phải cam kết triển khai. Mỗi ý có:
- **Công sức:** S (vài ngày), M (1–2 tuần), L (trên 2 tuần).
- **Phụ thuộc:** phần cần có trước khi làm được.

Mỗi ý chỉ thêm vào `docs/<chủ đề>/PLAN.md` khi đã chốt làm.

Đã có kế hoạch riêng: **Vòng ticket khép kín** (`docs/tickets/PLAN.md`), **Benchmark Giai đoạn 4** (`docs/agentic-rag/PLAN.md`).

---

## A. Sinh viên: hỏi đáp và tự phục vụ

| # | Tính năng | Mô tả | Công sức | Phụ thuộc |
|---|---|---|---|---|
| A1 | **Công cụ tính toán học vụ** | Agent gọi hàm tính toán cố định: GPA hệ 4/10, xếp loại, điều kiện học bổng, điều kiện tốt nghiệp, cảnh báo học vụ. SV nhập số liệu, agent đối chiếu quy chế và giải thích từng bước | M | Tool registry; ngưỡng lấy từ quy chế mock/thật |
| A2 | **Hướng dẫn thủ tục từng bước + điền đơn** | Bảo lưu, rút học phần, phúc khảo, xin giấy xác nhận: agent hỏi lần lượt từng trường thông tin rồi xuất DOCX từ mẫu đơn | M | Mẫu đơn của trường |
| A3 | **Câu hỏi gợi ý theo ngữ cảnh** | Sau mỗi câu trả lời, gợi ý 2–3 câu hỏi tiếp theo liên quan (ví dụ hỏi học bổng → "Điều kiện giữ học bổng?") | S | — |
| A4 | **Xem nguyên văn điều khoản** | Bấm vào trích dẫn để mở đúng đoạn trong văn bản gốc (trang PDF và tô sáng đoạn) | M | `document_sections`, trang nguồn đã có |
| A5 | **Giải thích thuật ngữ** | Rê chuột hoặc bấm vào "tín chỉ tích lũy", "học phần tiên quyết"… để xem định nghĩa trích từ quy chế | S | Bảng thuật ngữ |
| A6 | **So sánh quy định** | "So sánh điều kiện học bổng loại giỏi và xuất sắc": agent trả lời bằng bảng so sánh có trích dẫn | S | Agent đã có; chỉ cần định dạng bảng |
| A7 | **Lưu và chia sẻ câu trả lời** | Ghim câu trả lời quan trọng, xuất PDF hoặc tạo link chia sẻ (chỉ phần câu trả lời công khai) | S | — |
| A8 | **Hỏi bằng giọng nói** | Chuyển giọng nói thành văn bản cho câu hỏi (Web Speech API hoặc Whisper) | S | — |
| A9 | **Hỏi bằng ảnh** | Chụp thông báo hoặc bảng điểm rồi hỏi "cái này nghĩa là gì?"; dùng Gemini VLM có sẵn | M | VLM pipeline đã có |
| A10 | **Chế độ khách** | Khách chưa đăng nhập hỏi được câu công khai với giới hạn số lượt/giờ, có lời mời đăng nhập | S | Rate limit |

## B. Sinh viên: chủ động và cá nhân hóa

| # | Tính năng | Mô tả | Công sức | Phụ thuộc |
|---|---|---|---|---|
| B1 | **Lịch và hạn chót học vụ** | Trích mốc thời gian từ thông báo (đăng ký học phần, nộp học phí, thi) thành lịch, có nhắc trước hạn | M | Trích ngày tháng khi index |
| B2 | **Theo dõi chủ đề** | SV đăng ký theo dõi "học bổng", "học phí"…; có văn bản mới hoặc sửa đổi thì nhận thông báo | M | Thông báo; C2 |
| B3 | **Hồ sơ học vụ tự khai** | SV tự nhập khóa, ngành, số tín chỉ, GPA để bot trả lời đúng trường hợp của mình mà không cần kết nối hệ thống đào tạo | S | A1 |
| B4 | **Bộ nhớ dài hạn** | Bot nhớ thông tin SV đã nói ở các hội thoại trước (khóa, ngành), có trang để xem và xóa | M | Chính sách quyền riêng tư |
| B5 | **Lộ trình tốt nghiệp** | Từ hồ sơ tự khai, liệt kê những điều kiện còn thiếu để tốt nghiệp (tín chỉ, chuẩn ngoại ngữ, GDQP…) | L | A1, B3, chương trình đào tạo |
| B6 | **Bản tin tuần** | Tóm tắt các thông báo mới trong tuần liên quan tới SV | S | Crawler sv.epu đã có |

## C. Quản trị tri thức (admin, cán bộ)

| # | Tính năng | Mô tả | Công sức | Phụ thuộc |
|---|---|---|---|---|
| C1 | **Phát hiện lỗ hổng tri thức** | Gom nhóm các câu bị chuyển cán bộ, đánh giá thấp hoặc hỏi lại → danh sách chủ đề thiếu tài liệu, kèm câu hỏi mẫu | M | `chat_turn_traces`; đánh dấu thiếu tài liệu của ticket |
| C2 | **So sánh phiên bản quy chế** | Bản mới so với bản cũ: điều nào sửa, thêm, bỏ; tóm tắt thay đổi bằng LLM | M | `document_versions`, `document_sections` |
| C3 | **Phát hiện mâu thuẫn** | Khi nạp tài liệu mới, agent tìm quy định trái với văn bản đang hiệu lực và cảnh báo ở bước duyệt | M | Retrieval theo section |
| C4 | **Hiệu lực văn bản** | Ngày hiệu lực, ngày hết hiệu lực, "văn bản thay thế"; tự loại văn bản hết hiệu lực khỏi tìm kiếm | S | Thêm cột vào `knowledge_documents` |
| C5 | **Gợi ý metadata khi tải lên** | AI đọc trang đầu để đề xuất tiêu đề, số hiệu, ngày ban hành, danh mục | S | Pipeline trích xuất |
| C6 | **Sinh FAQ từ tài liệu** | Từ văn bản đã index, AI đề xuất các cặp hỏi–đáp để cán bộ duyệt | M | — |
| C7 | **Kiểm thử hồi quy khi index lại** | Index lại một tài liệu thì tự chạy các câu golden liên quan và cảnh báo nếu kết quả kém đi | M | B11 live runner |
| C8 | **Duyệt câu trả lời bị đánh giá thấp** | Hàng đợi các câu bị 👎 kèm trace; cán bộ sửa thành FAQ hoặc đánh dấu lỗi tài liệu | S | Feedback đã có |

## D. Cán bộ học vụ

| # | Tính năng | Mô tả | Công sức | Phụ thuộc |
|---|---|---|---|---|
| D1 | **Mẫu câu trả lời nhanh** | Thư viện câu trả lời mẫu có biến (`{ten_sv}`, `{han_nop}`) dùng trong ticket | S | Ticket |
| D2 | **Gộp ticket trùng** | Phát hiện nhiều SV hỏi cùng một vấn đề, trả lời một lần cho cả nhóm | M | Ticket, embedding |
| D3 | **Thông báo hàng loạt** | Cán bộ soạn thông báo; AI gợi ý đối tượng nhận (khóa, ngành) và kiểm tra nội dung so với quy chế | M | B2, thông báo |
| D4 | **Bảng điều khiển cán bộ thật** | Thay dashboard mock bằng số liệu thật: ticket theo trạng thái, quá hạn, chủ đề nóng trong tuần | M | Ticket, traces |
| D5 | **Bàn giao ca** | Cán bộ vắng thì chuyển hàng đợi cho người khác, có ghi chú | S | Ticket |

## E. Admin và vận hành hệ thống

| # | Tính năng | Mô tả | Công sức | Phụ thuộc |
|---|---|---|---|---|
| E1 | **Dashboard vận hành AI** | Số lượt hỏi, phân bố route, độ trễ, token và chi phí theo ngày, tỷ lệ chuyển cán bộ | M | `chat_turn_traces` |
| E2 | **Xem lại từng lượt (trace viewer)** | Mở một lượt hỏi để xem router quyết định gì, agent gọi tool nào, tìm được đoạn nào | S | traces |
| E3 | **Cấu hình chatbot thật** | Thay trang `/admin/ai-config` mock: chỉnh ngưỡng, `ROUTER_MODE`, model, lời chào, câu từ chối… lưu DB, có lịch sử thay đổi | M | — |
| E4 | **Giới hạn và hạn mức** | Rate limit theo người dùng và vai trò; ngân sách token theo ngày; cảnh báo khi vượt | S | — |
| E5 | **A/B test cấu hình** | Chia lưu lượng giữa hai cấu hình (ví dụ rules vs phobert), so sánh chỉ số thực tế | M | E1, E3 |
| E6 | **Xuất báo cáo định kỳ** | Báo cáo tháng (PDF/Excel) về câu hỏi nhiều nhất, chủ đề thiếu, hiệu quả cán bộ | S | E1, D4 |
| E7 | **Ma trận quyền thật** | Trang `/admin/users/roles` đang mock: lưu quyền vào DB thay cho `core/permissions.py` cứng | L | — |

## F. Tài khoản và nền tảng

| # | Tính năng | Mô tả | Công sức | Phụ thuộc |
|---|---|---|---|---|
| F1 | **Quên/đặt lại mật khẩu** | Trang đã có nhưng API chưa có; gửi email chứa link có hạn | S | Dịch vụ email |
| F2 | **Đăng nhập bằng tài khoản trường** | SSO / Google Workspace của trường thay mật khẩu riêng | M | Thông tin SSO của trường |
| F3 | **Thông báo trong ứng dụng** | Hạ tầng chung cho ticket, theo dõi chủ đề, hạn chót: chuông thông báo, trang thông báo, đánh dấu đã đọc | M | — |
| F4 | **Trả lời dạng stream** | Hiển thị câu trả lời dần dần (SSE) thay vì chờ hết | M | — |
| F5 | **Song ngữ** | Trả lời bằng tiếng Anh cho sinh viên quốc tế, trích dẫn vẫn là văn bản tiếng Việt | S | — |
| F6 | **Ứng dụng di động / PWA** | Cài lên điện thoại, nhận thông báo đẩy | M | F3 |
| F7 | **Widget nhúng** | Nhúng khung chat vào cổng sv.epu.edu.vn | S | Chế độ khách A10 |
| F8 | **Kênh Zalo / Messenger** | Hỏi bot qua Zalo OA | L | Tài khoản OA của trường |

---

## Gợi ý chọn cho đồ án

Mục tiêu là thể hiện ba chữ: **agentic**, **tự cải thiện**, **đo được**.

1. **Vòng ticket khép kín** (đã có kế hoạch), cộng **C1 lỗ hổng tri thức** và **C8 duyệt câu bị đánh giá thấp**: ba phần cùng dùng một bộ dữ liệu và cùng kể câu chuyện "hệ thống tự cải thiện".
2. **A1 công cụ tính toán học vụ**, cộng **B3 hồ sơ tự khai**: cho thấy agent làm được việc chứ không chỉ tra cứu; không cần kết nối dữ liệu của trường.
3. **E1 dashboard vận hành AI** và **E2 trace viewer**: dữ liệu đã có sẵn, phục vụ trực tiếp chương thực nghiệm và lúc bảo vệ.
4. Nếu còn thời gian: **C2 so sánh phiên bản quy chế** và **A4 xem nguyên văn điều khoản**, vì đều dễ demo và tận dụng pipeline tài liệu đã xây.

Nên để sau đồ án: B4/B5 (cần dữ liệu cá nhân và chính sách), E7, F2, F8 (phụ thuộc bên ngoài).
