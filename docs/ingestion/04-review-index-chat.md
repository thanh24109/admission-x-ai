# Duyệt, sàng lọc, index và hỏi đáp: luồng ảnh làm trước

Tham chiếu: `docs/ADMISSION_X_AI_DOCUMENT_EXTRACTION_ARCHITECTURE.md` §5 (HITL), §6 (chunking, embedding), §8 (dữ liệu), §11.2. Phần này gộp gọn các Task 4, 6, 7 và 8 để chạy thông một luồng hoàn chỉnh với tài liệu ảnh (JPG/PNG). Quyết định ngày 03/11/2026: PDF, DOCX và việc nâng cấp prompt VLM làm sau.

## 1. Luồng

```text
ảnh ─► extract ─► vlm (Gemini) ─► HITL 1: ADMIN sửa + duyệt Markdown (reviewed.md)
                                      │  tách theo heading → document_sections
                                      ▼
                         HITL 2: ADMIN giữ/loại từng phần → curated.md
                                      │  job index
                                      ▼
            chunk (theo phần, ≤ 1.800 ký tự, bảng giữ header) → embedding → document_chunks (pgvector)
                                      │
                                      ▼
            /api/v1/chat: embed câu hỏi → tìm chunk → LLM trả lời CHỈ từ nguồn → trích dẫn
```

Một nội dung chỉ được đưa vào index khi đã qua **cả hai lần duyệt**. Bước tìm kiếm chỉ đọc chunk thuộc phiên bản *hiện tại* của tài liệu, có `review_status = curation_approved` và `index_status = indexed`.

## 2. Dữ liệu (Alembic `0007_review_and_index`)

| Bảng | Nội dung |
|---|---|
| `document_review_events` | Mọi thao tác duyệt: lưu, duyệt, từ chối. Ghi giai đoạn (`extraction` hoặc `curation`), người làm, lý do, số ký tự trước và sau khi sửa. |
| `document_sections` | Markdown đã duyệt, tách theo heading `##`…`####`. Mỗi phần gồm heading, các heading cha (`parents`), nội dung, các trang nguồn và quyết định `keep` hoặc `exclude`. |
| `document_chunks` | Văn bản của chunk, `heading_path`, các trang, `embedding extensions.vector(1536)` (HNSW, cosine), cùng `provider`, `model`, `dimensions`. |

pgvector được tạo trong schema `extensions` (theo quy ước của Supabase). Câu SQL luôn ghi rõ `extensions.vector` và `operator(extensions.<=>)`, nên không phụ thuộc vào `search_path`.

Markdown nằm trong bucket `knowledge-markdown`: `documents/<id>/v<n>/extracted.md`, `reviewed.md` và `curated.md`.

## 3. API (chỉ ADMIN được thay đổi; ADMIN và cán bộ học vụ được xem)

| Method | Đường dẫn | Việc |
|---|---|---|
| GET | `/knowledge-documents/{id}/review` | Phiên bản hiện tại: bản nháp, Markdown đã sửa, các phần, lịch sử duyệt, số chunk |
| PUT | `…/review` | Lưu chỉnh sửa (`version_id`, `markdown`) |
| POST | `…/review/approve` | Duyệt trích xuất (có thể kèm `markdown` để lưu rồi duyệt luôn), tách thành các phần, chuyển sang `needs_curation_review` |
| POST | `…/review/reject` | Từ chối, bắt buộc có `note`, chuyển sang `rejected` |
| PUT | `…/sections` | Chọn giữ hoặc loại từng phần |
| POST | `…/curation/approve` | Ghi `curated.md`, xếp hàng job `index` (trả về 202) |
| POST | `…/curation/reopen` | Từ bước sàng lọc quay lại bước duyệt trích xuất |
| POST | `…/review/reopen` | Tài liệu đã duyệt sàng lọc (đã index hoặc lỗi index) quay lại `target` = `extraction` (sửa Markdown, các phần được tách lại) hoặc `curation` (giữ nguyên lựa chọn). Vẫn là phiên bản cũ, giữ chỉnh sửa và không gọi Gemini. Chunk bị xóa ngay, nên tài liệu rời khỏi chat cho tới khi index lại. Đang có job index: 409 `extraction_in_progress` |
| GET | `…/chunks` | Danh sách chunk đã index (xem được cả với cán bộ học vụ) |
| POST | `…/chunks/search` | Thử một câu hỏi trên các chunk của tài liệu này: độ tương đồng từng chunk, ngưỡng `RAG_MIN_SIMILARITY` |

Mọi thao tác thay đổi đều phải kèm `version_id`:
- Phiên bản đó đã bị một bản trích xuất mới thay thế: 409 `version_changed`.
- Phiên bản không ở đúng bước: 409 `not_reviewable`.
- Đang có job trích xuất hoặc job Gemini chạy: 409 `extraction_in_progress`.

## 4. Index và embedding

- **Chia chunk** (`app/ai/ingestion/sections.py`):
  - Mỗi phần thành 1 chunk nếu không quá 1.800 ký tự; dài hơn thì cắt ở ranh giới đoạn (khoảng 1.200 ký tự).
  - Bảng lớn được cắt theo hàng và mỗi mảnh lặp lại hàng tiêu đề.
  - Văn bản đem đi embedding là `heading_path` cộng nội dung, ví dụ "Học bổng › Điều kiện", để chunk vẫn hiểu được khi đứng riêng.
- **Embedding** (`app/ai/embeddings/`): chỉ dùng OpenAI `OPENAI_EMBEDDING_MODEL` = `text-embedding-3-small`, 1536 chiều (quyết định 03/11/2026, đã bỏ provider Gemini).
  - Mỗi chunk ghi lại provider và model. Bước tìm kiếm chỉ so câu hỏi với các chunk cùng model, nên đổi model thì phải index lại.
- **Ghi vào DB:** job `index` thay **toàn bộ** chunk cũ của tài liệu trong một transaction. Khi thiếu key, job thất bại với mã `embedding_not_configured`; khi gặp lỗi 429 thì job quay lại hàng chờ.

## 5. Hỏi đáp (`app/services/rag/`, `/api/v1/chat`)

Cấu trúc chi tiết từng bước: [docs/chat/02-rag-pipeline.md](../chat/02-rag-pipeline.md).

1. Câu hỏi được embedding (`task=query`). Lấy `RAG_TOP_K` chunk gần nhất, bỏ các chunk có độ tương đồng dưới `RAG_MIN_SIMILARITY`.
2. Gửi các chunk làm nguồn được đánh số cho `OPENAI_CHAT_MODELS` (đi qua ModelPool, đổi model khi gặp 429, 404 hoặc 5xx). Câu trả lời phải là JSON đúng schema `{answerable, answer, sources}`.
3. Chuyển cho cán bộ học vụ, giữ nguyên thông báo handover cũ, khi:
   - không có nguồn nào đủ gần,
   - model báo không trả lời được,
   - hoặc câu trả lời không trích nguồn nào.

   Trích dẫn chỉ trỏ tới những nguồn đã thực sự được tìm thấy: `{title: tên tài liệu, source: "Mục › Mục con · trang N"}`.
4. Không có `OPENAI_API_KEY`: chat dùng lại khung trả lời cũ (luôn chuyển cán bộ).

Log chỉ ghi số chunk và độ tương đồng, không ghi câu hỏi hay nội dung tài liệu.

## 6. Giao diện

Trang chi tiết tài liệu có thêm tab **Duyệt & sàng lọc**. Khi tài liệu đang chờ duyệt, tab có nhãn "Cần duyệt". Tab gồm:
- **Bước 1:** ảnh gốc bên cạnh ô sửa Markdown, cùng các nút "Lưu chỉnh sửa", "Duyệt trích xuất" (hoặc "Lưu & duyệt") và "Từ chối" (có ô nhập lý do).
- **Bước 2:** danh sách các phần, mỗi phần có nút Giữ/Loại, kèm tổng số phần được giữ và số ký tự sẽ được index. Có nút "Duyệt sàng lọc & index" và "Quay lại sửa nội dung".
- **Sau khi index:** trạng thái và số chunk.
- **Lịch sử duyệt:** ai làm gì, lúc nào, thay đổi bao nhiêu ký tự.

Cán bộ học vụ chỉ được xem. Màn chat dùng thời gian chờ 45 giây.

Tab **Chunk & Kiểm thử** (`live/LiveChunksTab.tsx`) hiện số chunk, model embedding và danh sách chunk (mục, trang, số ký tự, nội dung). Ô **Kiểm thử tìm kiếm** nhập một câu hỏi để xem chunk nào được tìm thấy, độ tương đồng bao nhiêu, và chunk nào nằm dưới ngưỡng mà chat không dùng.

## 7. Kiểm thử

- `tests/test_sections_unit.py`: tách phần, gán trang, heading cha, chia chunk, giữ header của bảng.
- `tests/test_embeddings_chat_unit.py`: embedding OpenAI, client chat, ánh xạ lỗi.
- `tests/test_review_index_schema.py`: kiểm tra migration 0007 khớp với ORM.
- `tests/test_image_flow_live.py` (Postgres thật, pgvector thật, Gemini, embedding và LLM giả): tải ảnh lên → trích xuất → Gemini → sửa và duyệt → loại một phần → index → câu trả lời có trích dẫn. Phần bị loại không bao giờ được gửi tới LLM. Khi model báo không trả lời được thì chuyển cán bộ.
- `apps/web/tests/review.test.ts`: ánh xạ dữ liệu, bước hiện tại, service.

## 8. Chưa làm

- AI đề xuất KEEP/EXCLUDE (Task 5).
- Gộp các phần quá ngắn (ví dụ dòng tiêu đề đầu trang chỉ 9 ký tự) vào phần bên cạnh trước khi chia chunk.
- Trang cho sinh viên mở tài liệu gốc từ trích dẫn.
- Lọc theo trạng thái công bố `status` của tài liệu (hiện mọi tài liệu đều là `draft`).
- Guardrail (prompt injection, PII) trong luồng chat thật.
- Đánh giá chất lượng câu trả lời bằng các câu hỏi ở §13.
