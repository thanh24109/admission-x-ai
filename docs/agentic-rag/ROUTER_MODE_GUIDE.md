# HƯỚNG DẪN CẤU HÌNH & VẬN HÀNH BỘ ĐỊNH TUYẾN ROUTER_MODE
## Kiến trúc Phân Luồng Thông Minh & Cơ Chế Dự Phòng (Fail-Safe Fallback)
### Dự án: Admission X AI – Trường Đại học Điện lực (EPU)

Tài liệu này hướng dẫn chi tiết cách thức vận hành, ý nghĩa nghiệp vụ của từng chế độ trong biến cấu hình `ROUTER_MODE` và cơ chế dự phòng an toàn (Zero-Downtime Fallback) của hệ thống Chatbot Trợ lý Học vụ & Tuyển sinh EPU.

---

## 1. Tổng Quan & Vị Trí Trong Kiến Trúc Hệ Thống

Trong kiến trúc **Agentic RAG**, bộ định tuyến đóng vai trò là **"Người điều phối giao thông thông minh" (Traffic Dispatcher)** đứng ngay tại cửa ngõ tiếp đón câu hỏi của sinh viên. 

Thay vì đưa mọi câu hỏi vào một luồng xử lý đơn điệu, bộ định tuyến phân tích ý định (Intent) trong mili-giây để kích hoạt đúng tài nguyên:
- **Câu hỏi tra cứu 1 điều khoản đơn giản:** Phân luồng sang **Standard RAG** (nhanh, tốn ít token).
- **Câu hỏi điều kiện kép, so sánh đa quy chế:** Phân luồng sang **ReAct Academic Agent** (tra cứu đa bước, đối chiếu logic).
- **Câu hỏi ngoài lề, spam, thời tiết, giải trí:** Chặn đứng ngay tại cửa (tiết kiệm 100% chi phí API).
- **Câu hỏi cụt lủn, mập mờ:** Yêu cầu sinh viên làm rõ (`uncertain`), tránh việc bot đoán bừa.

Biến cấu hình `ROUTER_MODE` được đặt trong file `.env` ở thư mục gốc của dự án:
```env
ROUTER_MODE=phobert  # Các giá trị hợp lệ: 'phobert' | 'rules' | 'off'
ROUTER_THRESHOLD=0.65
PHOBERT_MODEL_PATH=ml/phobert/artifacts/router
```

---

## 2. Chi Tiết 3 Chế Độ Hoạt Động (`MODE`)

```
                           CÂU HỎI CỦA SINH VIÊN
                                     │
                 ┌───────────────────┼───────────────────┐
                 │                   │                   │
                 ▼                   ▼                   ▼
           [MODE: OFF]         [MODE: RULES]       [MODE: PHOBERT]
           Standard RAG        Bộ luật Regex       Trí tuệ nhân tạo
          (RAG truyền thống)    (0.1 mili-giây)    (Mô hình 135M ONNX)
                 │                   │                   │
                 │                   ▼                   ▼
                 │            Phân luồng 3 ngả     Phân luồng 3 ngả
                 │            (Theo từ khóa)       (Theo ngữ nghĩa)
                 │                   │                   │
                 ▼                   ▼                   ▼
           Trả lời 1 vòng      - Simple RAG         - Simple RAG
           (Dễ thiếu sót)      - Academic Agent     - Academic Agent
                               - Chặn Out-of-Scope  - Chặn Out-of-Scope
```

---

### 2.1. Chế độ `ROUTER_MODE=off` (RAG Truyền Thống / Baseline)

* **Bản chất hoạt động:**
  * Hệ thống hoàn toàn **bỏ qua bước phân loại câu hỏi**.
  * Mặc định gán nhãn `simple_retrieval` cho toàn bộ câu hỏi.
  * Câu hỏi đi thẳng vào luồng **Standard RAG**: Tìm kiếm vector top 6 đoạn văn bản gần nhất rồi gọi LLM sinh câu trả lời một lượt duy nhất.
* **Đặc điểm:**
  * *Ưu điểm:* Cấu trúc đơn giản, tốc độ phản hồi nhanh đối với câu hỏi dễ.
  * *Hạn chế chí mạng:*
    - Khi gặp câu hỏi phức tạp (ví dụ: *"Bị cảnh báo học tập có được xét học bổng khuyến khích không?"*), bot chỉ đọc được một phần tài liệu nên trả lời thiếu sót, khẳng định bừa hoặc gây hiểu lầm quy chế.
    - Không có khả năng chặn câu hỏi rác (hỏi thời tiết, viết code vẫn gọi OpenAI làm tiêu tốn ngân sách).
* **Mục đích sử dụng:**
  * Dùng làm **mốc đối chứng (Baseline)** để chạy các bài kiểm thử Benchmark định lượng tại Giai đoạn 4, chứng minh sự vượt trội của hệ thống mới so với RAG truyền thống.

---

### 2.2. Chế độ `ROUTER_MODE=rules` (Bộ Luật Từ Khóa & Regex)

* **Bản chất hoạt động:**
  * Sử dụng module mã nguồn [apps/api/app/ai/routing/rules.py](file:///E:/admission-x-ai/apps/api/app/ai/routing/rules.py).
  * Phân tích câu hỏi thông qua các biểu thức chính quy (Regular Expressions) và từ điển thuật ngữ học vụ EPU:
    1. **Nhận diện ngoài phạm vi (`out_of_scope`):** Bắt các từ khóa như `thời tiết`, `code python`, `nấu ăn`, `giá vàng`, `chứng khoán`... $\rightarrow$ Chặn ngay lập tức và trả lời từ chối lịch sự.
    2. **Nhận diện câu mập mờ (`uncertain`):** Câu hỏi quá ngắn ($< 8$ ký tự hoặc $< 2$ từ) như *"học phí"*, *"điểm D"* $\rightarrow$ Nhắc sinh viên đặt câu hỏi rõ hơn.
    3. **Nhận diện câu hỏi phức tạp (`multi_step_retrieval`):** Bắt cấu trúc mệnh đề liên từ (`nếu... thì`, `đồng thời`, `song bằng`, `vừa... vừa`), các cặp từ khóa xung đột (`cảnh báo học tập` kết hợp `học bổng`, `thi lại` kết hợp `hạ hạng tốt nghiệp`...) $\rightarrow$ Kích hoạt ReAct Academic Agent.
    4. **Mặc định:** Các câu hỏi thông thường còn lại $\rightarrow$ Phân luồng sang `simple_retrieval` (Standard RAG).
* **Đặc điểm:**
  * *Ưu điểm:* Tốc độ xử lý siêu tốc ($< 0.1\text{ ms}$), chiếm dụng $0\text{ MB}$ RAM, không phụ thuộc vào bất kỳ file mô hình nào.
  * *Hạn chế:* Cứng nhắc theo từ khóa. Nếu sinh viên dùng từ lóng mới, đảo ngữ lạ hoặc viết tắt chưa được liệt kê trong Regex, hệ thống có thể phân luồng chưa chuẩn.

---

### 2.3. Chế độ `ROUTER_MODE=phobert` (Trí Tuệ Nhân Tạo Chuyên Biệt Tiếng Việt)

* **Bản chất hoạt động:**
  * Sử dụng module mã nguồn [apps/api/app/ai/routing/phobert.py](file:///E:/admission-x-ai/apps/api/app/ai/routing/phobert.py).
  * Nạp mô hình PhoBERT-base (135 triệu tham số) đã được Fine-tune chuyên sâu bằng 900 câu mẫu quy chế EPU và nén sang định dạng đồ thị tĩnh **ONNX INT8** (`model_quantized.onnx`).
  * Mô hình đọc hiểu ngữ nghĩa câu văn và tính toán xác suất Softmax cho cả 3 nhãn:
    $$P(\text{simple}) + P(\text{multi}) + P(\text{out}) = 1.0$$
  * **Cơ chế Lọc Ngưỡng Tin Cậy (`ROUTER_THRESHOLD=0.65`):**
    - Nếu $\max(P) \ge 0.65$: Hệ thống tự tin gán nhãn có điểm cao nhất.
    - Nếu $\max(P) < 0.65$: Câu hỏi thuộc dạng phân vân, lưỡng lự $\rightarrow$ Tự động chuyển sang `uncertain` (yêu cầu làm rõ, không đoán bừa).
* **Đặc điểm:**
  * *Ưu điểm:* Hiểu ngữ cảnh ngữ nghĩa sâu sắc (Semantic Meaning). Bắt trúng ý định dù sinh viên dùng từ ngữ linh hoạt, viết tắt hay diễn đạt theo cách riêng.
  * *Tốc độ:* Chạy trên CPU máy chủ chỉ mất **15 – 30 mili-giây** (nhanh gấp 100 lần so với việc dùng GPT-4o để phân loại).

---

## 3. Cơ Chế Dự Phòng An Toàn Tự Động (Fail-Safe & Auto-Fallback)

Cơ chế này được lập trình tại [apps/api/app/ai/routing/dispatcher.py](file:///E:/admission-x-ai/apps/api/app/ai/routing/dispatcher.py) nhằm đảm bảo tiêu chuẩn **Zero-Downtime (Dịch vụ không bao giờ bị gián đoạn)**.

### 3.1. Các Tình Huống Kích Hoạt Fallback
Khi hệ thống đang cấu hình `ROUTER_MODE=phobert` nhưng xảy ra một trong các sự cố sau:
1. File mô hình bị thiếu hoặc ai đó vô tình xóa thư mục `ml/phobert/artifacts/router/`.
2. Môi trường máy chủ bị thiếu thư viện `onnxruntime` hoặc RAM bị đầy không thể nạp mô hình.
3. Trong quá trình suy luận xảy ra ngoại lệ bất ngờ (Exception, Out of Memory).

### 3.2. Sơ Đồ Xử Lý Fallback Tự Động

```mermaid
flowchart TD
    Start(["Sinh viên gửi câu hỏi"]) --> CheckMode{"Kiểm tra .env:<br/>ROUTER_MODE"}
    
    CheckMode -->|"rules"| RunRules["⚙️ Bộ luật Rules (Regex)"]
    CheckMode -->|"off"| RunOff["⚡ Standard RAG thuần"]
    
    CheckMode -->|"phobert"| CheckHealth{"Kiểm tra File Mô hình<br/>(model_quantized.onnx)"}
    
    CheckHealth -->|"❌ File lỗi / Thiếu file"| LogWarning["⚠️ Ghi Warning Log:<br/>'PhoBERT unavailable, fallback to rules'"]
    LogWarning --> RunRules
    
    CheckHealth -->|"✅ Sẵn sàng"| RunONNX["🧠 PhoBERT ONNX Inference"]
    
    RunONNX --> CatchException{"Có phát sinh lỗi ngoại lệ<br/>trong lúc suy luận?"}
    CatchException -->|"⚠️ Có lỗi bất ngờ"| LogError["⚠️ Ghi Error Log & Traceback"]
    LogError --> RunRules
    
    CatchException -->|"✅ Thành công"| OutResult["🎯 Trả về kết quả phân loại chuẩn xác"]
    RunRules --> OutResult
    RunOff --> OutResult
```

### 3.3. Giá Trị Thực Tế của Fallback
* **Bảo vệ người dùng 100%:** Sinh viên sẽ **không bao giờ nhìn thấy màn hình lỗi hay lỗi HTTP 500**. Hệ thống tự động chuyển sang chạy bộ luật `rules.py` ngay trong 0.1 mili-giây.
* **Tự động phục hồi (Self-Healing):** Ngay khi file mô hình được đưa trở lại thư mục, hệ thống sẽ tự động kích hoạt lại chế độ AI PhoBERT mà không cần khởi động lại máy chủ.

---

## 4. Bảng Tham Số Cấu Hình Hệ Thống

| Tên biến cấu hình | Giá trị mặc định | Giải thích ý nghĩa |
| :--- | :---: | :--- |
| **`ROUTER_MODE`** | `phobert` | Chế độ định tuyến: `phobert` (Ưu tiên AI) / `rules` (Bộ luật) / `off` (Tắt). |
| **`ROUTER_THRESHOLD`** | `0.65` | Ngưỡng tự tin của PhoBERT. Dưới mức này sẽ yêu cầu sinh viên làm rõ. |
| **`PHOBERT_MODEL_PATH`** | `ml/phobert/artifacts/router` | Đường dẫn đến thư mục chứa file `model_quantized.onnx` và tokenizer. |
| **`AGENT_MAX_STEPS`** | `3` | Số bước suy luận tối đa của ReAct Academic Agent. |
| **`AGENT_MAX_TOOL_CALLS`**| `4` | Số lượt gọi công cụ tối đa trong một lượt hội thoại. |
| **`AGENT_MAX_TOKENS`** | `6000` | Giới hạn ngân sách token an toàn cho một lượt suy luận Agent. |
| **`AGENT_TOOL_TIMEOUT_SECONDS`**| `10.0` | Thời gian timeout tối đa cho mỗi lượt tra cứu tài liệu của Agent. |

---

## 5. Hướng Dẫn Kiểm Thử & Nghiệm Thu

Dự án cung cấp sẵn 3 công cụ kiểm thử độc lập:

1. **Chấm điểm nghiệm thu trên 135 câu Test:**
   ```powershell
   & "E:\admission-x-ai\.venv\Scripts\python.exe" ml/phobert/benchmark_local.py
   ```
2. **Kiểm thử 7 kịch bản an toàn và Fallback:**
   ```powershell
   & "E:\admission-x-ai\.venv\Scripts\pytest.exe" apps/api/tests/test_phobert_router.py -v
   ```
3. **Thử nghiệm tương tác câu hỏi tự do:**
   ```powershell
   & "E:\admission-x-ai\.venv\Scripts\python.exe" ml/phobert/test_router.py
   ```
4. **Truy vết giao dịch thực tế trong Database:**
   Kiểm tra bảng `chat_turn_traces` để xem nhãn định tuyến, điểm tự tin, số lượt gọi tool và thời gian thực thi của từng câu hỏi sinh viên.
