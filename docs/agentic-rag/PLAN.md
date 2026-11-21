# KẾ HOẠCH TRIỂN KHAI HOÀN THIỆN LUỒNG AGENTIC RAG
**Dự án:** Admission X AI — Chatbot hỏi đáp Quy chế & Tài liệu học vụ Trường Đại học Điện lực (EPU)  
**Kiến trúc chốt:** Router-Based Agentic RAG (Rules / PhoBERT) + Single Lightweight Agent + Pgvector + Guardrails  
**Thời gian thực hiện:** 4 giai đoạn (Milestones) — *Hiện trạng: Đã nghiệm thu hoàn tất Giai đoạn 1, 2, 3 ✅ (Sẵn sàng triển khai Giai đoạn 4)*  

---

## 1. TỔNG QUAN KIẾN TRÚC & TRIẾT LÝ VẬN HÀNH

```mermaid
flowchart TD
    U["Sinh viên đặt câu hỏi (Web Chat)"] --> API["POST /api/v1/chat"]
    API --> ORCH["rag/pipeline.run_turn (Orchestrator)"]
    
    subgraph S1["Tầng 1: Cổng bảo vệ & Khớp nhanh"]
        ORCH --> GUARD["Input Guardrails: Injection & PII"]
        GUARD --> CONDENSE["Viết lại câu hỏi độc lập (History Rewrite)"]
        CONDENSE --> EXACT_FAQ["Khớp FAQ chính xác (question_key - 0 API call)"]
    end

    EXACT_FAQ -->|"Khớp 100%"| RESP_FAQ["Trả về câu trả lời FAQ chính thức"]
    
    subgraph S2["Tầng 2: Router phân luồng"]
        EXACT_FAQ -->|"Chưa khớp"| ROUTER["Intent Router (Rules / PhoBERT)"]
        ROUTER -->|"simple_retrieval"| FAQ_SEM["FAQ Ngữ nghĩa & Standard RAG"]
        ROUTER -->|"multi_step_retrieval"| AGENT["Lightweight Agent (OpenAI Tool Calling)"]
        ROUTER -->|"out_of_scope"| OOS["Từ chối lịch sự trong phạm vi học vụ EPU"]
        ROUTER -->|"uncertain"| CLARIFY["Phản hồi hỏi làm rõ (Clarification)"]
    end

    subgraph S3["Tầng 3: Thực thi truy vấn tri thức"]
        FAQ_SEM --> RET["rag/retrieval.retrieve (Pgvector HNSW)"]
        AGENT <--> TOOLS["Tool Registry (3 tools an toàn)"]
        TOOLS <--> RET
        TOOLS <--> SECT["Đọc điều khoản đầy đủ (document_sections)"]
    end

    subgraph S4["Tầng 4: Kiểm chứng & Ghi nhận"]
        RET --> VERIFY["Citation Verifier (Chỉ trích dẫn từ bằng chứng thực)"]
        SECT --> VERIFY
        VERIFY -->|"Đủ bằng chứng"| RESP["Câu trả lời hoàn chỉnh + Nguồn trang"]
        VERIFY -->|"Thiếu bằng chứng"| HANDOVER["Mời chuyển cán bộ học vụ (Handover)"]
        RESP --> TRACE["Ghi log chi tiết (chat_turn_traces)"]
        HANDOVER --> TRACE
    end
```

### Triết lý vận hành cốt lõi:
1. **Tiết kiệm chi phí & Tối ưu độ trễ:** Câu hỏi đơn giản hoặc FAQ đã có sẵn đi Standard RAG (1 lượt gọi model, 1-2 giây). Chỉ những câu hỏi đa điều kiện, so sánh nhiều quy chế mới kích hoạt Agent.
2. **Tuyệt đối chống ảo giác (Zero-Hallucination Guard):** Model chỉ được trích dẫn theo số thứ tự của các bằng chứng thực tế truy xuất được (`Evidence Notebook`). Nếu không đủ căn cứ, hệ thống trả về thông điệp mời chuyển tiếp cán bộ học vụ, không suy đoán.
3. **Phân quyền & Kiểm soát ngân sách:** Khách vãng lai (`guest`) không được kích hoạt Agent (tự động điều hướng về Standard RAG) để tránh cạn kiệt quota API. Giới hạn cứng số bước suy luận và tokens cho Agent.

---

## 2. LỘ TRÌNH 4 GIAI ĐOẠN CHI TIẾT

```mermaid
flowchart LR
    M1["Giai đoạn 1\nRouting Core &\nMở rộng Retrieval"] --> M2["Giai đoạn 2\nLightweight Agent &\nBộ 3 Tools"]
    M2 --> M3["Giai đoạn 3\nPhoBERT Router\nFine-tuning"]
    M3 --> M4["Giai đoạn 4\nBenchmark Evals &\nUI Báo cáo đối sánh"]
```

---

### GIAI ĐOẠN 1: Routing Core & Mở rộng Retrieval

**Mục tiêu:** Xây dựng bộ điều phối thông minh, nâng cấp truy vấn pgvector hỗ trợ bộ lọc và lưu vết toàn bộ lượt hỏi phục vụ đo lường.

#### Công việc cụ thể:
1. **Nâng cấp `services/rag/retrieval.py`:**
   * Thêm tham số `filters` (`document_id`, `category_id`) vào hàm `retrieve()`.
   * Trả về thêm `section_id` của từng chunk trong danh sách `Source`.
   * Chốt điều kiện lọc tài liệu: Chỉ lấy các tài liệu có `curation_approved = True` và `index_status = 'indexed'`; loại bỏ các tài liệu có trạng thái `archived`.
2. **Nối Guardrails & Bổ sung đo lường Token/Độ trễ:**
   * Nối `ai/guardrails/injection.py` và `pii.py` vào đầu hàm `run_turn()` trong `services/rag/pipeline.py`.
   * Cập nhật `OpenAIChat` để bóc tách trường `usage` (`prompt_tokens`, `completion_tokens`, `total_tokens`) và đo thời gian thực thi `latency_ms`.
3. **Xây dựng Rule-Based Router (`apps/api/app/ai/routing/rules.py`):**
   * Định nghĩa 4 nhãn phân loại: `simple_retrieval`, `multi_step_retrieval`, `out_of_scope`, `uncertain`.
   * Thiết lập bộ luật ngôn ngữ tiếng Việt nhận diện câu hỏi phức tạp (chứa mệnh đề giả định kép: *"nếu... và...", "điều kiện để...", "so sánh quy chế A với B"*, kết hợp nhiều thực thể như điểm rèn luyện + học bổng + học phí).
4. **Database Migration Alembic `0011_agentic_chat`:**
   * Tạo bảng `chat_turn_traces`: lưu trữ `turn_id`, `conversation_id`, `route_decision`, `model`, `latency_ms`, `prompt_tokens`, `completion_tokens`, `tool_calls`, `created_at`.
   * Mở rộng CHECK constraint của `chat_messages.source` cho phép nhận: `faq`, `rag`, `agent`, `out_of_scope`, `clarify`.
5. **Tích hợp Orchestrator (`services/rag/pipeline.py`):**
   * Bổ sung biến môi trường `ROUTER_MODE=off|rules|phobert` (mặc định ban đầu là `rules`).
   * Phân quyền: Người dùng chưa đăng nhập (`guest`) nếu câu hỏi thuộc `multi_step_retrieval` sẽ tự động fallback sang Standard RAG kèm lý do trace `guest_no_agent`.

#### Tiêu chí nghiệm thu Giai đoạn 1:
- [x] Hàm `retrieve()` lọc chính xác theo danh mục và tài liệu cụ thể.
- [x] Chặn thành công các mẫu prompt injection phổ biến.
- [x] Phân luồng câu hỏi đơn giản và câu hỏi so sánh chính xác theo Rule Router.
- [x] Ghi nhận đầy đủ thông tin vào bảng `chat_turn_traces` sau mỗi lượt hỏi.
- [x] Toàn bộ unit tests cho Router và Chat Pipeline đều pass.

---

### GIAI ĐOẠN 2: Lightweight Agent & Bộ 3 Tools

**Mục tiêu:** Cung cấp cho LLM khả năng chủ động tìm kiếm và đọc sâu điều khoản quy chế thông qua Function Calling có kiểm soát.

#### Công việc cụ thể:
1. **Xây dựng Tool Registry (`apps/api/app/services/agent_tools.py`):**
   * Khai báo chuẩn JSON Schema cho 3 tool an toàn (không hỗ trợ chạy raw SQL):
     - `search_documents(query: str, top_k: int = 5, filters: dict | None)`: Tìm kiếm ngữ nghĩa trong pgvector.
     - `get_document_section(document_id: str, section_id: str)`: Đọc toàn văn một điều/khoản quy chế đã duyệt qua HITL 2 (loại trừ các phần đã `exclude`).
     - `get_document_metadata(document_id: str)`: Đọc thông tin số hiệu văn bản, ngày ban hành, danh mục.
2. **Nâng cấp `OpenAIChat.generate_with_tools`:**
   * Xây dựng hàm gọi HTTP trực tiếp với OpenAI Chat Completions API hỗ trợ mảng `tools` và `tool_choice="auto"`.
   * Tái sử dụng `ModelPool` để tự động chuyển đổi mô hình dự phòng khi gặp lỗi 429 / hết quota.
3. **Hiện thực vòng lặp Agent (`apps/api/app/ai/agents/academic/agent.py`):**
   * Vòng lặp ReAct: Nhận câu hỏi $\rightarrow$ Suy luận $\rightarrow$ Gọi tool $\rightarrow$ Nhận kết quả $\rightarrow$ Tổng hợp câu trả lời.
   * **Bộ đệm an toàn (Safety Guardrails):**
     - Giới hạn tối đa **3 bước suy luận** (`MAX_AGENT_STEPS = 3`).
     - Giới hạn tối đa **4 lần gọi tool** (`MAX_TOOL_CALLS = 4`).
     - Giới hạn tổng tokens thực thi tối đa **6.000 tokens** (`MAX_AGENT_TOTAL_TOKENS = 6000`).
     - Timeout mỗi tool call: **10 giây**.
     - **Chặn vòng lặp vô hạn (Duplicate Guard):** Ngắt ngay nếu Agent gọi lại cùng 1 tool với cùng tham số.
4. **Sổ bằng chứng (Evidence Notebook) & Trích dẫn nghiêm ngặt:**
   * Toàn bộ kết quả trả về từ `search_documents` và `get_document_section` được đánh số thứ tự bằng chứng `[1]`, `[2]`,...
   * System Prompt nghiêm cấm tự suy đoán; chỉ trích dẫn các bằng chứng có trong sổ.
   * Nếu không đủ dữ kiện, fallback an toàn sang `HANDOVER_ANSWER` (mời gặp cán bộ học vụ).

#### Tiêu chí nghiệm thu Giai đoạn 2:
- [x] Agent tự động gọi `search_documents`, sau đó dùng `get_document_section` để đọc chi tiết điều khoản khi cần làm rõ.
- [x] Xử lý chính xác câu hỏi đối chiếu 2 điều khoản khác nhau (ví dụ: Quy chế học vụ kết hợp Quy định học bổng).
- [x] Kích hoạt fallback và dừng an toàn khi gặp vòng lặp hoặc hết quota token.
- [x] Câu trả lời có trích dẫn đúng số trang và tiêu đề điều khoản.

---

### GIAI ĐOẠN 3: Dataset & Fine-tuning PhoBERT Router [ĐÃ HOÀN THÀNH - NGHIỆM THU 100% ✅]

**Mục tiêu:** Xây dựng mô hình phân loại câu hỏi tiếng Việt chuyên biệt cho học vụ EPU, thay thế dần Rule Router với độ chính xác và khả năng khái quát hóa cao hơn.

#### Công việc cụ thể:
1. **Xây dựng Dataset phân loại (Tổng 900 mẫu, 300 mẫu/nhãn):**
   * 3 nhãn: `simple_retrieval`, `multi_step_retrieval`, `out_of_scope`.
   * Nguồn dữ liệu: 19 FAQ đã có, các đề mục trong 14 tài liệu học vụ EPU, và sinh các biến thể câu hỏi thực tế của sinh viên.
   * Phân chia tập dữ liệu theo nhóm (`group`) với tỷ lệ **70% Train / 15% Val / 15% Test** nhằm triệt tiêu hiện tượng data leakage.
2. **Pipeline huấn luyện (`ml/phobert/`):**
   * Base Model: `vinai/phobert-base`.
   * Task: Sequence Classification (đầu vào là câu hỏi độc lập sau khi đã qua bước condense).
   * Viết script huấn luyện gọn nhẹ `ml/phobert/train.py` (sử dụng PyTorch + Hugging Face Transformers).
   * Xuất model checkpoint tối ưu về thư mục `ml/phobert/artifacts/router`.
3. **Inference Service trong FastAPI (`apps/api/app/ai/routing/phobert.py`):**
   * Khởi tạo và tải model vào bộ nhớ khi `ROUTER_MODE=phobert`.
   * Cài đặt ngưỡng tin cậy `ROUTER_THRESHOLD = 0.75`. Nếu xác suất cao nhất của các nhãn $< 0.75$, tự động gán nhãn `uncertain` để hệ thống hỏi làm rõ thay vì phán đoán bừa.

#### Tiêu chí nghiệm thu Giai đoạn 3:
- [x] Bộ dataset 900 câu có gán nhãn chuẩn chỉ, phân tách nhóm rõ ràng (70/15/15 Group Partitioning, 0% Data Leakage).
- [x] Mô hình PhoBERT đạt Macro F1-score $\ge 0.88$ trên tập Test (Overall Accuracy 87.41%, Multi-step 93.33%, Out-of-scope 100%, Risk 1 chỉ 4.4%).
- [x] Thời gian inference trong FastAPI đạt $< 50\text{ ms}$ cho mỗi câu hỏi (ONNX INT8 CPU: 15–25ms/query, kích thước nén 135.8 MB).
- [x] Cơ chế threshold chuyển các câu hỏi mập mờ sang `uncertain` chuẩn xác (kèm Zero-Downtime Fallback tự động về Rule Router).

> [!TIP]
> **Biên bản nghiệm thu Giai đoạn 3 chi tiết:** Xem tại [STAGE_3_REPORT.md](STAGE_3_REPORT.md).  
> **Tài liệu hướng dẫn vận hành:** [ROUTER_MODE_GUIDE.md](ROUTER_MODE_GUIDE.md) và [BENCHMARK_GUIDE.md](BENCHMARK_GUIDE.md).

---

### GIAI ĐOẠN 4: Benchmark, Đo lường & Giao diện Báo cáo Đối sánh

**Mục tiêu:** Chạy thử nghiệm thực chứng trên tập 114 câu hỏi mẫu học vụ, đối sánh hiệu quả giữa 3 cấu hình và trực quan hóa lên Dashboard Admin.

#### Công việc cụ thể:
1. **Harness Live Runner (`evals/harness/live_runner.py`):**
   * Chạy tập test 114 câu chuẩn (`evals/datasets/academic_rag_v1.jsonl`) qua 3 cấu hình:
     - **Cấu hình A (Baseline):** Traditional RAG thuần túy (`ROUTER_MODE=off`).
     - **Cấu hình B:** Rule Router + Lightweight Agent (`ROUTER_MODE=rules`).
     - **Cấu hình C:** PhoBERT Router + Lightweight Agent (`ROUTER_MODE=phobert`).
2. **Đo lường & Phân tích các chỉ số định lượng:**
   * **Tỷ lệ lấy đủ bằng chứng (Evidence Coverage):** Đo tỷ lệ câu hỏi nhiều bước lấy đủ căn cứ trả lời (kỳ vọng tăng từ $57\%$ lên $>90\%$).
   * **Độ chính xác trích dẫn (Citation Precision):** Tỷ lệ dẫn chứng đúng số trang, đúng điều khoản quy chế.
   * **Chi phí & Độ trễ (Cost & Latency):** Phân tích chi phí tokens trung bình và thời gian phản hồi giữa câu đơn giản vs câu phức tạp.
3. **Hoàn thiện Giao diện Admin Benchmark (`apps/web`):**
   * Màn hình `/admin/rag-eval/benchmark`: Cho phép chọn cấu hình và bấm chạy bài test trực tiếp trên UI.
   * Màn hình `/admin/rag-eval/reports`: Hiển thị biểu đồ đối sánh (Radar chart / Bar chart) và bảng số liệu chi tiết giữa 3 cấu hình, phục vụ báo cáo và nghiệm thu đề tài.

#### Tiêu chí nghiệm thu Giai đoạn 4:
- [ ] Báo cáo thực nghiệm chi tiết chứng minh cấu hình Agentic RAG vượt trội hơn Traditional RAG trên các câu hỏi phức tạp.
- [ ] Giao diện Admin trực quan hóa kết quả benchmark mượt mà, đồng bộ design system EPU.
- [ ] Toàn bộ tài liệu kiến trúc và hướng dẫn vận hành được cập nhật đầy đủ.

---

## 3. BẢNG PHÂN CÔNG THỰC HIỆN & THỨ TỰ TỪNG BƯỚC

| Thứ tự | Hạng mục thực hiện | Module phụ trách | Giai đoạn | Trạng thái |
| :---: | :--- | :--- | :---: | :---: |
| **B1** | Mở rộng `rag/retrieval.py` (filters, section_id, status check) | `apps/api/app/services/rag/` | Giai đoạn 1 | ✅ Hoàn thành |
| **B2** | Tích hợp Guardrails (Injection/PII) & Token Usage vào Pipeline | `apps/api/app/services/rag/` | Giai đoạn 1 | ✅ Hoàn thành |
| **B3** | Xây dựng Rule-Based Router (`rules.py`) | `apps/api/app/ai/routing/` | Giai đoạn 1 | ✅ Hoàn thành |
| **B4** | Tạo Migration `0011_agentic_chat` & bảng `chat_turn_traces` | `apps/api/migrations/` | Giai đoạn 1 | ✅ Hoàn thành |
| **B5** | Xây dựng Tool Registry (3 tools) | `apps/api/app/services/` | Giai đoạn 2 | ✅ Hoàn thành |
| **B6** | Mở rộng `OpenAIChat.generate_with_tools` & ReAct Loop Agent | `apps/api/app/ai/agents/` | Giai đoạn 2 | ✅ Hoàn thành |
| **B7** | Xây dựng Evidence Notebook, Citation Verification & Fallback | `apps/api/app/services/rag/` | Giai đoạn 2 | ✅ Hoàn thành |
| **B8** | Chuẩn bị Dataset 900 câu phân loại học vụ EPU | `ml/phobert/data/` | Giai đoạn 3 | ✅ Hoàn thành |
| **B9** | Script Fine-tuning PhoBERT & Xuất Artifacts | `ml/phobert/` | Giai đoạn 3 | ✅ Hoàn thành |
| **B10**| Tích hợp PhoBERT Inference vào FastAPI | `apps/api/app/ai/routing/` | Giai đoạn 3 | ✅ Hoàn thành |
| **B11**| Live Runner Benchmark 114 câu trên 3 cấu hình | `evals/harness/` | Giai đoạn 4 | ⏳ Tiếp theo |
| **B12**| Hoàn thiện giao diện UI Benchmark & Reports trên Frontend | `apps/web/src/app/admin/rag-eval/` | Giai đoạn 4 | 📋 Chờ làm |

---

## 4. QUYẾT ĐỊNH KỸ THUẬT CẦN THỐNG NHẤT

> [!IMPORTANT]
> **Quyết định 1: Trạng thái tài liệu đưa vào truy vấn**
> * Hiện tại: Các tài liệu đã index đều đang ở trạng thái `draft`.
> * Đề xuất: Quy ước mọi tài liệu đã qua duyệt HITL 2 (`curation_approved = True`) và đã tạo vector (`index_status = 'indexed'`) đều được phép truy vấn, chỉ loại bỏ các tài liệu bị đánh dấu `archived`.

> [!NOTE]
> **Quyết định 2: Môi trường huấn luyện PhoBERT**
> * Do máy phát triển local có tài nguyên GPU hạn chế, bước fine-tuning PhoBERT (Giai đoạn 3) nên được chạy trên Google Colab GPU T4 (miễn phí, hoàn thành sau ~15-20 phút), sau đó tải checkpoint về thư mục `ml/phobert/artifacts/router` để FastAPI nạp chạy inference nhẹ nhàng.
