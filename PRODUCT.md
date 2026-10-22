# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Sinh viên EPU**: Tra cứu và hỏi đáp về quy chế đào tạo, đăng ký/hủy học phần, điểm thi, phúc khảo, học phí, miễn giảm học phí, học bổng, điều kiện xét tốt nghiệp và các thủ tục biểu mẫu hành chính học vụ.
- **Cán bộ học vụ / Phòng Đào tạo**: Tiếp nhận và xử lý các câu hỏi phức tạp, nhạy cảm, câu hỏi chưa có quy định rõ ràng trong văn bản hoặc các trường hợp cần quyết định cá nhân thông qua hàng đợi bàn giao (HITL Handover Queue).
- **Quản trị viên**: Quản lý tài liệu học vụ, danh mục văn bản, kiểm soát phiên bản và trạng thái công bố (hiệu lực/hết hiệu lực), quản lý người dùng và theo dõi chất lượng trả lời của hệ thống RAG.

## Product Purpose

Cung cấp trợ lý AI hỏi đáp tài liệu học vụ chuẩn xác, đáng tin cậy cho sinh viên Trường Đại học Điện lực (EPU). Hệ thống hoạt động theo nguyên tắc Grounding First, chỉ trả lời dựa trên các văn bản quy chế, hướng dẫn chính thức đã được công bố và kiểm chứng, luôn trích dẫn nguồn văn bản (tên tài liệu, điều khoản, trang) và tự động bàn giao các yêu cầu vượt thẩm quyền hoặc thiếu căn cứ cho cán bộ học vụ phụ trách.

## Positioning

Khác với các chatbot AI thông thường có nguy cơ tạo thông tin ảo (hallucination) hoặc áp dụng nhầm phiên bản văn bản cũ/hết hiệu lực hay áp dụng sai khóa đào tạo, hệ thống Chatbot Học vụ EPU áp dụng guardrails an toàn nghiêm ngặt: chỉ đưa ra kết luận khi có bằng chứng từ văn bản có hiệu lực, từ chối võ đoán các điều kiện/thủ tục chưa ban hành, minh bạch nguồn gốc tài liệu và tích hợp quy trình Human-in-the-Loop (HITL) liền mạch tới cán bộ phụ trách.

## Operating Context

- Giao diện sinh viên: Cổng hỏi đáp trực tuyến tiện lợi, tra cứu lịch sử hội thoại, thư viện tài liệu học vụ cho phép tìm kiếm, lọc và xem trước văn bản PDF/DOCX (`/chat`, `/documents`).
- Giao diện cán bộ học vụ: Danh sách và hàng đợi xử lý ca bàn giao (`/staff/handovers`), kiểm tra nguồn gốc trích dẫn và phản hồi trực tiếp cho sinh viên.
- Giao diện quản trị: Bảng điều khiển quản lý văn bản, danh mục, phiên bản hiệu lực, kiểm soát người dùng và giám sát chất lượng AI (`/admin`).
- Kiến trúc xử lý: Next.js frontend kết nối FastAPI backend, điều phối qua LangGraph pipeline, truy xuất hybrid vector search trên Supabase pgvector và kiểm thử qua Agent-Harness (kế thừa nền tảng kỹ thuật từ Admission X AI).

## Capabilities and Constraints

- **Chức năng chính**: Phân loại ý định học vụ (quy chế đào tạo, học phần, thi/điểm, tốt nghiệp, học phí, học bổng, thủ tục hành chính), truy xuất RAG hybrid kết hợp reranking, sinh câu trả lời có trích dẫn nguồn, kiểm tra grounding, cổng kiểm duyệt độ tin cậy và tạo ticket bàn giao cán bộ học vụ khi thiếu căn cứ.
- **Ràng buộc an toàn**: 
  - Không bao giờ tự suy đoán hoặc tự đặt ra điều kiện tốt nghiệp, mức học phí, lịch thi, thời hạn hay số hiệu văn bản chưa công bố.
  - Phân biệt rõ ngày ban hành, ngày hiệu lực, trạng thái thay thế/hết hiệu lực và phạm vi áp dụng theo khóa, hệ đào tạo hoặc năm học.
  - Tối thiểu hóa việc thu thập dữ liệu cá nhân (Minimal PII); chỉ truy cập dữ liệu học vụ cá nhân khi có xác thực, phân quyền và cơ sở xử lý phù hợp.
  - Văn bản chỉ được đưa vào kho tri thức công khai sau khi đáp ứng quy trình kiểm duyệt và công bố chính thức.

## Brand Commitments

- **Tên hệ thống**: Hệ thống Chatbot hỏi đáp tài liệu học vụ — Trường Đại học Điện lực (EPU) (Academic Document Q&A Chatbot — EPU, kế thừa nền tảng kỹ thuật Admission X AI).
- **Tông giọng (Voice)**: Chuẩn mực, minh bạch, khách quan, chính xác, tôn trọng và đồng cảm với sinh viên.

## Evidence on Hand

- Văn bản quy chế đào tạo, quy định học vụ, thông báo chính thức của Trường Đại học Điện lực (EPU) lưu trữ trong kho tri thức tài liệu học vụ.
- Bộ câu hỏi và kịch bản kiểm thử học vụ chuẩn (Academic Golden Dataset) dùng cho Agent-Harness evals.

## Product Principles

1. **Grounding First**: Mọi kết luận về quy định học vụ phải dựa trên văn bản chính thức và có trích dẫn kiểm chứng được.
2. **Safety over Guessing**: Thà thừa nhận chưa có thông tin hoặc chuyển cán bộ hỗ trợ còn hơn trả lời sai lệch gây ảnh hưởng đến kết quả học tập và quyền lợi của sinh viên.
3. **Temporal & Scope Awareness**: Luôn tôn trọng ngày hiệu lực, trạng thái văn bản và phạm vi áp dụng (khóa học, hệ đào tạo, năm học).
4. **Seamless Academic Handover**: Bàn giao nhanh chóng, đầy đủ ngữ cảnh câu hỏi sang cán bộ Phòng Đào tạo khi AI thiếu căn cứ hoặc sinh viên cần quyết định cá nhân.
5. **Performance & Clean Craft**: Giao diện trực quan, tốc độ phản hồi nhanh, hỗ trợ xem văn bản trực tiếp và trải nghiệm người dùng tinh gọn, chuẩn mực.

## Accessibility & Inclusion

- Chuẩn WCAG AA cho độ tương phản màu sắc và kích thước vùng bấm (tap target).
- Tương thích tốt trên mọi thiết bị máy tính, máy tính bảng và di động của sinh viên.
