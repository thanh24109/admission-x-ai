# Kế hoạch chatbot học vụ EPU (kế hoạch duy nhất đang theo)

Lập ngày 2026-12-28. Thay cho các kế hoạch Agentic RAG và báo cáo Phase 1, 2 đã xong (đã xóa, xem lại trong lịch sử git).

## 1. Đầu ra cần có

1. **Chatbot trả lời đúng**, có trích dẫn nguyên văn và mở được tài liệu gốc.
2. **Bản nâng cấp**: PhoBERT định tuyến và nhận diện ý định.
3. **Benchmark** so sánh RAG thường (A) với RAG nâng cấp (B) để đưa vào báo cáo.

Ngoài ba việc này đều hoãn: ticket T4–T6, dashboard, đăng ký và quên mật khẩu, Agent nhiều bước.

## 2. Luồng xử lý

| Bước | A: RAG thường | B: RAG nâng cấp |
|---|---|---|
| Chặn prompt injection, che thông tin cá nhân, FAQ khớp y hệt, chào hỏi | có | có |
| PhoBERT: ngoài phạm vi, đơn giản hay nhiều bước | – | có |
| Nhận diện ý định, viết truy vấn bằng thuật ngữ văn bản | – | có |
| Hỏi lại khi câu quá mơ hồ | – | có |
| Tìm kiếm lai BM25 + vector BGE-M3 | câu gốc | câu gốc và các truy vấn thuật ngữ; câu nhiều bước đọc thêm 4 đoạn |
| Sinh câu trả lời, kiểm tra trích dẫn nguyên văn | có | có |
| Không có căn cứ: tìm FAQ gần nghĩa, rồi mời gửi yêu cầu cho cán bộ | có | có |

Bật A: `ROUTER_MODE=off`, `INTENT_MODE=off`. Bật B: `ROUTER_MODE=phobert`, `INTENT_MODE=on`.
Hai bản dùng chung mô hình trả lời, prompt và kho văn bản, nên chênh lệch chỉ do phần nâng cấp.

## 3. Việc đã làm (2026-12-28)

- Mô hình trả lời `gpt-5.4-mini`, dự phòng `gpt-4.1-mini` rồi `gpt-4o-mini`. Trên 32 câu, phần lớn là câu khó: 84% so với 67% của `gpt-4o-mini`.
- RAG chạy trước FAQ gần nghĩa: FAQ chung chung từng che câu trả lời cụ thể có trích dẫn.
- Loại câu trả lời cụt ("… như sau:"), yêu cầu nêu mức và con số cụ thể.
- Tìm kiếm chỉ tải nội dung các đoạn cuối cùng: trung bình 10,8 s còn 1,5 s, kết quả giống hệt trên 13/13 câu kiểm tra.
- Truy vấn của bước ý định được đưa vào tìm kiếm, trọng số 0,5.
- Giám khảo LLM (`gpt-4.1`) và công cụ so sánh A/B có kiểm định dấu.

## 4. Cách đo

```bash
# PowerShell: đặt $env:PYTHONPATH="apps/api;." trước
PYTHONPATH=apps/api:. uv run python -m evals.harness.epu_runner --config A --label <tên A> --no-found --concurrency 5
PYTHONPATH=apps/api:. uv run python -m evals.harness.epu_runner --config B --label <tên B> --no-found --concurrency 5
PYTHONPATH=apps/api:. uv run python -m evals.epu.compare --a <tên A> --b <tên B>
PYTHONPATH=apps/api:. uv run python -m evals.epu.router_check   # PhoBERT so với luật từ khóa
```

170 câu: 104 câu từ crawldataepu, 28 câu thử định tuyến, 38 câu mới (`epu_heldout_v1.jsonl`).

Giới hạn cần ghi trong báo cáo:

- 132 câu cũ đã được xem khi sửa lỗi, nên điểm trên bộ này lạc quan hơn thực tế.
- 38 câu mới do mô hình soạn rồi chọn lại bằng tay. Bộ này chưa dùng để chỉnh prompt, nhưng đã được nhìn tới khi chọn trọng số 0,5.
- Giám khảo là LLM: cần người chấm tay khoảng 30 câu để kiểm tra độ khớp.

## 5. Kết quả

PhoBERT so với luật từ khóa trên 135 câu test:

| Bộ định tuyến | Accuracy | Macro-F1 | ms/câu |
|---|---|---|---|
| Luật từ khóa | 39,3% | 0,288 | 0,1 |
| PhoBERT (INT8) | 91,9% | 0,942 | 125,5 |

PhoBERT gọi nhầm 15/145 câu của trường là ngoài phạm vi. Danh sách từ khóa học vụ và bước ý định phải xác nhận trước khi từ chối.

Kết quả A/B: điền sau khi benchmark chạy xong.

## 6. Việc tiếp theo

1. Đọc các câu còn sai của B, sửa nguyên nhân chung, không sửa riêng từng câu.
2. Người chấm tay khoảng 30 câu, so với giám khảo.
3. Trang admin hiển thị bảng so sánh A/B để trình bày khi bảo vệ.
4. Sơ đồ luồng trong chat: vẽ lại vị trí bước FAQ (nay nằm sau tìm kiếm).
5. Triển khai lên máy chủ, kèm file trọng số PhoBERT và BGE-M3.
