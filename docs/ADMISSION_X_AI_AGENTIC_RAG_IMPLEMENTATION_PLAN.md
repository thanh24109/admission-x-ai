# KẾ HOẠCH TRIỂN KHAI ADMISSION X AI
## Router-Based Agentic RAG kết hợp Fine-tuning PhoBERT

**Dự án:** Admission X AI – Chatbot hỏi đáp tài liệu học vụ  
**Kiến trúc chốt:** Router + Standard RAG + Single Lightweight Agent + PhoBERT Router  
**Thời gian dự kiến:** 4 tuần (28 ngày)  
**Nguyên tắc:** Tái sử dụng RAG hiện tại, chi phí thấp, dễ triển khai, có đánh giá thực nghiệm.

> Bản này đã được đối chiếu với mã nguồn và database dev ngày 07/11/2026. Các yêu cầu kiến trúc giữ nguyên; tên module, API, cấu hình và thứ tự xử lý được đổi theo hệ thống đang chạy. Những điểm cần quyết định nằm ở mục 15.

## 1. Mục tiêu và phạm vi

- Giữ nguyên pipeline ingestion, embedding và retrieval đang vận hành.
- Xây dựng Router để chuyển câu hỏi đơn giản sang Standard RAG, câu hỏi nhiều bước sang Lightweight Agent.
- Agent sử dụng function/tool calling để chủ động tìm thêm bằng chứng; không được tự chạy SQL tùy ý.
- Fine-tune `vinai/phobert-base` cho **phân loại route**, thay thế Router rule-based.
- Trả lời dựa trên tài liệu, kèm nguồn, số trang và kiểm tra trích dẫn.
- So sánh ba cấu hình: Traditional RAG; Rule Router + Agent; PhoBERT Router + Agent.

**Ngoài phạm vi MVP:** Multi-Agent, tự động cập nhật quy chế trên Internet, agent thực hiện giao dịch học vụ, LangGraph bắt buộc, Redis/message queue mới, đổi tên các thành phần thời tuyển sinh (`run_admission_graph`, `/candidate/*`, `golden_admission*.jsonl`).

## 2. Kết quả audit hệ thống

### 2.1. Luồng chat đang chạy

`POST /api/v1/chat` (`api/routes/chat.py`) → `rag/pipeline.answer_turn`:

1. Khớp đúng câu hỏi FAQ theo `question_key`, không gọi API.
2. Viết lại câu hỏi nối tiếp thành câu độc lập từ 6 tin gần nhất (`rag/query.condense_question`), rồi khớp FAQ lần nữa.
3. Tạo embedding, lấy tối đa 3 FAQ có độ tương đồng từ `FAQ_MIN_SIMILARITY`; model chọn FAQ thực sự trả lời được (`rag/faq_match.choose_faq`).
4. RAG một lượt (`rag/generation.answer_question`): top-k 6, ngưỡng `RAG_MIN_SIMILARITY` = 0,30, model trả JSON `{answerable, answer, sources}`.
5. Không đủ bằng chứng thì chuyển cho cán bộ (`handover`), không tạo ticket.

Luồng ingestion: upload → trích xuất (PyMuPDF, Docling, Gemini) → HITL 1 → HITL 2 → job `index` → `document_chunks` (pgvector).

### 2.2. Những gì tái sử dụng được

| Yêu cầu trong kế hoạch | Đã có trong repo | Việc còn lại |
|---|---|---|
| Retrieval Service dùng chung | `rag/retrieval.retrieve` | Thêm `section_id` và `filters`; **không** tạo service mới |
| Standard RAG | `rag/generation.answer_question` | Thêm số liệu latency, token, chunk id |
| Kiểm tra trích dẫn | Model chỉ trả số thứ tự nguồn; `_citations` chỉ nhận nguồn đã truy xuất | Đã tách thành `services/rag/citations.py`; dùng chung cho Agent |
| Hội thoại, session | `chat_conversations`, `chat_messages`, `conversations.py` | Không tạo API mới |
| Lịch sử chat | `HISTORY_MESSAGES = 6` trong `chat_service.py` | Chuyển thành cấu hình |
| Xoay vòng model, hết quota | `ai/vlm/pool.ModelPool` | Dùng lại cho Agent |
| `section_id`, số trang, phiên bản | `document_chunks.section_id`, `source_pages`, `version_id`; `document_sections` | Không cần tạo mapping |
| Guardrail injection, PII | `ai/guardrails/injection.py`, `pii.py` (hàm thuần, **chưa nối vào luồng chat**) | Nối vào chat, kiểm tra hồi quy |
| Fallback an toàn | `HANDOVER_ANSWER`, `UNAVAILABLE_ANSWER` | Dùng lại |
| Đánh giá | `evals/harness` (runner, adapter, báo cáo) | Thêm dataset và adapter học vụ |

### 2.3. Những gì chưa có

- `OpenAIChat` chỉ có `generate_json`, chưa hỗ trợ tool calling và đang bỏ qua `usage` (không có số token).
- Chưa có Router theo 3 nhãn. `intent_classifier` trong `ai/graph/nodes.py` chỉ phục vụ trường `intent` của response, không dùng làm Router.
- Chưa có trace theo lượt hỏi và chưa đo latency, token của chat.
- Chưa có bộ câu hỏi đánh giá học vụ; các dataset hiện tại thuộc đề tài tuyển sinh.
- Chưa có giao diện benchmark và báo cáo: sidebar có link `/admin/rag-eval/benchmark`, `/admin/rag-eval/reports` nhưng chỉ có trang `/admin/rag-eval/test`.

### 2.4. Không tái sử dụng

| Thành phần | Lý do |
|---|---|
| `ai/agents/{admission,application,engagement,profile}` | Chỉ là stub 2 dòng của đề tài tuyển sinh |
| `ai/tools/contracts.py` | Hợp đồng tool cho tuyển sinh (chương trình, phiếu chuyển tiếp) |
| `DecisionEngine`, `RulebaseEngine` | Stack chính sách tuyển sinh, dùng cho test và eval; giữ nguyên, không nối vào luồng này |
| `run_admission_graph` | Chỉ là fallback khi thiếu API key hoặc database; giữ nguyên |

### 2.5. Hiện trạng dữ liệu (database dev, 07/11/2026)

| Chỉ số | Giá trị | Ảnh hưởng |
|---|---|---|
| Tài liệu | 8, trong đó 6 đã index (1 PDF, 5 ảnh) | Quá ít cho câu hỏi nhiều bước |
| Chunk | 66 | Quá ít để benchmark 100–150 câu có ý nghĩa |
| FAQ đã xuất bản | 19 | Đủ làm nguồn câu hỏi ban đầu cho dataset, chưa đủ 900 câu |
| Trạng thái xuất bản | Cả 8 tài liệu đều `draft` | Xem mục 15, quyết định 1 |
| Câu hỏi thật đã lưu | Khoảng 19 tin của người dùng | Không đủ làm dataset |

**Điều kiện trước khi đánh giá:** cần index thêm đủ quy chế có điều khoản liên quan chéo nhau (học vụ, học bổng, rèn luyện, tốt nghiệp); nếu không, nhóm câu `multi_step_retrieval` không có bằng chứng để kiểm tra.

**Tạm thời dùng kho tài liệu mẫu (19/11/2026):** 14 văn bản giả lập theo 4 danh mục, trình bày theo thể thức văn bản hành chính (`evals/corpus/academic_mock_v1`, file PDF/DOCX trong `files/`), đã được seed qua pipeline thật bằng `npm run seed:mock-corpus -- --apply` (142 chunk), kèm bộ golden 114 câu (`evals/datasets/academic_rag_v1.jsonl`). Đo nền top 5: câu đơn giản 95% có bằng chứng, câu nhiều bước 57% lấy đủ bằng chứng trong một lượt. Khi có văn bản thật thì thay kho mẫu (`--remove --apply`) và viết lại bộ golden.

## 3. Kiến trúc tổng thể

```mermaid
flowchart TD
    U[Chat Next.js - AcademicChatWorkspace] --> API[POST /api/v1/chat]
    API --> CS[rag/pipeline.answer_turn]
    CS --> GUARD[Guardrail injection / PII]
    GUARD --> EXACT[Khớp đúng FAQ + viết lại câu hỏi nối tiếp]
    EXACT -->|khớp| RESP
    EXACT -->|chưa khớp| ROUTER[Intent Router: Rules / PhoBERT]
    ROUTER -->|simple_retrieval| FAQ[FAQ theo ngữ nghĩa]
    FAQ -->|khớp| RESP
    FAQ -->|không khớp| RAG[Standard RAG - rag/generation]
    ROUTER -->|multi_step_retrieval| AGENT[Single Lightweight Agent - OpenAI tool calling]
    ROUTER -->|out_of_scope| OOS[Phản hồi giới hạn phạm vi]
    ROUTER -->|uncertain| CLARIFY[Hỏi làm rõ]
    RAG <--> RET[rag/retrieval.retrieve]
    AGENT <--> TOOLS[Tool Registry - allowlist]
    TOOLS <--> RET
    TOOLS <--> DOC[document_sections / knowledge_documents]
    RET <--> DB[(Supabase PostgreSQL + pgvector)]
    DOC <--> DB
    RAG --> VERIFY[Kiểm tra trích dẫn theo bằng chứng đã truy xuất]
    AGENT --> VERIFY
    VERIFY -->|đủ bằng chứng| RESP[TurnAnswer + citations]
    VERIFY -->|thiếu bằng chứng| HANDOVER[Mời chuyển cán bộ - handover]
    HANDOVER --> RESP
    OOS --> RESP
    CLARIFY --> RESP
    RESP --> SAVE[Lưu chat_messages + chat_turn_traces]
```

**Chú ý:**
- Standard RAG và Agent là hai nhánh thay thế, không phải hai giai đoạn chạy nối tiếp. Retrieval dùng chung, không tạo hai bộ vector khác nhau.
- Khớp đúng FAQ chạy **trước** Router vì không tốn API và câu trả lời đã được duyệt.
- Router nhận **câu hỏi đã viết lại** nên câu nối tiếp như "còn loại giỏi thì sao?" được phân loại đúng. Dữ liệu huấn luyện PhoBERT phải cùng dạng câu độc lập.
- FAQ theo ngữ nghĩa chỉ chạy ở nhánh `simple_retrieval`, vì FAQ chỉ trả lời nguyên văn một câu hỏi.
- Thiếu bằng chứng dùng lại `handover`; việc mời chuyển cán bộ không tạo ticket.

### 3.1. Trách nhiệm các thành phần

| Thành phần | Vị trí | Trách nhiệm |
|---|---|---|
| Chat Orchestrator | `services/rag/pipeline.answer_turn` (mở rộng) | Guardrail, routing, xử lý lỗi, ghi trace. `api/routes/chat.py` giữ xác thực và session |
| Rule Router | `ai/routing/rules.py` (mới) | Routing MVP theo quy tắc, dễ debug |
| PhoBERT Router | `ai/routing/phobert.py` (mới) | Dự đoán xác suất các lớp routing |
| Routing Policy | `ai/routing/policy.py` (mới) | Áp ngưỡng confidence, trả `uncertain` |
| Standard RAG | `services/rag/generation.answer_question` (có sẵn) | Một lượt truy xuất chính, tạo câu trả lời có dẫn chứng |
| Lightweight Agent | `ai/agents/academic/agent.py` (mới, không truy cập DB) | LLM tự chọn tool, có thể truy xuất bổ sung |
| Tool Registry | `services/agent_tools.py` (mới, có DB) | JSON schema, allowlist, validate, timeout |
| Retrieval Service | `services/rag/retrieval.retrieve` (mở rộng) | Embedding truy vấn, tìm kiếm pgvector, filter |
| Citation Verifier | `services/rag/citations.py` (đã tách riêng) | Trích dẫn phải trỏ tới bằng chứng thực sự đã truy xuất |
| Evaluation | `evals/` (mở rộng) | Đo chất lượng, độ trễ, token và chi phí |

### 3.2. Nhãn routing

| Nhãn | Định nghĩa | Xử lý | `source` trả về |
|---|---|---|---|
| `simple_retrieval` | Câu hỏi chỉ cần tra cứu một chủ đề/điều khoản | FAQ ngữ nghĩa → Standard RAG | `faq`, `rag` |
| `multi_step_retrieval` | Cần kết hợp, so sánh hoặc kiểm tra nhiều điều kiện/điều khoản | Agent (khách chưa đăng nhập: Standard RAG) | `agent` (mới); khách: `rag` |
| `out_of_scope` | Không liên quan phạm vi tri thức học vụ | Từ chối trong phạm vi ứng dụng | `out_of_scope` (mới) |
| `uncertain` | Thiếu ngữ cảnh hoặc confidence thấp | Hỏi làm rõ / fallback | `clarify` (mới) |

`uncertain` là **trạng thái chính sách** dựa trên ngưỡng confidence, không nhất thiết là lớp thứ tư để huấn luyện. Các giá trị `handover` và `unavailable` giữ nguyên.

## 4. Lộ trình 4 tuần

| Tuần | Trọng tâm | Đầu ra bắt buộc |
|---|---|---|
| 1 (ngày 1–7) | Audit; chuẩn hóa retrieval; Rule Router; trace | RAG baseline + routing hoạt động |
| 2 (ngày 8–14) | Agent + 3 tools + guardrails | Agent gọi tool, trả lời có trích dẫn |
| 3 (ngày 15–21) | Dataset + fine-tune PhoBERT + inference | Checkpoint, metrics, PhoBERT Router |
| 4 (ngày 22–28) | Tích hợp, test, đánh giá so sánh | Demo, bảng kết quả, báo cáo |

Song song từ tuần 1: bổ sung tài liệu vào knowledge base qua pipeline hiện có (mục 2.5).

## 5. Tuần 1 – Chuẩn hóa RAG và Rule Router

### Ngày 1: Audit pipeline hiện tại
- [x] Xác định luồng upload → extraction → chunking → embedding → pgvector.
- [x] Xác định nơi tạo câu trả lời, prompt, citation và history.
- [x] Kiểm tra schema: `document_chunks` có `id`, `document_id`, `version_id`, `section_id`, `heading_path`, `content`, `source_pages`, `provider`, `model`; `score` được tính khi truy vấn.
- [x] Ghi lại API đang có để tránh tạo endpoint trùng (mục 9).

### Ngày 2: Chuẩn hóa Retrieval Service
- [ ] Mở rộng `rag/retrieval.retrieve(db, provider, question, top_k, min_similarity, vector, filters)`, với `filters` gồm `document_id`, `category_id`.
- [ ] Thêm `section_id` vào `Source` và câu truy vấn `_SEARCH`.
- [ ] Giữ các điều kiện hiện có: phiên bản hiện tại, `curation_approved`, `indexed`, cùng provider và model.
- [ ] Áp dụng quyết định về trạng thái xuất bản (mục 15, quyết định 1).
- [ ] Dùng chung cho Standard RAG và Agent.

### Ngày 3: Chuẩn hóa Standard RAG
- [x] Truy xuất → xây dựng context → sinh câu trả lời → kiểm tra citation.
- [x] Trường hợp thiếu bằng chứng: chuyển `handover`, không bịa.
- [ ] `OpenAIChat` trả về `usage`; `RagAnswer` có thêm `latency_ms`, `tokens`, `retrieved_chunk_ids`.
- [ ] Nối `ai/guardrails/injection` và `pii` vào đầu `rag/pipeline.answer_turn`; rà lại mẫu tiếng Việt và câu dễ chặn nhầm, vì bộ mẫu được viết cho đề tài tuyển sinh.

### Ngày 4: Xây dựng bộ nhãn và Rule Router
- [ ] Viết guideline phân loại có ví dụ và phản ví dụ tại `docs/agentic-rag/01-routing-guideline.md`.
- [ ] Implement `ai/routing/rules.py`, ưu tiên precision, có `uncertain`.
- [ ] Không chỉ dựa vào một từ khóa đơn lẻ như “nếu”, “so sánh”.

### Ngày 5: Chat Orchestrator
- [ ] Thêm `RouteDecision` và nhánh route vào `rag/pipeline.answer_turn`; Agent là placeholder, tạm chuyển về Standard RAG.
- [ ] `api/routes/chat.py` truyền trạng thái đăng nhập vào Orchestrator; khách chưa đăng nhập không vào nhánh Agent, câu `multi_step_retrieval` của khách đi Standard RAG và trace ghi lý do `guest_no_agent`.
- [ ] Thêm cấu hình `ROUTER_MODE=off|rules|phobert`; `off` giữ nguyên luồng hiện tại và là cấu hình Traditional RAG.
- [ ] Alembic `0011_agentic_chat`: mở rộng `chat_messages_source_chk` thêm `agent`, `out_of_scope`, `clarify`; tạo bảng `chat_turn_traces` (mục 9.3).
- [ ] Giữ nguyên hợp đồng API frontend; kiểm tra `lib/chatClient.ts` và màn hình chat hiển thị đúng các `source` mới.

### Ngày 6: Baseline evaluation
- [x] Tạo `evals/datasets/academic_rag_v1.jsonl`: 114 câu trên kho tài liệu mẫu, có route, hành vi mong đợi, điều khoản bằng chứng và dữ kiện; được kiểm tra tính nhất quán trong CI.
- [ ] Viết `evals/harness/live_runner.py` chạy luồng thật với `ROUTER_MODE=off`. Bộ này tốn API nên không chạy trong CI.
- [ ] Đo retrieval, citation, answer correctness, latency.

### Ngày 7: Test và nghiệm thu
- [ ] `apps/api/tests/test_routing_rules.py`; mở rộng `test_chat.py`; kiểm tra trace.
- [ ] Bộ router rule-based có thể thêm vào `evals/harness` chạy offline trong CI; dataset tuyển sinh giữ nguyên.
- [ ] Chốt baseline để so sánh sau này.

**Tiêu chí nghiệm thu:** câu hỏi đơn giản đi Standard RAG, có citation đúng; các trường hợp không rõ được xử lý an toàn; có trace route và độ trễ; `ROUTER_MODE=off` cho kết quả như hiện tại.

## 6. Tuần 2 – Lightweight Agent

### 6.1. Ba tool bắt buộc

| Tool | Input | Output | Ghi chú |
|---|---|---|---|
| `search_documents` | `query`, `top_k` (tối đa 5), `filters` | chunks + similarity + `document_id`, `section_id`, tiêu đề, `heading_path`, trang | Gọi `rag/retrieval.retrieve`, giữ ngưỡng `RAG_MIN_SIMILARITY` |
| `get_document_section` | `document_id`, `section_id` | nội dung đầy đủ + `heading_path` + trang | Đọc `document_sections`; chỉ phiên bản hiện tại đã index và `decision = keep`; giới hạn số ký tự trả về |
| `get_document_metadata` | `document_id` | tiêu đề, danh mục, loại file, số phiên bản, trạng thái xuất bản, ngày cập nhật | Chưa có cột ngày hiệu lực; không suy đoán hiệu lực (mục 15, quyết định 3) |

Phần loại trừ ở HITL 2 không được lọt vào Agent; đây là ràng buộc bắt buộc của `get_document_section`.

### Ngày 8–9: Tool Registry
- [ ] Khai báo JSON schema cho tool calling trong `services/agent_tools.py`, validate bằng Pydantic.
- [ ] Chỉ cho phép tool trong allowlist; không có tool nhận SQL.
- [ ] Mọi tool áp cùng điều kiện truy cập với retrieval. Tài liệu hiện chưa phân quyền theo người dùng, nên tool không nhận `user_id` từ model.
- [ ] Test từng tool độc lập: `apps/api/tests/test_agent_tools.py`.

### Ngày 10–11: Agent Loop
- [ ] Dùng model giá thấp có function calling qua `OPENAI_CHAT_MODELS` (mặc định `gpt-4o-mini`). Gemini tiếp tục chỉ dùng cho đọc tài liệu.
- [ ] Thêm `OpenAIChat.generate_with_tools`, gọi HTTP trực tiếp như hiện tại, không thêm SDK; cho `ModelPool` dùng được với kết quả có `tool_calls`.
- [ ] Viết system prompt: chỉ dựa trên tài liệu; không bịa; hỏi làm rõ khi cần.
- [ ] Implement vòng lặp LLM → tool calls → tool results → LLM trong `ai/agents/academic/agent.py`, nhận hàm thực thi tool từ ngoài để test không cần DB.
- [ ] Giữ lịch sử tool calls đúng format OpenAI Chat Completions.
- [ ] Lượt cuối dùng schema `{answerable, answer, sources}` như Standard RAG.

### Ngày 12: Guardrails và fallback
- [ ] `MAX_AGENT_STEPS=3`.
- [ ] `MAX_TOOL_CALLS=4`.
- [ ] `TOOL_TIMEOUT_SECONDS=10` (điều chỉnh sau benchmark).
- [ ] `MAX_RETRIEVAL_TOP_K=5`, chỉ áp cho tool của Agent; `RAG_TOP_K=6` của Standard RAG giữ nguyên đến khi có số đo.
- [ ] `MAX_AGENT_TOTAL_TOKENS=6000`, dừng Agent khi vượt.
- [ ] `MAX_CHAT_HISTORY_MESSAGES=6`, thay hằng `HISTORY_MESSAGES`.
- [ ] Chặn gọi lặp tool với cùng tham số.
- [ ] Khi lỗi/hết quota, fallback Standard RAG có ghi nhãn trong trace; vẫn lỗi thì trả `unavailable`. Không tạo kết luận thiếu bằng chứng.
- [ ] Chặn prompt injection từ nội dung tài liệu truy xuất: chạy `ai/guardrails/injection` trên kết quả tool và giữ quy tắc coi nguồn là dữ liệu trong system prompt.

### Ngày 13: Citation và Trace
- [ ] Sổ bằng chứng theo lượt hỏi: mỗi chunk/section do tool trả về được đánh số; model chỉ được trích theo số này.
- [ ] Citation chỉ được trỏ đến bằng chứng thực sự đã truy xuất, trả về đúng định dạng `Citation` hiện có.
- [ ] Không có nguồn hợp lệ thì chuyển `handover`, giống Standard RAG.
- [ ] Ghi tool name, tham số đã làm sạch, id kết quả, latency, token vào `chat_turn_traces`. Không ghi nội dung tài liệu vào log, giữ quy tắc hiện tại.
- [ ] Không hiển thị thông tin nội bộ không cần thiết cho sinh viên.

### Ngày 14: Integration test
- [ ] `apps/api/tests/test_agent_loop.py`: LLM giả, không gọi API thật.
- [ ] Test câu hỏi cần hai điều khoản.
- [ ] Test câu hỏi mơ hồ, thiếu tài liệu, tool lỗi, timeout, tool lặp.
- [ ] Kiểm tra giới hạn bước, phần bị loại ở HITL 2 và tài liệu chưa duyệt không lọt vào kết quả.
- [ ] Kiểm tra khách chưa đăng nhập không bao giờ vào nhánh Agent.

**Tiêu chí nghiệm thu:** Agent tự chọn tool phù hợp, có thể tìm thêm bằng chứng, trả lời đúng nguồn và không vượt ngân sách thực thi.

## 7. Tuần 3 – Fine-tune PhoBERT Router

### 7.1. Bài toán ML
- **Base model:** `vinai/phobert-base`.
- **Task:** Vietnamese sequence classification.
- **Input:** câu hỏi độc lập sau bước `condense_question`; không đưa lịch sử vào model.
- **Output:** xác suất 3 lớp `simple_retrieval`, `multi_step_retrieval`, `out_of_scope`.
- **Loss:** Cross-Entropy.
- **Framework:** PyTorch + Hugging Face Transformers.
- **Tiền xử lý:** chuẩn hóa văn bản, word segmentation tiếng Việt phù hợp PhoBERT; không xóa mất các điều kiện quan trọng.

`torch` và `transformers` hiện chỉ có gián tiếp qua Docling. Cần khai báo trực tiếp trong `apps/api/pyproject.toml`, chọn thư viện tách từ, và kiểm tra tokenizer PhoBERT chạy được với `transformers` 5.x trước khi làm tiếp.

### 7.2. Dataset

**Mục tiêu:** 900 câu hỏi có rà soát nhãn, 300 câu/lớp. Nếu hạn chế thời gian, làm thử 300–450 câu trước rồi mở rộng.

```json
{"text":"Nếu bị cảnh báo học vụ thì có được đăng ký 20 tín chỉ không?","label":"multi_step_retrieval","source":"human_reviewed","topic":"academic_warning","group":"warning-credit-limit"}
```

- [ ] Viết annotation guideline với ví dụ ranh giới giữa simple/multi-step (dùng chung `docs/agentic-rag/01-routing-guideline.md`).
- [ ] Thu thập từ 19 FAQ đã xuất bản, `document_sections` đã duyệt và các quy định mới index; tạo biến thể diễn đạt, sau đó rà soát thủ công.
- [ ] Loại câu trùng và gần trùng; không đưa dữ liệu cá nhân thật vào training. Không lấy thẳng `chat_messages` nếu chưa ẩn danh.
- [ ] Chia theo **nhóm câu hỏi tương tự** (`group`) để tránh leakage.
- [ ] Chia train/validation/test khoảng 70/15/15.
- [ ] Đóng băng test set trước khi tuning.

### 7.3. Hyperparameters thử nghiệm

| Tham số | Giá trị khởi đầu |
|---|---|
| Epochs | 3–5 |
| Batch size | 8–16 |
| Learning rate | `2e-5` |
| Max sequence length | 128 |
| Optimizer | AdamW |
| Early stopping | Validation Macro-F1 |
| Seed | 42; chạy thêm seed nếu đủ thời gian |

### Ngày 15–16: Data preparation
- [ ] Hoàn thiện dataset và kiểm tra chất lượng nhãn.
- [ ] Lưu `ml/phobert/data/{train,val,test}.jsonl`.

### Ngày 17–18: Fine-tuning
- [ ] Train bằng Colab. GPU trên máy dev là Quadro P520 2 GB, nhiều khả năng không đủ cho batch size trên; chỉ dùng để chạy thử.
- [ ] Lưu model, tokenizer, config, label mapping, training log vào `ml/phobert/artifacts/` (không commit checkpoint, trỏ bằng `PHOBERT_MODEL_PATH`).
- [ ] Chọn checkpoint theo validation Macro-F1.

### Ngày 19: Evaluation
- [ ] Accuracy, Precision, Recall, Macro-F1, per-class F1.
- [ ] Confusion Matrix; đặc biệt theo dõi `multi_step_retrieval` bị dự đoán thành `simple_retrieval`.
- [ ] Phân tích 15–20 trường hợp sai điển hình.

### Ngày 20: Inference API
- [ ] `ai/routing/phobert.py`: `predict(question)` trả nhãn và confidence.
- [ ] Load model một lần khi API khởi động (`lifespan` trong `main.py`), **chỉ khi** `ROUTER_MODE=phobert`. Với `off` và `rules` không import `torch`, để API vẫn khởi động nhanh như hiện tại (khoảng 2 giây).
- [ ] Chạy inference ngoài event loop (`asyncio.to_thread`) để không chặn các request khác.
- [ ] Thử inference trên CPU, đo latency và memory.
- [ ] Tuning threshold trên validation set.

### Ngày 21: Router integration
- [ ] Kích hoạt `ROUTER_MODE=phobert`; thiếu checkpoint thì báo rõ khi khởi động và chạy `rules`.
- [ ] Khi confidence thấp, trả `uncertain` để hỏi làm rõ/fallback (`ai/routing/policy.py`).
- [ ] Kiểm thử hồi quy Standard RAG và Agent.

**Tiêu chí nghiệm thu:** model có checkpoint tái lập, metrics trên test độc lập, được tích hợp FastAPI và có thể bật/tắt bằng cấu hình.

## 8. Tuần 4 – Tích hợp và đánh giá

### Ngày 22–23: End-to-end
- [ ] Test `AcademicChatWorkspace` → Router → RAG/Agent → Citation → UI ở cả `/candidate/chat`, `/staff/chat`, `/admin/chat`.
- [ ] Kiểm tra lưu hội thoại, lịch sử và câu hỏi nối tiếp; khách vẫn không được lưu.
- [ ] Bổ sung route/trace/metrics cho `/admin/rag-eval/test`; xây các trang `/admin/rag-eval/benchmark`, `/admin/rag-eval/reports` đang thiếu.

### Ngày 24–25: Bộ test và benchmark
- [ ] Mở rộng `evals/datasets/academic_rag_v1.jsonl` lên 100–150 câu hỏi độc lập (simple, multi-step, out-of-scope, ambiguous).
- [ ] Mỗi câu có nhãn route, câu trả lời tham chiếu, tài liệu/điều khoản liên quan.
- [ ] Chạy 3 cấu hình `ROUTER_MODE=off|rules|phobert` trên **cùng corpus, embedding, LLM và điều kiện**; tắt lớp FAQ khi benchmark để so sánh đúng phần RAG và Agent.

### Ngày 26: Tổng hợp kết quả

| Nhóm | Chỉ số |
|---|---|
| Router | Accuracy, Macro-F1, Multi-step Recall |
| Retrieval | Recall@5 (lấy 5 chunk đầu dù `RAG_TOP_K=6`), evidence hit rate |
| Answer | Correctness, Faithfulness, Citation Accuracy |
| Agent | Tool Selection Accuracy, số tool calls, lỗi/timeout |
| Performance | Mean/P95 Latency, token/question, cost/question |

**Mục tiêu tham khảo, không cam kết:** Router Macro-F1 ≥0.85; Multi-step Recall ≥0.90; Retrieval Recall@5 ≥0.85; Citation Accuracy ≥0.95; Tool Selection Accuracy ≥0.85. Điều chỉnh sau khi đo baseline và kiểm tra nhãn.

### Ngày 27–28: Báo cáo và demo
- [ ] Viết kiến trúc, sơ đồ sequence, thiết kế tool.
- [ ] Báo cáo dataset, training config, confusion matrix.
- [ ] So sánh 3 cấu hình, nêu trade-off độ chính xác/chi phí/độ trễ.
- [ ] Demo 1 câu đơn giản, 1 câu nhiều bước, 1 câu ngoài phạm vi, 1 câu thiếu bằng chứng.

## 9. API và dữ liệu

### 9.1. API

| Endpoint | Method | Quyền | Trạng thái | Vai trò |
|---|---|---|---|---|
| `/api/v1/chat` | POST | Công khai | Có sẵn, mở rộng | Chat entrypoint; backend tự chọn route |
| `/api/v1/conversations/{id}` | GET | Chủ hội thoại | Có sẵn | Lịch sử hội thoại |
| `/api/v1/router/predict` | POST | ADMIN | Mới | Kiểm thử router |
| `/api/v1/chat/traces` | GET | ADMIN | Mới | Xem route, tool, latency, token |
| `/api/v1/evaluation/runs` | POST | ADMIN | Mới | Chạy bộ đánh giá nội bộ ở nền; không chạy trong request vì benchmark lâu và tốn API |

### 9.2. Request và response

Request giữ nguyên: dùng `conversation_id`, không dùng `session_id`.

```json
{"conversation_id":"3f0a...","message":"Em bị cảnh báo học vụ có được đăng ký 20 tín chỉ không?"}
```

Response cho sinh viên giữ nguyên `ChatResponse`, chỉ có thêm giá trị mới của `source` (giá trị minh họa):

```json
{
  "answer": "...",
  "intent": "academic",
  "confidence": 0.82,
  "handover": false,
  "citations": [{"title": "Quy chế đào tạo", "source": "Điều 12 · trang 5", "page": "Trang 5", "excerpt": "...", "relevance": 71}],
  "source": "agent",
  "conversation_id": "3f0a...",
  "message_id": "9b1c..."
}
```

Route, confidence của router, trace và token **không** nằm trong response này; chỉ xem qua `/api/v1/chat/traces`:

```json
{
  "route": "agent",
  "router": {"model": "phobert", "label": "multi_step_retrieval", "confidence": 0.94},
  "agent_trace": {"steps": 2, "tools_used": ["search_documents", "get_document_section"]},
  "metrics": {"latency_ms": 1800, "total_tokens": 1550}
}
```

### 9.3. Thay đổi dữ liệu (Alembic `0011_agentic_chat`)

- `chat_messages_source_chk` thêm `agent`, `out_of_scope`, `clarify`; thêm giá trị tương ứng vào `AnswerSource`.
- Bảng `chat_turn_traces`: `message_id` (nullable, vì khách không được lưu tin), `router_mode`, `router_label`, `router_confidence`, `route`, `fallback_reason`, `model`, `steps`, `tool_calls` (JSONB), `retrieved_chunk_ids`, `latency_ms`, `prompt_tokens`, `completion_tokens`, `created_at`.
- Trace của khách không lưu nội dung câu hỏi. Tool `query` chỉ được lưu toàn văn trong lượt benchmark.
- ORM trong `app/db/models/chat.py`, SQL trong `migrations/sql/`, theo đúng cách của các revision trước.

## 10. Cấu trúc thư mục

Chỉ liệt kê phần mới hoặc phần sửa. Backend nằm trong `apps/api/app`; `app/ai` là phần thuần, không truy cập DB, `app/services` là phần có DB.

```text
admission-x-ai/
├── apps/api/app/
│   ├── api/routes/
│   │   ├── chat.py                      # sửa: truyền cấu hình router
│   │   ├── router_admin.py              # mới: /router/predict
│   │   └── evaluation.py                # mới: /evaluation/runs
│   ├── services/
│   │   ├── chat_service.py              # sửa: Chat Orchestrator
│   │   ├── rag/                         # sửa: retrieval.py, generation.py, pipeline.py
│   │   ├── agent_tools.py               # mới: Tool Registry và 3 tool
│   │   └── chat_trace_service.py        # mới: ghi và đọc trace
│   ├── ai/
│   │   ├── llm/openai_chat.py           # sửa: usage, generate_with_tools
│   │   ├── citations.py                 # mới: kiểm tra trích dẫn dùng chung
│   │   ├── agents/academic/agent.py     # mới: vòng lặp Agent
│   │   └── routing/
│   │       ├── rules.py                 # mới
│   │       ├── phobert.py               # mới
│   │       └── policy.py                # mới
│   └── db/models/chat.py                # sửa: AnswerSource, ChatTurnTrace
├── apps/api/migrations/                 # 0011_agentic_chat
├── apps/api/tests/
│   ├── test_routing_rules.py
│   ├── test_routing_phobert.py
│   ├── test_agent_tools.py
│   └── test_agent_loop.py
├── apps/web/src/                        # rag-eval, chat: theo mục 8
├── ml/phobert/
│   ├── data/
│   ├── artifacts/                       # không commit
│   ├── prepare_dataset.py
│   ├── train.py
│   ├── evaluate.py
│   └── configs/
├── evals/
│   ├── datasets/academic_rag_v1.jsonl
│   └── harness/live_runner.py
└── docs/agentic-rag/
    ├── 01-routing-guideline.md
    ├── 02-agent-architecture.md
    ├── 03-phobert-training.md
    └── 04-evaluation-report.md
```

Không đặt code dưới `app/` ở gốc repo. Các test crawler ở `tests/` gốc không liên quan. Thêm `ml` vào `npm run lint:api`; test frontend mới phải thêm tay vào script `test` của `apps/web/package.json`.

## 11. Cấu hình

Thêm vào `core/config.py` và `.env.example`:

```dotenv
ROUTER_MODE=off                # off | rules | phobert; bật rules sau khi tuần 1 đạt nghiệm thu
ROUTER_THRESHOLD=0.75
PHOBERT_MODEL_PATH=ml/phobert/artifacts/router
AGENT_ENABLED=false            # bật sau khi tuần 2 đạt nghiệm thu
MAX_AGENT_STEPS=3
MAX_TOOL_CALLS=4
MAX_AGENT_TOTAL_TOKENS=6000
TOOL_TIMEOUT_SECONDS=10
MAX_RETRIEVAL_TOP_K=5
MAX_CHAT_HISTORY_MESSAGES=6
AGENT_FALLBACK=standard_rag
```

Giữ nguyên các cấu hình đã có: `OPENAI_CHAT_MODELS`, `OPENAI_EMBEDDING_MODEL`, `RAG_TOP_K=6`, `RAG_MIN_SIMILARITY=0.30`, `FAQ_MIN_SIMILARITY=0.45`.

Các giá trị là điểm bắt đầu; tuning trên validation/benchmark. `AGENT_FALLBACK=standard_rag` không có nghĩa được phép trả lời khi bằng chứng thiếu.

## 12. Tối ưu chi phí

1. Khớp đúng FAQ trả lời trước, không tốn API.
2. Câu hỏi đơn giản chạy Standard RAG, không gọi Agent.
3. PhoBERT inference local, không tốn API phân loại (nhưng có chi phí tài nguyên máy).
4. Tái sử dụng embedding đã lưu và pgvector hiện tại; dùng lại vector của câu hỏi giữa FAQ và RAG như hiện tại.
5. Giới hạn số bước, tool calls, context tokens và timeout.
6. Cache retrieval theo phiên bản tài liệu và quyền truy cập; tránh cache nhầm giữa người dùng. Chỉ thêm sau khi benchmark cho thấy cần, không dùng Redis.
7. Dùng một model giá thấp hỗ trợ function calling; theo dõi token và quota thực tế qua `chat_turn_traces`.
8. Không bổ sung LangGraph/Redis/Multi-Agent khi chưa cần. `langgraph` đang có trong dependencies nhưng luồng này không dùng.

## 13. Rủi ro và phương án xử lý

| Rủi ro | Biện pháp |
|---|---|
| Router phân loại sai | Threshold, fallback, phân tích confusion matrix |
| Agent gọi tool vòng lặp | Max steps/calls/tokens, timeout, duplicate-call guard |
| Trích dẫn sai | Sổ bằng chứng; verify chunk/document/page tồn tại trong evidence |
| Văn bản nhiều phiên bản | Retrieval chỉ lấy phiên bản hiện tại; văn bản thay thế nhau ở các tài liệu khác nhau chưa phân biệt được (quyết định 3) |
| Prompt injection từ tài liệu | Coi tài liệu là dữ liệu không đáng tin, không làm theo chỉ dẫn trong tài liệu; chạy guardrail trên kết quả tool |
| PhoBERT overfit | Group split, early stopping, held-out test |
| API hết quota | `ModelPool` đổi model; hết thì trả `unavailable`, không bịa câu trả lời |
| Rò rỉ dữ liệu | Tool chỉ đọc tài liệu đã duyệt, log tối thiểu, không ghi nội dung tài liệu vào log |
| Corpus quá nhỏ | Index thêm quy chế trước tuần 4; kết quả trên corpus nhỏ không đủ kết luận |
| Lạm dụng chi phí qua chat công khai | Khách chưa đăng nhập vẫn gọi được `/chat` nhưng không được dùng Agent (quyết định 2) |
| CI nặng do `torch` | CI cài `torch` bản CPU (quyết định 4); xem lại Dockerfile khi triển khai Docker |
| Chờ trích xuất lâu do Gemini 503 | Index sớm, không để sát ngày đánh giá |

## 14. Checklist nghiệm thu cuối

- [x] Standard RAG trả lời có nguồn và số trang.
- [ ] Rule Router phân luồng và ghi log.
- [ ] Agent tự chọn và gọi tool hợp lệ.
- [ ] Agent xử lý câu hỏi cần nhiều điều khoản.
- [ ] Có giới hạn steps/calls/tokens và fallback an toàn.
- [ ] Dataset PhoBERT có guideline và split chống leakage.
- [ ] Fine-tune PhoBERT, lưu checkpoint và báo cáo metrics.
- [ ] PhoBERT Router inference trong FastAPI, có confidence threshold.
- [ ] Có kiểm tra trích dẫn và phân quyền retrieval.
- [ ] So sánh 3 cấu hình trên cùng test set.
- [ ] Đo latency, token usage, chi phí, chất lượng câu trả lời.
- [ ] Demo và báo cáo hoàn chỉnh.

**Thứ tự thực hiện được chốt:** ~~Audit RAG~~ → Standard RAG baseline → Rule Router → 3 Agent Tools → Lightweight Agent → Dataset → Fine-tune PhoBERT → PhoBERT Router → End-to-end Evaluation → Báo cáo.

**Bước tiếp theo:** Ngày 2, mở rộng `rag/retrieval.retrieve`, sau khi chốt quyết định 1 ở mục 15.

## 15. Các quyết định cần chốt

| # | Vấn đề | Trạng thái | Lúc cần chốt |
|---|---|---|---|
| 1 | Câu tìm kiếm không lọc `knowledge_documents.status`. Cả 6 tài liệu đã index đều là `draft` nhưng vẫn được chat dùng. Nếu lọc `published` ngay, chat sẽ không còn nguồn nào | **Chưa chốt.** Đề xuất: coi `curation_approved` + `indexed` là đủ để dùng trong chat; riêng `archived` thì loại ra. Hoặc thêm bước tự động xuất bản khi index xong | Ngày 2 |
| 2 | `/chat` mở cho khách, Agent tốn nhiều lượt gọi model hơn | **Đã chốt:** khách chưa đăng nhập không được dùng Agent. Câu nhiều bước của khách đi Standard RAG; Agent chỉ dành cho người đã đăng nhập | Đã chốt |
| 3 | Chưa có ngày hiệu lực và quan hệ thay thế giữa các văn bản, nên hai quy chế khác năm có thể cùng được trích dẫn | **Chưa chốt.** Đề xuất tạm thời: Agent nêu rõ không xác định được hiệu lực. Nếu cần chính xác hơn: thêm `effective_from`, `superseded_by` và nhập ở HITL | Ngày 8 |
| 4 | Docling kéo theo `torch`; CI không có GPU nên không cần các gói CUDA | **Đã chốt:** CI cài `torch` bản CPU. Chưa triển khai Docker nên chưa đổi Dockerfile; xem lại khi triển khai | Đã chốt |

## 16. Thay đổi so với bản kế hoạch ban đầu

| Bản ban đầu | Bản này | Lý do |
|---|---|---|
| `session_id`, `/chat/sessions/{id}` | `conversation_id`, `/conversations/{id}` | API đã có và frontend đang dùng |
| `services/standard_rag.py`, `retrieval_service.py` | `services/rag/retrieval.py`, `services/rag/generation.py` | Tránh tạo bản trùng |
| `app/` ở gốc, `app/routing/`, `app/agents/` | `apps/api/app/ai/routing/`, `ai/agents/academic/` | Đúng cấu trúc monorepo |
| `tests/` ở gốc | `apps/api/tests/` | `tests/` ở gốc chỉ dành cho crawler |
| LLM Flash chung chung | `OPENAI_CHAT_MODELS`, mặc định `gpt-4o-mini` | Chat chạy bằng OpenAI; Gemini chỉ đọc tài liệu |
| Router chạy đầu tiên | Khớp đúng FAQ và viết lại câu hỏi chạy trước Router | Không tốn API; Router nhận được câu hỏi đầy đủ |
| Lưu trace trong response | Bảng `chat_turn_traces`, chỉ ADMIN xem | Không lộ thông tin nội bộ, không phá hợp đồng frontend |
| Tạo mapping nếu thiếu `section_id` | Dùng `document_chunks.section_id` | Đã có sẵn |
| Load PhoBERT khi backend khởi động | Chỉ load khi `ROUTER_MODE=phobert` | Không làm chậm API ở các chế độ khác |
| `ROUTER_MODE=rules\|phobert` | Thêm `off` | Cần cho cấu hình Traditional RAG và để tắt nhanh |
| Không giới hạn token cụ thể | Thêm `MAX_AGENT_TOTAL_TOKENS` | Checklist nghiệm thu yêu cầu giới hạn token |
| Train bằng GPU cá nhân hoặc Colab | Ưu tiên Colab | GPU máy dev chỉ có 2 GB |
