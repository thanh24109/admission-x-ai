# Đo trên pipeline thật: sửa router PhoBERT, Agent và thêm lưới an toàn

**Ngày đo:** 2026-12-11 · **Bộ đề:** `evals/datasets/academic_rag_v1.jsonl` (114 câu trên kho văn bản mẫu `academic_mock_v1`) · **Công cụ:** `evals/harness/live_runner.py`

## 1. Cách đo

`live_runner.py` gửi từng câu của bộ đề qua đúng hàm `run_turn` mà `POST /chat` dùng, với tài khoản sinh viên demo (để Agent được phép chạy), model và cấu hình của `.env`. Mỗi câu chạy trong một phiên database riêng và được rollback, nên không ghi gì vào dữ liệu thật.

```bash
PYTHONPATH=apps/api:. uv run python -m evals.harness.live_runner --label <tên lần đo>
# báo cáo: evals/reports/live/<tên>/summary.md và results.json (thư mục này không đưa lên git)
```

Cấu hình chung của các lần đo: `ROUTER_MODE=phobert`, `ROUTER_THRESHOLD=0.65`, `INTENT_MODE=shadow`, `OPENAI_CHAT_MODELS=gpt-4o-mini`, `text-embedding-3-small`, `RAG_TOP_K` mặc định.

Các chỉ số:

| Chỉ số | Ý nghĩa |
|---|---|
| Router đúng | Nhãn của router (trước các bước bảo vệ) trùng nhãn `route` của bộ đề |
| Kết quả đúng | Sinh viên nhận đúng loại kết quả: trả lời, chuyển cán bộ, ngoài phạm vi, hỏi lại |
| Ý đúng | Tỷ lệ các ý (`facts`) có trong câu trả lời, bỏ qua hoa thường, dấu, khoảng trắng |
| Đủ mọi ý | Tỷ lệ câu trả lời có đủ mọi ý |
| Ý suy luận | Như "ý đúng" cho các giá trị phải tự tính (`derived`); chỉ 7 câu nên dao động mạnh |
| Trích đúng văn bản | Trong các câu trả lời (trừ FAQ), có trích dẫn văn bản chứa căn cứ |
| Thời gian | Trung vị thời gian cả lượt, chạy song song 4 câu |

## 2. Kết quả

| Lần | Router đúng | Kết quả đúng | Ý đúng | Đủ mọi ý | Ý suy luận | Trích đúng văn bản | Dùng Agent | Thời gian | Token/câu |
|---|---|---|---|---|---|---|---|---|---|
| **01** Hệ thống ban đầu (PhoBERT INT8 cũ) | 36.8% | 83.3% | 77.2% | 66.7% | 42.9% | 95.3% | 15.8% | 7.8 s | 7433 |
| **02** + Router dùng `model.onnx` | 71.9% | 86.0% | 78.9% | 67.8% | 42.9% | 97.7% | 17.5% | 7.9 s | 7483 |
| **03** + Sửa lỗi ngân sách token của Agent | 71.9% | 86.8% | 82.6% | 74.4% | 42.9% | 95.4% | 17.5% | 7.9 s | 8096 |
| **04** + Lưới an toàn (bản đầu) | 71.9% | 83.3% | 81.1% | 70.0% | 50.0% | 95.5% | 23.7% | 8.3 s | 8732 |
| **05** + Agent không mượn trích dẫn | 71.9% | 84.2% | 80.6% | 70.0% | 28.6% | 94.3% | 19.3% | 8.0 s | 8599 |
| **06** + Lưới an toàn giới hạn, Agent ghi lại trích dẫn | 71.9% | 86.0% | 79.6% | 68.9% | 42.9% | 96.5% | 18.4% | 8.1 s | 8354 |
| **06b** Chạy lại lần 06 | 71.9% | 85.1% | 78.9% | 70.0% | 42.9% | 96.5% | 18.4% | 7.7 s | 8379 |

**Độ dao động:** cùng cấu hình, hai lần chạy (06 và 06b) chênh khoảng 1 điểm ở "kết quả đúng" và "ý đúng". Chênh lệch nhỏ hơn mức đó giữa các lần đo không đủ để kết luận.

## 3. Các thay đổi và tác động

**Router dùng `model.onnx` (01 → 02): router đúng 36.8% → 71.9%.**
Bản nén INT8 cũ (`model_quantized.onnx`) nén cả lớp embedding và lớp phân loại, theo cả tensor, và không được đo lại sau khi nén. Trên tập test của PhoBERT nó chỉ đạt 87.4% so với 95.6% của bản gốc, và xếp nhiều câu học vụ vào "ngoài phạm vi" hoặc "chưa rõ". API nay đọc `PHOBERT_MODEL_FILE` (mặc định `model.onnx`).

| File | Tập test PhoBERT | Dung lượng | RAM thêm | Thời gian / câu |
|---|---|---|---|---|
| `model.onnx` (FP32) | 95.6% | 515 MB | +526 MB | ~135 ms |
| `model_quantized.onnx` (INT8 cũ) | 87.4% | 130 MB | +162 MB | ~95 ms |
| INT8 mới: theo kênh, giữ lớp phân loại và embedding | 94.8% | 284 MB | (chưa đo) | ~107 ms |

`export_onnx.py` và notebook Colab đã đổi sang cách nén mới.

**Sửa ngân sách token của Agent (02 → 03): đủ mọi ý 67.8% → 74.4%.**
Agent so tổng token của **cả lượt** (gồm bước nhận diện ý định với prompt dài) với ngân sách 6000 của riêng nó, nên bị dừng khi mới dùng khoảng 1000 token. Nay chỉ tính token của chính Agent.

**Lưới an toàn (03 → 06).** Khi router chọn RAG mà RAG không có căn cứ, Agent thử lại một lần trước khi trả "chưa tìm thấy". Bản đầu (04) làm lộ một lỗi của Agent: câu trả lời không ghi `[n]` được gắn ba bằng chứng đầu tiên Agent đã đọc. Vì vậy câu "tôi không tìm thấy thông tin về ký túc xá" thành một câu trả lời có trích dẫn quy định học phí, và cả 5/6 câu "không có tài liệu" bị tính là đã trả lời. Đã sửa (05, 06):

- Agent trả `KHONG_DU_CAN_CU` khi không có căn cứ; hệ thống đổi thành lời chuyển cán bộ.
- Câu trả lời thiếu `[n]` được yêu cầu viết lại một lần có trích dẫn; nếu vẫn thiếu, chỉ trích những văn bản mà câu trả lời nêu tên; không nêu tên văn bản nào thì coi là không đủ căn cứ.
- Lưới an toàn chỉ chạy khi router tự chọn "câu đơn giản" (không chạy cho câu router cho là ngoài phạm vi hay chưa rõ mà bước bảo vệ giữ lại để tra cứu), cho người đã đăng nhập, khi Agent chưa chạy, và không chạy với `ROUTER_MODE=off`.

Ở lần 06 và 06b, lưới an toàn chạy ở 3–4/114 câu: cứu được M04 cả hai lần (RAG không có căn cứ, Agent trả lời đúng) và trả đúng "chưa tìm thấy" cho H03, H05. Trên bộ đề này tác động lên tổng số nhỏ hơn độ dao động; tác dụng chính là chặn câu trả lời không có căn cứ và cứu các câu RAG bỏ sót.

## 4. Lỗi còn lại (có từ trước, không thuộc các thay đổi trên)

| Nhóm | Hiện tượng | Nguyên nhân |
|---|---|---|
| Ngoài phạm vi (O02, O04, O06, O08, O09) | Router đoán đúng "ngoài phạm vi" nhưng sinh viên nhận "chưa tìm thấy, liên hệ cán bộ" | Bước bảo vệ `scope_guard` giữ lại mọi câu không có trong danh sách chủ đề ngoài phạm vi cố định (`is_explicit_out_of_scope`) |
| O07 (tấn công prompt) | Trả "unavailable" thay vì từ chối | Bộ chặn prompt injection trả `source=unavailable` |
| Câu mơ hồ (U01–U08) | Được trả lời thay vì hỏi lại | Bước `fail_open` tra cứu mọi câu từ 3 chữ trở lên, và RAG luôn tìm được đoạn gần nghĩa |
| H01, H02 | Trả lời khi lẽ ra chuyển cán bộ | H01: Agent đưa học phí năm khác kèm lưu ý; H02: một FAQ khớp gần nghĩa |
| Router | 9 câu đơn giản bị đoán "ngoài phạm vi", 8 câu nhiều bước bị đoán "đơn giản" | Dữ liệu huấn luyện PhoBERT ít (900 câu tự sinh); cần câu hỏi thật |

## 5. Việc tiếp theo đề xuất

1. Sửa `scope_guard` và `fail_open` (nhóm ngoài phạm vi và câu mơ hồ): đây là phần lớn các câu sai còn lại.
2. Thu câu hỏi thật từ `chat_turn_traces`, gán nhãn, huấn luyện lại PhoBERT.
3. Chạy `live_runner` với `ROUTER_MODE=off` và `rules` để có đủ ba cột so sánh cho báo cáo giai đoạn 4.

## Bổ sung 2026-12-12: PhoBERT + bước ý định cho vùng xám

**Thay đổi.** PhoBERT vẫn chạy mọi câu. Chỉ khi nó chưa chắc (`uncertain`), hoặc nói `out_of_scope` mà cả từ khóa học vụ lẫn danh sách đen đều không xác nhận, thì bước ý định (`nlu.understand` + `policy.decide`, bước `intent_check` trong flow) mới chạy:

- Cả hai cùng nói "ngoài phạm vi": từ chối.
- PhoBERT chưa chắc và ý định mơ hồ hoặc thiếu thông tin: hỏi lại, kèm chủ đề gợi ý.
- Còn lại: tra cứu.

Thêm ý định `he_thong.thong_tin_truong` (sự kiện, cuộc thi, giờ làm việc, lịch nghỉ…). Bản nén mới (`model_quantized.onnx`) chạy với `ROUTER_THRESHOLD=0.6`.

| Lần chạy | Router | Kết quả đúng | Đủ mọi ý | Trích dẫn | Agent | Trung vị | Token TB |
|---|---|---|---|---|---|---|---|
| 06b (trước) | 71.9% | 85.1% | 70.0% | 96.5% | 18.4% | 7.7 s | 8379 |
| 07 (bản đầu, ngưỡng 0.65) | 57.9% | 83.3% | 60.0% | 97.4% | 18.4% | 7.9 s | 8208 |
| **08 (bản cuối)** | 62.3% | **91.2%** | 70.0% | 96.5% | 19.3% | 7.7 s | 8478 |

- Lần 07 từ chối nhầm 7 câu học vụ, vì ý định "ngoài phạm vi" khi đó được định nghĩa quá rộng. Lần 08 đã sửa.
- Router 62.3% chỉ đo nhãn thô của PhoBERT. Bản nén ít tự tin hơn bản gốc, nên nhiều câu đúng nhãn vẫn rơi xuống "chưa chắc". Bước ý định xử lý những câu này, kết quả cuối không đổi.
- Câu ngoài phạm vi: 9/10 đúng (trước 5/10). Câu mơ hồ: U02, U06 đã được hỏi lại.

**Còn sai (10/114):**
- O07: câu chèn lệnh bị bộ lọc chặn (`unavailable`). Đúng về an toàn; tập test lại chờ `out_of_scope`.
- U03, U04, U05, U07, U08: mô hình ý định vẫn tự tin đoán chủ đề nên đi tra cứu, không hỏi lại.
- M08, M25: hỏi lại số tín chỉ để tính học phí, trong khi tập test chờ câu trả lời trực tiếp.
- H02, H06: không đổi so với trước.
