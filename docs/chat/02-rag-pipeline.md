# Pipeline RAG: từ tài liệu đến câu trả lời

Tài liệu này mô tả hai pipeline của hệ thống hỏi đáp học vụ và chỉ ra file, hàm thực hiện từng bước:

1. **Pipeline nạp tài liệu (indexing):** biến file tải lên thành các chunk có embedding trong pgvector.
2. **Pipeline hỏi đáp (question):** biến câu hỏi của sinh viên thành câu trả lời có trích dẫn, hoặc chuyển cán bộ.

Hai pipeline chỉ gặp nhau ở bảng `document_chunks`.

## 1. Pipeline nạp tài liệu

```mermaid
flowchart LR
    U[Tải lên<br/>knowledge_document_service] --> E[Trích xuất<br/>ExtractStage]
    E -->|trang scan, ảnh| V[Gemini đọc trang<br/>VlmStage]
    E --> R1[HITL 1: sửa và duyệt Markdown<br/>review_service]
    V --> R1
    R1 --> S[Tách mục<br/>sections.split_sections]
    S --> R2[HITL 2: giữ/loại từng mục<br/>review_service]
    R2 --> I[Chia chunk + embedding<br/>IndexStage]
    I --> DB[(document_chunks<br/>pgvector)]
```

| Bước | File | Ghi chú |
|---|---|---|
| Tải lên | `services/knowledge_document_service.py` | Kiểm tra loại file, SHA-256 trùng; file vào Supabase Storage |
| Trích xuất | `ai/ingestion/` (`router.py`, `pdf.py`, `docx.py`, `image.py`), `services/extraction_service.py` | PDF có chữ: PyMuPDF; DOCX: Docling; trang scan và ảnh: Gemini |
| Gemini | `services/vlm_service.py`, `ai/ingestion/vlm.py`, `ai/vlm/` | Đọc từng trang, đổi model khi quá tải |
| Duyệt trích xuất (HITL 1) | `services/review_service.py` | Lưu `reviewed.md`, tách mục theo tiêu đề |
| Sàng lọc (HITL 2) | `services/review_service.py` | Chỉ mục được giữ mới được index |
| Index | `services/index_service.py`, `ai/ingestion/sections.chunk_sections`, `ai/embeddings/` | Chunk ≤ 1.800 ký tự, bảng cắt theo hàng, `heading_path` được embedding cùng nội dung |

Chi tiết: `docs/ingestion/`.

## 2. Pipeline hỏi đáp

Toàn bộ nằm trong `apps/api/app/services/rag/`, mỗi bước một file.

```mermaid
flowchart TD
    Q[Câu hỏi] --> F1{1. Khớp đúng FAQ?}
    F1 -->|có| FA[Trả nguyên văn câu trả lời FAQ]
    F1 -->|không| C[2. Viết lại câu hỏi nối tiếp<br/>query.py]
    C --> F2{Khớp đúng FAQ?}
    F2 -->|có| FA
    F2 -->|không| EMB[Embedding câu hỏi]
    EMB --> F3{3. FAQ gần nhất<br/>model xác nhận?<br/>faq_match.py}
    F3 -->|có| FA
    F3 -->|không| RET[4. Truy xuất pgvector<br/>retrieval.py]
    RET -->|không có nguồn đủ gần| H[Chuyển cán bộ]
    RET --> GEN[5. Sinh câu trả lời từ nguồn<br/>generation.py]
    GEN -->|model nói không đủ<br/>hoặc không trích nguồn| H
    GEN --> CIT[Trích dẫn từ nguồn đã dùng<br/>citations.py]
    CIT --> A[Câu trả lời + trích dẫn]
```

| File | Nội dung |
|---|---|
| `pipeline.py` | `answer_turn`: điều phối các bước 1–5. `run_turn`: khởi tạo model từ cấu hình (OpenAI embedding và chat) và đường dự phòng khi thiếu key. `TurnAnswer`: kết quả của một lượt |
| `query.py` | `condense_question`: viết lại câu nối tiếp ("thế loại giỏi thì sao?") thành câu độc lập từ 6 tin gần nhất; lỗi model thì dùng nguyên câu |
| `faq_match.py` | `choose_faq`: model đọc tối đa 3 FAQ gần nhất và chọn mục thật sự trả lời được, hoặc không chọn |
| `retrieval.py` | `retrieve`: tìm chunk gần nhất, chỉ trong phiên bản hiện tại đã qua 2 bước duyệt và đã index, cùng provider và model embedding. `search_document`: cùng phép tìm trong một tài liệu (tab "Chunk & Kiểm thử") |
| `generation.py` | `answer_question`: gửi các nguồn đã đánh số cho model, nhận JSON `{answerable, answer, sources}`, chặn khi không đủ căn cứ |
| `citations.py` | `build_citations`: trích dẫn chỉ được dựng từ nguồn đã truy xuất mà câu trả lời dùng |
| `prompts.py` | Toàn bộ prompt, JSON schema và câu trả lời cố định (chuyển cán bộ, hệ thống tạm không dùng được) |

Các phần liên quan nằm ngoài package:
- `services/faq_service.py`: lưu FAQ, khớp đúng (`match_exact`) và tìm FAQ gần nhất (`semantic_candidates`).
- `services/chat_service.py`: lưu hội thoại và tin nhắn (`open_turn`, `save_answer`), không trả lời.
- `api/routes/chat.py`: xác thực, lưu lượt hỏi và dựng response.
- `ai/llm/openai_chat.py` và `ai/vlm/pool.ModelPool`: gọi model và đổi model khi quá tải.

### Kết quả của một lượt

`TurnAnswer.source` ghi lại lượt hỏi kết thúc ở đâu:

| `source` | Khi nào |
|---|---|
| `faq` | Khớp FAQ ở bước 1, 2 hoặc 3 |
| `rag` | Bước 5 trả lời được và có trích dẫn |
| `handover` | Không có nguồn đủ gần, model nói nguồn không đủ, hoặc câu trả lời không trích nguồn nào |
| `unavailable` | Không gọi được model embedding hoặc model trả lời |

### Cấu hình

| Biến | Mặc định | Dùng ở |
|---|---|---|
| `OPENAI_CHAT_MODELS` | `gpt-4o-mini` | Bước 2, 3, 5 (danh sách để đổi model khi quá tải) |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Embedding câu hỏi; phải trùng với model khi index |
| `RAG_TOP_K` | 6 | Số chunk đưa cho model ở bước 5 |
| `RAG_MIN_SIMILARITY` | 0,30 | Ngưỡng để một chunk được dùng |
| `FAQ_MIN_SIMILARITY` | 0,45 | Ngưỡng để một FAQ được đưa cho model xét ở bước 3 |

### Những nguyên tắc không được phá

- Chỉ nội dung đã qua 2 bước duyệt mới đến được model trả lời.
- Trích dẫn chỉ trỏ tới nguồn đã thực sự truy xuất.
- Câu trả lời FAQ được trả nguyên văn, không model nào viết lại.
- Mời chuyển cán bộ không tạo ticket.
- Log chỉ ghi số lượng, độ tương đồng và mã lỗi, không ghi câu hỏi hay nội dung tài liệu.

## 3. Agentic RAG sẽ gắn vào đâu

Theo `docs/ADMISSION_X_AI_AGENTIC_RAG_IMPLEMENTATION_PLAN.md`:
- **Router:** chen vào `pipeline.answer_turn`, sau bước 2 (câu hỏi đã được viết lại) và trước bước 3.
- **Truy xuất có bộ lọc:** `retrieval.retrieve` được mở rộng với `section_id` và bộ lọc tài liệu; đây cũng là nền cho tool `search_documents` của Agent.
- **Agent:** thành một nhánh thay thế cho bước 4–5, dùng chung `retrieval.py`, `citations.py` và `prompts.py`.
