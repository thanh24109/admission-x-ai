# Task 1: Audit hiện trạng trước khi xây pipeline trích xuất tài liệu

Tài liệu kiến trúc: [ADMISSION_X_AI_DOCUMENT_EXTRACTION_ARCHITECTURE.md](../ADMISSION_X_AI_DOCUMENT_EXTRACTION_ARCHITECTURE.md) (§12, Task 1).
Ngày audit: 30/10/2026. Nhánh: `feat/document-ingestion`.

Báo cáo chỉ ghi những gì đã kiểm tra trực tiếp trong code, trong database đang cấu hình ở `.env` (chỉ đọc) và trong tập file mẫu `data/crawled/sv_epu`. Task này không sửa code.

Các quyết định đã chốt với chủ dự án ngày 29/10/2026 và được dùng làm đầu vào cho audit:

- **Người duyệt:** ADMIN duyệt cả HITL 1 và HITL 2. Chưa phân phạm vi duyệt cho `ACADEMIC_STAFF`.
- **Lưu Markdown:** lưu trong Supabase Storage, ở **bucket riêng**, không dùng chung bucket `knowledge-documents`.
- **Model Gemini đọc tài liệu:** dùng danh sách model cấu hình được. Khi một model hết quota (429), hệ thống chuyển sang model kế tiếp.
- **Embedding:** đi qua một lớp provider, chuyển đổi được giữa Gemini (gemini-embedding) và OpenAI (text-embedding-3-small).
- **Xử lý nền:** dùng bảng job trong PostgreSQL và một tiến trình worker riêng. Không dùng Redis hay Celery.

---

## 1. Sơ đồ AS-IS

```
 ADMIN / ACADEMIC_STAFF
        │  POST /api/v1/knowledge-documents (multipart)
        ▼
 knowledge_document_service.upload_document
   ├─ kiểm tra đuôi file, magic bytes, ≤ 50 MB, SHA-256 trùng
   ├─ SupabaseStorage.upload ──► bucket "knowledge-documents"  (documents/<uuid>/<slug>.<ext>)
   └─ INSERT knowledge_documents (processing_status = 'pending')
        │
        ✖  DỪNG Ở ĐÂY: không có job, không trích xuất, không Markdown,
           không chunk/embedding. "Xử lý lại" chỉ đặt lại 'pending'.

 workers/ingestion/worker.py      def run(): pass        (stub, không có lệnh chạy)
 ai/rag/ingestion/pipeline.py     raise NotImplementedError
 ai/rag/extraction/*              pipeline PDF Phase 2 (pdfplumber/PyMuPDF), chạy offline
                                  bằng CLI trên layout data/crawled cũ, không nối vào API

 Sinh viên ──► POST /chat ──► run_admission_graph
                 input_guard → intent_classifier → retrieve (trả []) → generate
                 → grounding_check → confidence_gate ──► luôn handover

 Frontend /admin/documents          API thật (danh sách, upload, sửa, xóa, tải)
 Frontend /admin/documents/[id]     mock (pipeline, trang trích xuất, chunk)
 Frontend /admin/documents/sync     mock (hàng đợi xử lý)
```

**TO-BE** (theo tài liệu kiến trúc §2), để so sánh:

```
Upload ► job ► Router trích xuất (PyMuPDF / MarkItDown / Gemini) ► Markdown nháp + provenance
       ► HITL 1 (ADMIN) ► Sectioning + AI đề xuất ► HITL 2 (ADMIN) ► curated.md
       ► Chunking ► Embedding (provider) ► pgvector ► retrieve trong chat ► trả lời có trích dẫn
```

---

## 2. Hiện trạng theo thành phần

Cột "Quyết định": **Dùng lại**, **Mở rộng**, **Làm mới** hoặc **Bỏ qua**.

### 2.1 Upload và lưu file

| Thành phần | Hiện có | Quyết định |
|---|---|---|
| API upload `POST /api/v1/knowledge-documents` | Kiểm tra đuôi file, magic bytes, kích thước, trùng SHA-256. Ghi object trước rồi mới insert row; nếu insert lỗi thì xóa object. | **Dùng lại.** Sau khi insert, tạo thêm một job trích xuất trong cùng transaction. |
| `services/storage.py` (`SupabaseStorage`) | Client async: upload, download, signed URL, remove. `BucketSpec` mô tả bucket. Chỉ hỗ trợ một bucket (`settings.storage_bucket`). | **Mở rộng.** Thêm bucket Markdown (`STORAGE_MARKDOWN_BUCKET`, private, MIME `text/markdown` và `application/json`). Client nhận bucket theo tham số. |
| `scripts/setup_storage.py` | Tạo và kiểm tra bucket tài liệu. | **Mở rộng.** Tạo thêm bucket Markdown. |
| Định dạng cho phép | pdf, doc, docx, pptx, xlsx, jpg, png. | **Đã chốt (§6.1).** Chỉ trích xuất PDF, DOCX, JPG, PNG. |
| `reprocess_document` | Đặt `processing_status = 'pending'`. | **Mở rộng.** Tạo job mới thay vì chỉ đổi cờ. |

### 2.2 Database

Kiểm tra trực tiếp database (schema `public`, chỉ đọc):

| Bảng | Số dòng | Ghi chú |
|---|---|---|
| `knowledge_documents` | 45 | Toàn bộ `pending`: 36 pdf, 6 png, 1 jpg, 2 docx. Đây là 45 file đã seed từ `data/crawled/sv_epu`. |
| `document_categories` | 4 | |
| `users` / `roles` / `auth_sessions` | 4 / 3 / 252 | |
| `user_activity_logs` | 68 | |
| `alembic_version` | `0004_knowledge_documents_files` | |

- **pgvector chưa bật.** Extension `vector` 0.8.2 có sẵn nhưng chưa cài. `unaccent` và `pg_trgm` cũng có sẵn mà chưa cài.
- **Các bảng cũ trong `supabase/migrations/0001_init.sql` không tồn tại trong DB này.** Đó là `admission_documents`, `admission_chunks` (`vector(1536)`), `candidate_profiles` và `handovers`. File SQL đó là bootstrap của hệ tuyển sinh. **Bỏ qua:** không dùng lại `admission_chunks`, tạo bảng chunk mới qua Alembic.

Đối chiếu với mô hình dữ liệu trong kiến trúc (§8):

| Entity §8 | Hiện có | Quyết định |
|---|---|---|
| `documents` | `knowledge_documents` (metadata, file, `storage_key`, `uploaded_by`, `category_id`) | **Dùng lại `knowledge_documents`.** Không tạo bảng `documents` mới. |
| `document_versions` | không có | **Làm mới** (Task 2). |
| `ingestion_jobs` | không có | **Làm mới** (Task 2). |
| trang và provenance | không có | **Làm mới** (Task 2): `document_pages`, mỗi trang ghi phương pháp, model và cảnh báo. |
| `extraction_reviews` | không có | **Làm mới** (Task 4). |
| `document_sections`, `curation_decisions` | không có | **Làm mới** (Task 5–6). |
| `document_chunks` (`VECTOR`) | không có | **Làm mới** (Task 7). Bật extension `vector` ở migration của Task 7. |
| `audit_logs` | `user_activity_logs` (`user_id` NOT NULL, `actor_id`, `action`, `details` JSONB) | **Mở rộng.** Bảng này xoay quanh người dùng (`user_id` là người bị tác động). Ghi thao tác trên tài liệu với `user_id = actor` và `details.document_id`, hoặc thêm cột `resource_id`. Chốt ở Task 4. |

### 2.3 Trạng thái

- Hiện tại có hai trường trạng thái:
  - `knowledge_documents.status` là trạng thái công bố: `draft | published | archived`.
  - `processing_status` là trạng thái xử lý: `pending | processing | indexed | failed`, có CHECK constraint và được dùng cho bộ lọc và thống kê của `/admin/documents`.
- Kiến trúc (§8.2) cần ba nhóm trạng thái: **Extraction**, **Review**, **Index**.
- **Đề xuất:**
  - Thêm ba cột `extraction_status`, `review_status`, `index_status` vào `knowledge_documents`. Chúng là trạng thái của **phiên bản hiện hành**, chép từ `document_versions` để bộ lọc chạy nhanh.
  - Giữ `processing_status` như một **giá trị dẫn xuất** do service tính từ ba cột, để không phá UI và API đang chạy. Không để code nào ghi trực tiếp vào nó nữa, tránh có hai state machine song song.
  - `status` (công bố) giữ nguyên ý nghĩa. Công bố **không** đồng nghĩa đã index.

### 2.4 Phân quyền

- `require_roles(...)` trong `api/deps.py`. Route tài liệu hiện có:
  - `require_document_managers` = ADMIN + ACADEMIC_STAFF, cho đọc, upload, sửa.
  - `require_admin` cho xóa.
- `core/permissions.py` mô tả quyền theo role. File này chỉ mô tả, không tự cấp quyền.
- **Mở rộng:**
  - Xem bản nháp, Markdown, job và tiến trình: ADMIN + ACADEMIC_STAFF.
  - Duyệt HITL 1, HITL 2 và bấm index: **chỉ ADMIN**, theo quyết định đã chốt.
  - STUDENT không truy cập bản nháp.

### 2.5 Module RAG cũ (`apps/api/app/ai/rag`)

| Module | Hiện trạng | Quyết định |
|---|---|---|
| `extraction/` (Phase 2, Task 2.2) | Parser PDF `PdfPlumberParser` / `PyMuPDFParser`, tách text block và bảng theo trang, `classify_page_extraction_status` (không có chữ + có ảnh → `REQUIRES_OCR_REVIEW`), `layout.sort_reading_order`. Đầu vào là đường dẫn file và inventory của layout cũ (`data/processed/inventory`, `data/crawled/raw/pdf`). Có test `tests/test_pdf_extraction.py`. | **Dùng lại có chọn lọc.** Lấy phần phân loại trang và tách text/bảng bằng PyMuPDF làm bước "PDF per-page" của router. Không dùng `ExtractionPipeline`, `provenance.py` và `cli.py` vì chúng gắn với inventory tuyển sinh. Không sửa module cũ; tạo module mới và import hàm cần dùng. |
| `audit/` | Audit nguồn crawl tuyển sinh (inventory, mapping chương trình). | **Bỏ qua.** Không liên quan đến pipeline mới. |
| `ingestion/pipeline.py`, `retrieval/hybrid_retriever.py`, `reranking/reranker.py`, `citations/validator.py` | Stub một vài dòng. | **Làm mới** ở Task 7–8 (hoặc thay thế). |
| `citations/verifier.py` (502 dòng) | Kiểm tra citation cho Phase 1. | **Xem lại ở Task 8.** |

### 2.6 Worker và xử lý nền

- `workers/ingestion/worker.py`, `workers/evaluation/worker.py`, `workers/engagement/worker.py` đều chỉ có `def run(): pass`.
- Không có script npm hay make nào để chạy worker. `docker-compose.yml` không có service worker.
- **Làm mới:**
  - Bảng `ingestion_jobs`.
  - Worker async Python. Worker lấy job bằng `SELECT … FOR UPDATE SKIP LOCKED`, gia hạn lease khi đang chạy, retry có giới hạn và backoff.
  - Lệnh `npm run dev:worker`. Thêm vào `npm run dev` và docker compose.
- Database đi qua Supabase pooler khi mạng chỉ có IPv4 (`core/config.py`). Pooler ở chế độ transaction không hỗ trợ `LISTEN/NOTIFY`, nên worker **poll theo chu kỳ** (vài giây), không dựa vào NOTIFY.

### 2.7 Chat

- `ai/graph/nodes.retrieve` trả `context: []`, nên `generate` luôn trả câu fallback tuyển sinh và chuyển cán bộ.
- Lớp policy, decision và response envelope của Phase 1 đã có test và eval.
- **Task 8:** nối `retrieve` vào pgvector, chỉ lấy chunk của phiên bản đã duyệt, đã công bố và đúng model embedding đang bật. Giữ nguyên các invariant đã có: chỉ bằng chứng chính thức đã xác minh mới tạo `ANSWER` có citation, và câu trả lời từ kiến thức chung không mang citation chính thức.

### 2.8 Thư viện Python (`apps/api/pyproject.toml`)

| Cần cho kiến trúc | Hiện trạng |
|---|---|
| PyMuPDF | có (`pymupdf>=1.28.2`) |
| python-docx | có |
| pdfplumber, pypdf | có (dùng trong module cũ) |
| MarkItDown | **chưa có** |
| `google-genai` (Gemini VLM và embedding) | **chưa có** |
| `openai` (embedding OpenAI) | **chưa có**. `OPENAI_API_KEY` đã có trong `.env.example` nhưng chưa được đọc ở đâu. |
| Pillow | chưa khai báo trực tiếp |
| `pgvector` (kiểu `Vector` cho SQLAlchemy) | **chưa có** |
| LangChain text splitters | chưa có (`langchain-core` có) |
| `httpx` | có |

Task 2 chỉ cần MarkItDown và Pillow. `google-genai` thêm ở Task 3. `openai`, `pgvector` và splitter thêm ở Task 7.

### 2.9 Frontend

| Màn hình | Nguồn dữ liệu | Việc cần làm sau |
|---|---|---|
| `/admin/documents` (danh sách, upload, sửa, xóa) | API thật (`knowledgeDocumentService.ts`); có chế độ demo `NEXT_PUBLIC_KNOWLEDGE_DEMO`. | Hiện ba nhóm trạng thái và tiến độ job thật (Task 2). |
| `/admin/documents/[id]` (tab Tổng quan, Xử lý, Nội dung trích xuất, Chunk, Cấu hình) | mock (`documentDetailService.getPipeline` trả `null` với id thật). Kiểu dữ liệu ở `types/documentPipeline.ts`. | Nối tab Xử lý và Nội dung trích xuất vào job và trang thật (Task 2–3), editor HITL 1 (Task 4). |
| `/admin/documents/sync` (Hàng đợi xử lý) | mock | Nối vào `ingestion_jobs` (Task 2). |
| `/staff/documents/review` | mock | ADMIN duyệt; màn của staff chỉ xem, hoặc dùng sau khi có phân phạm vi. |

Kiểu dữ liệu ở frontend đã khớp phần lớn với kiến trúc: stage, log, `PageSource = "text" | "ocr" | "table"`, `ExtractedPage`, `DocumentVersion`. Nên giữ các kiểu này làm hợp đồng hiển thị và để API trả đúng hình dạng đó.

---

## 3. Tập tài liệu mẫu (`data/crawled/sv_epu`, 45 file)

Phân loại bằng PyMuPDF. Một trang được tính là "có chữ" khi có từ 50 ký tự trở lên trong text layer, và là "scan" khi không có chữ nhưng có ảnh.

| Loại | Số file | Số trang |
|---|---|---|
| PDF có text layer | 10 | 111 |
| PDF hỗn hợp (hướng dẫn OneUni, cổng sv.epu) | 2 | 50 (48 có chữ, 2 scan) |
| **PDF scan hoàn toàn** | **24** | **276** |
| DOCX (đơn học bổng Nitori, Tập đoàn) | 2 | 2 bảng mỗi file, không có ô gộp |
| PNG/JPG (infographic Cẩm nang, thông báo lừa đảo) | 7 | n/a |
| **Tổng PDF** | **36** | **437** |

> **Bổ sung khi làm Task 2 (30/10/2026): text layer hỏng.** 5 file "PDF có text layer" (1688 Quy chế ĐT, 1627 Thực tập TN, 331 Rèn luyện, 752 Sửa đổi quy chế ĐT, 1475 Điều chỉnh 1019; tổng 63 trang) có lớp chữ OCR cũ bị lỗi mã hóa ("TRUoNG BAI HOC BIEN LITe" thay vì "TRƯỜNG ĐẠI HỌC ĐIỆN LỰC").
> - Trang đọc được có 18–33% chữ cái mang dấu tiếng Việt; các trang hỏng có 0%.
> - Bộ trích xuất (`app/ai/ingestion/text_quality.py`) coi trang có dưới 5% chữ có dấu là hỏng. Trang đó được chuyển sang Gemini, kèm cảnh báo `unreadable_text_layer`.
> - Kết quả chạy trên toàn bộ tập mẫu: 97 trang đọc được ngay, **348 trang chờ Gemini (khoảng 78%)**, 1 trang trống. 7 tài liệu xong ngay, 38 tài liệu cần Gemini.

Hệ quả:

1. **Khoảng 64% số trang PDF (278/437) là scan**, gồm gần hết các quy chế quan trọng: 1835 Quy chế đào tạo (43 trang), 1314 Quy chế CTSV (37 trang), 3312 Rèn luyện (36 trang), 1628 Cố vấn học tập (30 trang), cùng các quy định học bổng và học phí. Không có OCR engine, nên mọi trang này phải qua **Gemini VLM**.
   - Gemini là đường xử lý chính, không phải đường dự phòng hiếm khi dùng.
   - Danh sách model dự phòng khi hết quota là cần thiết ngay từ đầu.
   - Chi phí và quota cần được giới hạn theo job.
2. Đầu tháng 10/2026 phần lớn "Thông báo chung" cũng là scan 2–7 trang.
3. Không có `.doc`, `.pptx` hay `.xlsx` trong tập mẫu.
4. Bộ test cho Task 2–3 lấy từ tập này:
   - PDF có chữ: 1688 Quy chế ĐT.
   - PDF scan: 543 Điều chỉnh rèn luyện, đúng ví dụ trong kiến trúc §7.1.
   - PDF hỗn hợp: hướng dẫn OneUni.
   - DOCX: đơn Nitori.
   - Ảnh: infographic học bổng, đúng ví dụ §7.2.

---

## 4. Đề xuất schema cho Task 2 (bản nháp, chưa chạy)

Migration `0005_document_ingestion`. Cách viết giống 0001–0004: SQL idempotent, thêm mới (additive), chạy từng câu một qua `app/db/sql_script.py`.

```sql
-- Phiên bản xử lý của một tài liệu. Mỗi lần trích xuất lại hoặc sửa sau khi duyệt tạo phiên bản mới.
create table document_versions (
  id                uuid primary key default gen_random_uuid(),
  document_id       uuid not null references knowledge_documents(id) on delete cascade,
  version_no        int  not null,
  source_sha256     text not null,          -- file gốc lúc trích xuất
  extraction_status text not null default 'UPLOADED',
                    -- UPLOADED | EXTRACTING | EXTRACTED | EXTRACTION_FAILED
  review_status     text not null default 'NOT_REVIEWED',
                    -- NOT_REVIEWED | NEEDS_EXTRACTION_REVIEW | EXTRACTION_APPROVED
                    -- | NEEDS_CURATION_REVIEW | CURATION_APPROVED | REJECTED
  index_status      text not null default 'NOT_INDEXED',
                    -- NOT_INDEXED | INDEXING | INDEXED | INDEX_FAILED
  extracted_md_key  text,                   -- object key trong bucket Markdown
  reviewed_md_key   text,
  curated_md_key    text,
  page_count        int,
  warnings          jsonb not null default '[]',
  created_by        uuid references users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (document_id, version_no)
);

-- Provenance theo trang: trang được xử lý thế nào, bằng gì.
create table document_pages (
  version_id   uuid not null references document_versions(id) on delete cascade,
  page_no      int  not null,               -- bắt đầu từ 1; ảnh và DOCX coi là 1 "trang"
  kind         text not null,               -- text | scan | mixed | empty | image | docx
  method       text not null,               -- pymupdf | markitdown | python-docx | gemini
  model        text,                        -- tên model Gemini thực sự đã dùng (nếu có)
  char_count   int  not null default 0,
  status       text not null,               -- EXTRACTED | NEEDS_REVIEW | FAILED
  warnings     jsonb not null default '[]',
  primary key (version_id, page_no)
);

-- Job nền cho worker (không dùng Redis).
create table ingestion_jobs (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references knowledge_documents(id) on delete cascade,
  version_id    uuid references document_versions(id) on delete cascade,
  stage         text not null,              -- extract | curate_suggest | index | reindex
  status        text not null default 'queued',
                -- queued | running | succeeded | failed | cancelled
  attempts      int  not null default 0,
  max_attempts  int  not null default 3,
  run_after     timestamptz not null default now(),   -- backoff, chờ quota
  locked_by     text,
  locked_until  timestamptz,                -- lease; quá hạn thì job được lấy lại
  progress      jsonb not null default '{}',-- {"done": 12, "total": 43, "step": "page 12"}
  error_code    text,
  error         text,                       -- không ghi nội dung tài liệu hay secret
  created_by    uuid references users(id) on delete set null,
  created_at    timestamptz not null default now(),
  started_at    timestamptz,
  finished_at   timestamptz
);
create index on ingestion_jobs (status, run_after);
-- Mỗi tài liệu có tối đa một job đang chờ hoặc đang chạy cho cùng một stage.
create unique index on ingestion_jobs (document_id, stage) where status in ('queued', 'running');

-- Trạng thái của phiên bản hiện hành, chép lên knowledge_documents để lọc danh sách.
alter table knowledge_documents add column current_version_id uuid references document_versions(id) on delete set null;
alter table knowledge_documents add column extraction_status text not null default 'UPLOADED';
alter table knowledge_documents add column review_status     text not null default 'NOT_REVIEWED';
alter table knowledge_documents add column index_status      text not null default 'NOT_INDEXED';
```

Các bảng `extraction_reviews`, `document_sections`, `curation_decisions` và `document_chunks` (có `VECTOR(1536)`, `embedding_provider`, `embedding_model`) sẽ ở các migration của Task 4–7, khi đã biết rõ cần những gì.

**Lớp model**, theo quyết định đã chốt (biến môi trường dự kiến):

```
GEMINI_API_KEY=
GEMINI_VLM_MODELS=<model 1>,<model 2>,...   # thứ tự ưu tiên; 429 → model kế tiếp
GEMINI_VLM_COOLDOWN_SECONDS=60
EMBEDDING_PROVIDER=gemini | openai
EMBEDDING_MODEL=<tên model>
EMBEDDING_DIMENSIONS=1536                     # dùng chung; ≤ 2000 để dùng được HNSW
OPENAI_API_KEY=
STORAGE_MARKDOWN_BUCKET=knowledge-markdown
```

---

## 5. Rủi ro

| Rủi ro | Mức | Xử lý |
|---|---|---|
| 64% số trang là scan nên phụ thuộc Gemini (quota, chi phí, độ chính xác số liệu) | Cao | Danh sách model dự phòng; job chờ quota thay vì báo lỗi; giới hạn số trang và chi phí mỗi job; ADMIN duyệt HITL 1 bắt buộc. |
| Gửi tài liệu nội bộ cho Gemini (§11.3) | Trung bình | Chỉ gửi trang hoặc vùng cần VLM; không log nội dung. Đã được chủ dự án cho phép (§6.2). |
| Hai state machine song song (`processing_status` và 3 trạng thái mới) | Trung bình | `processing_status` thành giá trị dẫn xuất; chỉ worker và service ghi 3 trạng thái mới. |
| Job treo khi worker chết | Trung bình | Lease `locked_until`; job quá hạn được lấy lại; `attempts` có giới hạn. |
| Pooler không hỗ trợ `LISTEN/NOTIFY` | Thấp | Worker poll theo chu kỳ. |
| Đổi model embedding làm vector cũ không dùng được | Trung bình | Lưu provider, model và số chiều trên mỗi chunk; đổi provider thì chạy job `reindex`. |
| Module `ai/rag/extraction` cũ gắn với layout tuyển sinh | Thấp | Chỉ import hàm thuần (phân loại trang, tách text); không sửa module cũ, test cũ giữ nguyên. |
| Giao diện có các trường mẫu (số văn bản, loại văn bản, hiệu lực…) mà DB chưa có cột | Thấp | Ngoài phạm vi Task 2. Có thể để Gemini hoặc trích xuất đề xuất các trường này ở bước sau. |

---

## 6. Quyết định đã chốt sau audit (30/10/2026)

1. **Định dạng trích xuất: chỉ PDF, DOCX, JPG, PNG.**
   - Tài liệu hiện tại chỉ có 4 dạng này.
   - `.doc`, `.pptx`, `.xlsx` không có đường trích xuất. Nếu có tài liệu dạng này, nút "Trích xuất" bị khóa và API trả lỗi `unsupported_for_extraction`.
   - Danh sách định dạng cho phép upload giữ nguyên, không thuộc phạm vi task này.
2. **Được phép dùng Gemini** để trích xuất tài liệu của trường. Vẫn chỉ gửi những trang hoặc ảnh cần VLM, và không log nội dung (§11.3).
3. **Trích xuất do ADMIN bấm nút.**
   - Upload không tự tạo job. Tài liệu ở `UPLOADED` cho đến khi ADMIN bấm "Trích xuất" (`POST …/{id}/extract`).
   - "Xử lý lại" cũng là thao tác của ADMIN.
   - Không backfill tự động 45 tài liệu đang có.
5. **ADMIN chọn kiểu trích xuất (bổ sung 01/11/2026).** Hệ thống không tự quyết định đường xử lý.
   - Trước khi chạy, bước **kiểm tra trước** (`GET …/{id}/extraction-preview`) dùng PyMuPDF phân loại từng trang: có chữ tốt, có chữ nhưng nhiều hình ảnh, lớp chữ bị lỗi mã hóa, bản scan, trang trống. Bước này hiện tóm tắt và gợi ý kiểu phù hợp, chưa trích xuất gì.
   - ADMIN chọn một trong ba kiểu:
     - **Tự động (kết hợp):** trang có chữ tốt đọc bằng PyMuPDF/MarkItDown; trang scan, lớp chữ hỏng và ảnh gửi Gemini.
     - **Chỉ MarkItDown/PyMuPDF:** không gửi Gemini; trang chỉ Gemini đọc được để trống, kèm cảnh báo `vlm_not_selected`.
     - **Chọn trang cho Gemini:** ADMIN nhập trang hoặc khoảng trang (ví dụ `3-7, 12`); các trang còn lại đọc bằng PyMuPDF.
   - DOCX chỉ có Tự động hoặc Chỉ MarkItDown (hai kiểu cho kết quả như nhau).
   - Ảnh JPG/PNG có kiểu riêng **Gemini VLM đọc ảnh** (`vlm`, bổ sung 03/11/2026): luôn được chọn sẵn, ba kiểu còn lại bị khóa. Với PDF/DOCX, kiểu này bị khóa.
   - Không có kiểu "Gemini toàn bộ".
   - Kiểu đã chọn được lưu theo phiên bản.
4. **Giới hạn 30 trang mỗi tài liệu.**
   - Tài liệu trên 30 trang cần ADMIN xác nhận: API trả 409 `confirmation_required` (kèm số trang) nếu không gửi `confirm_large=true`. Giao diện hiện hộp xác nhận.
   - Trong tập mẫu có 3 file vượt 30 trang, đều là bản scan: 1835 Quy chế đào tạo (43), 1314 Quy chế CTSV (37), 3312 Rèn luyện (36).

---

## 7. Phạm vi Task 2 (sau khi audit được duyệt)

1. Migration `0005_document_ingestion`, ORM model và test schema, theo cách đang làm với 0002–0004.
2. Bucket Markdown riêng (`storage:setup`).
3. Bảng job và worker (`npm run dev:worker`): lấy job, lease, retry, backoff. Job chỉ được tạo khi ADMIN bấm "Trích xuất".
4. Extraction router:
   - PDF: phân loại từng trang. Trang có chữ đi qua PyMuPDF/MarkItDown. Trang scan đánh dấu `NEEDS_VLM`; Gemini xử lý ở Task 3.
   - DOCX: MarkItDown + python-docx.
   - Ảnh: đánh dấu `NEEDS_VLM`.
   - Kết quả: Markdown nháp kèm provenance từng trang, ghi vào bucket Markdown.
5. API `POST …/{id}/extract` (chỉ ADMIN; quá 30 trang cần `confirm_large=true`), "Xử lý lại" tạo job mới; `processing_status` dẫn xuất từ 3 trạng thái mới.
6. API xem job, phiên bản và trang; nối tab Xử lý, Nội dung trích xuất và màn Hàng đợi vào dữ liệu thật.
7. Test trên đủ ba loại file mẫu (PDF có chữ, DOCX, ảnh), kiểm tra trạng thái đúng.

Gemini (Task 3) chưa có trong Task 2. Trang scan và ảnh sẽ dừng ở trạng thái "cần VLM" cho đến khi Task 3 xong.
