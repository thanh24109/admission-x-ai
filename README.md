# Xây dựng hệ thống Chatbot hỏi đáp tài liệu học vụ ứng dụng RAG

> **Academic Document Q&A Chatbot — Trường Đại học Điện lực (EPU)**  
> Hệ thống hỗ trợ sinh viên tra cứu và hỏi đáp thông tin học vụ từ tài liệu chính thức, cung cấp câu trả lời có dẫn nguồn và chuyển tiếp đến cán bộ phụ trách khi không đủ căn cứ. Dự án kế thừa nền tảng kỹ thuật của **Admission X AI**; việc chuyển đổi nghiệp vụ học vụ đang được triển khai, không đồng nghĩa mọi chức năng mô tả dưới đây đã hoàn thành.

**Repository kế thừa:** [Admission X AI](https://github.com/thanh24109/admission-x-ai)  
**Đề tài mới:** Xây dựng hệ thống Chatbot hỏi đáp tài liệu học vụ ứng dụng Retrieval-Augmented Generation (RAG).  
**Đơn vị hướng tới:** Trường Đại học Điện lực (Electric Power University — EPU).

---

## 1. Bối cảnh & Thực trạng

Trong quá trình học tập, sinh viên thường xuyên cần tìm hiểu các quy định, hướng dẫn và thủ tục như:

- Quy chế đào tạo, đăng ký và hủy học phần, học lại, cải thiện điểm.
- Điều kiện dự thi, phúc khảo, đánh giá kết quả học tập và điểm trung bình tích lũy.
- Học phí, miễn giảm học phí, học bổng và thời hạn thực hiện các nghĩa vụ học vụ.
- Điều kiện xét tốt nghiệp, chuẩn đầu ra và các thủ tục liên quan.
- Lịch học, lịch thi, xác nhận sinh viên, bảo lưu và những biểu mẫu hành chính.

Thông tin thường phân tán trong các văn bản PDF/DOCX, thông báo và website. Việc tự tìm kiếm tốn thời gian; văn bản có thể có nhiều phiên bản, phạm vi áp dụng khác nhau theo khóa hoặc năm học. Cán bộ phụ trách cũng phải trả lời nhiều câu hỏi lặp lại.

**Bài toán:** Xây dựng một kênh hỏi đáp thống nhất, truy xuất đúng tài liệu có hiệu lực, giải thích thông tin dễ hiểu và cho phép kiểm chứng trực tiếp bằng nguồn gốc văn bản.

---

## 2. Mục tiêu & Chỉ số nghiệm thu (KPIs)

### 2.1. Mục tiêu

- Cung cấp trợ lý hỏi đáp học vụ trực tuyến, ưu tiên các câu hỏi có thể giải đáp từ tài liệu đã công bố.
- Trả lời dựa trên ngữ cảnh được truy xuất bằng RAG, kèm tên tài liệu, trang/điều khoản hoặc đoạn trích khi có dữ liệu.
- Cho phép tìm kiếm, lọc, xem trước và tải tài liệu học vụ được phép công bố.
- Quản lý tài liệu, trạng thái công bố, phiên bản, ngày ban hành, ngày hiệu lực và phạm vi áp dụng.
- Chuyển câu hỏi thiếu căn cứ hoặc cần xử lý cá nhân sang cán bộ học vụ (Human-in-the-Loop — HITL).
- Đo lường chất lượng truy xuất, câu trả lời, trích dẫn và hiệu quả hỗ trợ sinh viên.

### 2.2. Chỉ số nghiệm thu đề xuất

| Chỉ số | Mục tiêu đề xuất | Cách đo |
| :--- | :---: | :--- |
| **Answer Rate** | **≥ 70%** | Tỷ lệ câu hỏi hợp lệ được trả lời hữu ích, không cần bàn giao |
| **Answer Accuracy** | **≥ 85%** | Đối chiếu với bộ câu hỏi và đáp án học vụ đã được chuyên môn xác nhận |
| **Citation Precision** | **≥ 90%** | Tỷ lệ trích dẫn thực sự hỗ trợ nội dung được trả lời |
| **Groundedness** | **≥ 90%** | Tỷ lệ khẳng định có căn cứ từ ngữ cảnh truy xuất |
| **Giảm tải câu hỏi lặp** | **≥ 50%** | So sánh lượng câu hỏi lặp cần cán bộ xử lý trước và sau triển khai |

> *Lưu ý:* Đây là **mục tiêu đề xuất cho đề tài mới**, kế thừa định hướng KPI từ README gốc, **không phải số liệu đã đạt**. Cần thống nhất định nghĩa, tập đánh giá, phương pháp lấy mẫu và thời gian đo trước khi nghiệm thu.

---

## 3. Nguyên tắc & Ràng buộc an toàn

1. **Grounding First:** Chỉ kết luận về quy định học vụ khi có nguồn phù hợp; cung cấp trích dẫn có thể kiểm tra.
2. **Không bịa đặt:** Không tự tạo điều kiện tốt nghiệp, mức học phí, lịch thi, thời hạn hay số hiệu văn bản.
3. **Hiệu lực văn bản:** Phân biệt ngày ban hành, ngày hiệu lực, trạng thái thay thế/hết hiệu lực và phạm vi áp dụng theo khóa, hệ đào tạo, năm học nếu có.
4. **HITL:** Chuyển cán bộ khi thiếu tài liệu, truy xuất không chắc chắn, văn bản mâu thuẫn hoặc cần quyết định học vụ chính thức.
5. **Quyền riêng tư:** Hạn chế thu thập dữ liệu cá nhân (Minimal PII); chỉ truy cập dữ liệu học vụ cá nhân nếu đã có xác thực, phân quyền và cơ sở xử lý phù hợp. Phạm vi MVP ưu tiên tài liệu học vụ chung.
6. **Quản trị nội dung:** Tài liệu chỉ được đưa vào kho tri thức công khai sau khi đáp ứng quy trình kiểm duyệt và công bố.
7. **Hiệu năng & chi phí:** Theo dõi độ trễ, token và chi phí truy xuất/sinh câu trả lời; áp dụng caching khi bảo đảm không trả kết quả từ văn bản đã hết hiệu lực.

---

## 4. Kiến trúc hệ thống (Monorepo Architecture)

Dự án kế thừa cấu trúc monorepo của Admission X AI. Tên thư mục và các endpoint kỹ thuật cũ có thể tiếp tục tồn tại trong giai đoạn chuyển đổi.

```text
admission-x-ai/
├── apps/
│   ├── web/            # Next.js 15 / React 19 — giao diện sinh viên, thư viện và quản trị
│   └── api/            # FastAPI / Python — REST API và các mô-đun AI
│       ├── app/
│       │   ├── api/routes/   # Chat, conversations, handovers, metrics...
│       │   ├── core/         # Cấu hình ứng dụng
│       │   ├── db/           # Tích hợp cơ sở dữ liệu
│       │   ├── schemas/      # Pydantic schemas
│       │   └── ai/           # LangGraph, RAG, guardrails, prompts, memory
│       └── tests/
├── evals/              # Dữ liệu kiểm thử và Agent-Harness
├── workers/            # Workers nạp tài liệu, đánh giá và tác vụ nền
├── supabase/           # Cấu hình/migrations Supabase và pgvector
├── docs/               # Tài liệu thiết kế và đánh giá
└── infra/              # Docker, triển khai và giám sát
```

### Thành phần công nghệ kế thừa

| Tầng | Công nghệ / định hướng | Vai trò |
| :--- | :--- | :--- |
| **Frontend** | Next.js, React, TypeScript | Chat học vụ, thư viện, xem tài liệu, dashboard |
| **Backend** | FastAPI, Pydantic | API và nghiệp vụ hệ thống |
| **AI Orchestration** | LangGraph | Điều phối guardrails, truy xuất, sinh câu trả lời và handover |
| **Retrieval** | RAG, hybrid search, reranking | Tìm đoạn văn bản liên quan |
| **Lưu trữ** | Supabase PostgreSQL, pgvector | Metadata, hội thoại, vectors theo thiết kế |
| **Evaluation** | pytest, Agent-Harness, LLM-as-Judge | Kiểm thử hành vi AI và chất lượng trả lời |
| **Triển khai** | Docker Compose | Môi trường phát triển và chạy dịch vụ |

> Các công nghệ trên được kế thừa từ mô tả kiến trúc ban đầu. Trạng thái triển khai thực tế từng mô-đun cần xác nhận bằng code, cấu hình và kiểm thử trên nhánh làm việc hiện tại.

---

## 5. Luồng xử lý AI (AI Graph Pipeline)

Luồng đề xuất giữ các node cốt lõi từ thiết kế nền tảng và điều chỉnh nghiệp vụ:

```mermaid
flowchart LR
    A[Câu hỏi học vụ] --> B[input_guard]
    B --> C[intent_classifier]
    C --> D[retrieve]
    D --> E[generate]
    E --> F[grounding_check]
    F --> G[confidence_gate]
    G -->|Đủ căn cứ| H[Trả lời kèm trích dẫn]
    G -->|Thiếu căn cứ hoặc cần xác minh| I[HITL - Cán bộ học vụ]
```

- **`input_guard`:** Kiểm tra đầu vào, phát hiện yêu cầu không phù hợp và nội dung rủi ro.
- **`intent_classifier`:** Phân loại quy chế đào tạo, học phần, thi/điểm, tốt nghiệp, học phí, học bổng, thủ tục hoặc ngoài phạm vi.
- **`retrieve`:** Truy xuất tài liệu học vụ có liên quan; ưu tiên tài liệu phù hợp về hiệu lực và phạm vi áp dụng, sau đó rerank.
- **`generate`:** Tổng hợp câu trả lời dựa trên bằng chứng và gắn trích dẫn.
- **`grounding_check`:** Kiểm tra câu trả lời có được đoạn nguồn hỗ trợ hay không.
- **`confidence_gate`:** Chọn trả lời, yêu cầu làm rõ hoặc chuyển cán bộ.

### Luồng dữ liệu tài liệu học vụ (định hướng)

```mermaid
flowchart LR
    A[PDF / DOCX / HTML] --> B[Thu thập hoặc upload]
    B --> C[Trích xuất và chuẩn hóa]
    C --> D[Metadata và phiên bản]
    D --> E[Kiểm duyệt / công bố]
    E --> F[Chunking]
    F --> G[Embedding và indexing]
    G --> H[Vector Store]
    H --> I[RAG Retrieval]
```

Metadata khuyến nghị: `document_id`, tiêu đề, loại tài liệu, cơ quan ban hành, số hiệu, nguồn gốc, ngày ban hành, ngày hiệu lực, trạng thái hiệu lực, phiên bản, khóa/năm học áp dụng, số trang và quyền truy cập. Đây là **thiết kế mục tiêu**, không khẳng định các trường đã tồn tại sẵn trong database.

---

## 6. Giao diện & Vai trò người dùng

### 6.1. Sinh viên

- **Chat AI học vụ:** Đặt câu hỏi, quản lý hội thoại, xem nguồn trích dẫn và đoạn tài liệu được tham chiếu.
- **Lịch sử hội thoại:** Xem lại, đổi tên và quản lý các cuộc hội thoại khi có lưu trữ tương ứng.
- **Thư viện tài liệu:** Tìm kiếm theo tiêu đề/từ khóa, lọc danh mục, sắp xếp và phân trang.
- **Chi tiết tài liệu:** Xem PDF/DOCX theo khả năng hỗ trợ, metadata, mục lục, tài liệu liên quan và tải tệp khi được phép.
- **Câu hỏi gợi ý:** Khám phá các chủ đề học vụ thường gặp.
- **Liên hệ hỗ trợ:** Gửi yêu cầu cho cán bộ khi AI không đủ căn cứ hoặc vấn đề cần xử lý thủ công.

### 6.2. Cán bộ học vụ / Phòng Đào tạo

- Tiếp nhận yêu cầu bàn giao từ chatbot (hàng đợi `/staff/handovers`).
- Kiểm tra nguồn tài liệu và nội dung trả lời.
- Hỗ trợ các trường hợp cần xác minh hoặc quyết định chính thức.
- Theo dõi tình trạng và kết quả xử lý.

### 6.3. Quản trị viên

- Quản lý tài liệu học vụ, danh mục, phiên bản và quy trình công bố (`/admin`).
- Quản lý người dùng, vai trò và quyền truy cập.
- Theo dõi thống kê hội thoại, chủ đề câu hỏi, handover và chất lượng AI.
- Cấu hình mô hình, ngưỡng tin cậy, prompt và các thiết lập RAG được cho phép.
- Theo dõi audit log và hoạt động quản trị.

---

## 7. Đánh giá & Kiểm thử (Evaluation Harness)

Tiếp tục sử dụng định hướng [Agent-Harness](https://github.com/Suirotciv/Agent-Harness) và `pytest-agentharness[langgraph]`:

Các nhóm kiểm thử cho miền học vụ:

- **Answer Rate:** Câu hỏi được trả lời hữu ích hoặc từ chối/chuyển tiếp phù hợp.
- **Answer Accuracy:** Nội dung trả lời đúng so với đáp án đã được xác nhận.
- **Groundedness:** Mọi khẳng định quan trọng đều có căn cứ từ nguồn được truy xuất.
- **Citation Precision:** Trích dẫn đúng tài liệu, đúng trang/đoạn hoặc điều khoản khi dữ liệu hỗ trợ.
- **Retrieval Quality:** Recall@k, MRR hoặc nDCG trên tập câu hỏi học vụ có nhãn.
- **Temporal/Scope Correctness:** Không áp dụng văn bản hết hiệu lực hoặc sai khóa/năm học.
- **Handover Quality:** Chuyển cán bộ đúng trường hợp, không tự kết luận khi thiếu nguồn.
- **Harness Scenarios:** Kiểm tra thứ tự node, guardrails và không lặp vô hạn (`assert_no_loop`).

> *Lưu ý về tập dữ liệu:* Tập `evals/datasets/golden_admission.jsonl` trong codebase là dữ liệu **tuyển sinh**. Cần tạo tập dữ liệu vàng **học vụ** riêng sau khi thu thập tài liệu và xây dựng câu hỏi có đáp án; không đổi tên file cũ rồi mặc định coi dữ liệu đã phù hợp.

---

## 8. Hướng dẫn khởi chạy (Quick Start)

Các lệnh dưới đây phục vụ chạy **codebase hiện có**; không tự chuyển đổi nội dung tuyển sinh thành học vụ. Mọi lệnh đều chạy từ **thư mục gốc** repository: Python là một `uv` workspace (gốc → `apps/api`), nên `uv run` tại gốc dùng được package `app.*`.

### Yêu cầu tiên quyết

- Python `>= 3.11` và [`uv`](https://docs.astral.sh/uv/)
- Node.js `>= 20` và `npm`
- Một project **Supabase** (PostgreSQL + Storage) cho cơ sở dữ liệu và kho tệp
- Docker và Docker Compose (tùy chọn)

### 8.1. Thiết lập lần đầu

Thực hiện đủ 6 bước dưới đây theo thứ tự khi cài dự án trên một máy mới.

**Bước 1. Cài dependencies**

```bash
npm run setup        # = npm install + uv sync + npm --prefix apps/web install
```

**Bước 2. Tạo file `.env`**

Sao chép file mẫu:

```bash
cp .env.example .env
```

Backend và frontend đều đọc file `.env` ở gốc repository. Cần điền tối thiểu các biến sau:

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `DATABASE_URL` | Có | Chuỗi kết nối PostgreSQL của Supabase (`postgresql://postgres:<mật khẩu>@db.<ref>.supabase.co:5432/postgres`). Nếu mạng chỉ có IPv4, API tự chuyển sang pooler của Supabase. |
| `SUPABASE_URL` | Có | `https://<ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Có | Secret key (`sb_secret_...`), chỉ dùng ở backend để đọc/ghi Storage. Có thể dùng `SUPABASE_SERVICE_ROLE_KEY` thay thế. **Không commit, không đưa vào biến `NEXT_PUBLIC_*`.** |
| `JWT_SECRET` | Có | Chuỗi ngẫu nhiên ≥ 32 ký tự để ký access token. Tạo bằng: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `NEXT_PUBLIC_API_URL` | Có | URL của API mà frontend gọi, mặc định `http://localhost:8000` |
| `API_CORS_ORIGINS` | Có | Origin của web, mặc định `http://localhost:3000` |
| `APP_ENV` | Có | `development` khi chạy local (mới bật được demo login và seed tài khoản) |
| `DEMO_LOGIN_ENABLED` | Không | `true` để hiện nút đăng nhập nhanh (Admin / Cán bộ / Sinh viên) ở `/login`. Chỉ có tác dụng khi `APP_ENV=development`. |
| `DEV_ADMIN_PASSWORD`, `DEV_STAFF_PASSWORD`, `DEV_STUDENT_PASSWORD` | Không | Mật khẩu (≥ 8 ký tự) của 3 tài khoản demo. Tài khoản nào để trống thì không được seed. |
| `STORAGE_BUCKET`, `STORAGE_SIGNED_URL_TTL_SECONDS` | Không | Tên bucket và hạn của link tải. Mặc định: `knowledge-documents`, `300` giây. |
| `ADMIN_TEMP_PASSWORD` | Không | Mật khẩu tạm khi quản trị viên tạo hoặc reset tài khoản, mặc định `123456789` |

**Bước 3. Tạo cấu trúc cơ sở dữ liệu**

Migration dùng Alembic và chạy trên `DATABASE_URL`:

```bash
npm run db:migrate:sql   # (tùy chọn) xem trước SQL, không kết nối DB
npm run db:migrate       # áp dụng tất cả migration (0001 → 0004)
npm run db:current       # kiểm tra revision hiện tại, mong đợi: 0004_knowledge_documents_files (head)
```

Lệnh `db:migrate` từ chối chạy khi `APP_ENV=production`, trừ khi thêm `-x allow_production=true`. Migration `0003` tự tạo 7 danh mục tài liệu mặc định.

**Bước 4. Seed tài khoản demo**

Bước này cần `APP_ENV=development` và các biến `DEV_*_PASSWORD`:

```bash
npm run seed:dev               # chạy thử: kiểm tra cấu hình, không ghi DB
npm run seed:dev -- --apply    # tạo/cập nhật 3 tài khoản Admin, Cán bộ học vụ, Sinh viên
```

**Bước 5. Tạo bucket Storage cho tài liệu**

Lệnh này tạo bucket private `knowledge-documents`, giới hạn 50 MB mỗi tệp và chỉ nhận PDF, DOC, DOCX, PPTX, XLSX, JPG, PNG:

```bash
npm run storage:setup                         # chạy thử: xem sẽ thay đổi gì
npm run storage:setup -- --apply --verify     # tạo/cập nhật bucket rồi kiểm tra
```

Cờ `--verify` tải lên một tệp thử rồi kiểm tra 3 điều: backend đọc được tệp, link có chữ ký hoạt động, và URL public không đọc được. Sau đó tệp thử bị xóa.

**Bước 6. (Tùy chọn) Seed tài liệu mẫu vào trang Nguồn tri thức**

Lệnh này đưa các tệp đã crawl ở `data/crawled/sv_epu/` vào kho tri thức (xem mục 8.5 cho phần crawler):

```bash
npm run seed:documents               # chạy thử: liệt kê tệp, danh mục và tiêu đề
npm run seed:documents -- --apply    # tải tệp lên Storage và tạo bản ghi tài liệu
```

Quy tắc khi seed:

- **Danh mục:** tên thư mục cấp 1 phải trùng với slug của một danh mục đã có, ví dụ `quy-dinh-quy-che`.
- **Tiêu đề:** lấy từ tên tệp bỏ phần đuôi, dấu `_` đổi thành khoảng trắng.
- **Kiểm tra:** mỗi tệp đi qua cùng các bước kiểm tra như khi upload trên giao diện (định dạng, nội dung, kích thước).
- **Trùng lặp:** tệp có nội dung trùng với tài liệu đã có sẽ bị bỏ qua, nên chạy lại nhiều lần vẫn an toàn.

### 8.2. Chạy ứng dụng

```bash
npm run dev          # chạy đồng thời API (:8000) và web (:3000)

# Hoặc chạy riêng từng dịch vụ
npm run dev:api      # = uv run uvicorn app.main:app --reload --port 8000
npm run dev:web      # = npm --prefix apps/web run dev

# Build và chạy web ở chế độ production
npm run build:web
npm run start:web
```

- Web App: [http://localhost:3000](http://localhost:3000). Nếu đã bật `DEMO_LOGIN_ENABLED=true`, có thể đăng nhập nhanh ở `/login`.
- API Docs (Swagger): [http://localhost:8000/docs](http://localhost:8000/docs)
- Kiểm tra trạng thái: `GET /health` và `GET /health/db` (kết nối cơ sở dữ liệu)

### 8.3. Docker Compose

```bash
cp .env.example .env   # điền biến như mục 8.1
docker compose up --build
```

Các target trong `Makefile` (`make setup`, `make dev`, `make test`, `make lint-api`...) tương ứng với các script npm.

### 8.4. Kiểm thử và lint

```bash
npm test                     # pytest: apps/api/tests + evals/harness/tests
npm run test:api             # chỉ backend
npm run test:evals           # chỉ bộ kiểm thử eval harness
npm run test:crawler         # kiểm thử parser của crawler
npm --prefix apps/web test   # kiểm thử frontend (Node test runner)

uv run pytest apps/api/tests/test_decision_engine.py::test_name -q   # chạy 1 test

npm run lint:api             # ruff check (apps/api, evals, workers, scripts)
npm run format:api           # ruff format
npm run lint:web             # next lint
npm run build:web            # build frontend (bước CI frontend chạy)
```

**Kiểm thử với cơ sở dữ liệu thật.** Các test `*_live.py` mặc định bị bỏ qua. Chúng chỉ chạy khi đặt biến `AUTH_TEST_DATABASE_URL`, trỏ tới một database được phép ghi (không dùng database production). Mỗi test tạo một schema tạm rồi xóa đi, mất khoảng 25 giây một test trên Supabase. Vì vậy nên chạy theo từng file:

```bash
AUTH_TEST_DATABASE_URL="postgresql://..." uv run pytest apps/api/tests/test_knowledge_documents_upload_live.py -q
```

**Bộ đánh giá offline.** Đây là bước CI backend chạy sau pytest:

```bash
PYTHONPATH=apps/api:. uv run python -m evals.harness.runner \
  --dataset evals/datasets/golden_admission_v1.jsonl --mode all --strict --output evals/reports/ci/golden
```

### 8.5. Crawler tài liệu học vụ — Cổng thông tin sinh viên

Crawler thu thập tin tức học vụ từ cổng thông tin sinh viên [sv.epu.edu.vn](https://sv.epu.edu.vn/sinh-vien-dang-nhap.html) cho 4 danh mục: Bản tin xu hướng mới nhất, Thông báo chung, Cẩm nang sinh viên, Quy định - Quy chế. Mỗi bài viết được lưu kèm các tệp đính kèm (PDF, DOCX, hình ảnh).

```bash
npm run crawler:student-portal                        # 10 bài mới nhất mỗi danh mục
npm run crawler:student-portal -- --max-articles 0    # toàn bộ bài viết
npm run crawler:student-portal -- --categories thong-bao-chung --refresh   # 1 danh mục, crawl lại
```

Các tùy chọn khác: `--max-pages`, `--no-files` (bỏ qua tệp đính kèm), `--rate-limit`, `--output`. Bài đã crawl đầy đủ sẽ được bỏ qua ở lần chạy sau, trừ khi dùng `--refresh`.

Cấu trúc đầu ra:

```text
data/crawled/sv_epu/
├── <danh-mục>/<yyyy-mm-dd>_<slug>/
│   ├── page.html        # trang gốc
│   ├── content.html     # nội dung bài viết
│   ├── content.txt
│   ├── metadata.json    # tiêu đề, ngày, URL, tệp đính kèm (sha256, kích thước)
│   └── files/           # PDF, DOCX, hình ảnh → dùng cho `npm run seed:documents`
├── articles.jsonl
└── manifest.json
```

Crawler tuyển sinh cũ (chương trình đào tạo, tin tuyển sinh) và dữ liệu của nó đã được gỡ bỏ.

### 8.6. Bảng tổng hợp script

| Lệnh | Mục đích |
| --- | --- |
| `npm run setup` | Cài toàn bộ dependencies (root, Python, web) |
| `npm run dev` / `dev:api` / `dev:web` | Chạy API và web ở chế độ phát triển |
| `npm run build:web` / `start:web` | Build và chạy web production |
| `npm run db:migrate` | Áp dụng migration Alembic lên `DATABASE_URL` |
| `npm run db:migrate:sql` | In SQL migration, không kết nối DB |
| `npm run db:current` | Xem revision hiện tại của DB |
| `npm run db:revision -- "mô tả"` | Sinh migration mới từ ORM models |
| `npm run seed:dev [-- --apply]` | Seed 3 tài khoản demo |
| `npm run storage:setup [-- --apply --verify]` | Tạo hoặc cập nhật bucket Supabase Storage |
| `npm run seed:documents [-- --apply]` | Seed tệp đã crawl vào kho tri thức |
| `npm run crawler:student-portal` | Crawl tin tức và tệp từ sv.epu.edu.vn |
| `npm test` / `test:api` / `test:evals` / `test:crawler` | Chạy kiểm thử |
| `npm run lint:api` / `format:api` / `lint:web` | Lint và format |

Các script có chế độ chạy thử (`seed:dev`, `storage:setup`, `seed:documents`) mặc định **không ghi gì**, chỉ in ra những gì sẽ thay đổi. Phải thêm `--apply` thì mới ghi thật.

---

## 9. Danh mục API chính (`apps/api`)

Tài liệu chi tiết từng endpoint có tại `/docs` khi API đang chạy. Lỗi trả về theo dạng `{"detail": {"code", "message"}}`, thông báo bằng tiếng Việt.

| Nhóm | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| Hệ thống | `GET /health`, `GET /health/db` | Công khai | Trạng thái dịch vụ và kết nối DB |
| Xác thực | `POST /api/v1/auth/login`, `refresh`, `logout`, `logout-all`, `change-password`; `GET /api/v1/auth/me` | Theo phiên | Access token JWT 15 phút và refresh token trong cookie HttpOnly |
| Xác thực | `GET /api/v1/auth/demo-accounts`, `POST /api/v1/auth/demo-login` | Chỉ khi `APP_ENV=development` và `DEMO_LOGIN_ENABLED=true` | Đăng nhập nhanh bằng tài khoản demo |
| Người dùng | `/api/v1/admin/users…`, `/api/v1/admin/roles` | ADMIN | Danh sách, thống kê, tạo/sửa/xóa, đổi vai trò, khóa/mở khóa, reset mật khẩu, lịch sử hoạt động |
| Danh mục tài liệu | `GET /api/v1/document-categories` | Đã đăng nhập | Danh sách và tìm kiếm danh mục |
| Danh mục tài liệu | `POST`, `PATCH`, `DELETE /api/v1/document-categories…` | ADMIN | Quản lý danh mục; slug do server sinh |
| Nguồn tri thức | `GET /api/v1/knowledge-documents`, `/stats`, `/{id}`, `/{id}/download` | ADMIN, Cán bộ học vụ | Danh sách, lọc, thống kê, link tải có chữ ký |
| Nguồn tri thức | `POST /api/v1/knowledge-documents` (multipart), `PATCH /{id}`, `POST /bulk/category`, `POST /{id}/reprocess` | ADMIN, Cán bộ học vụ | Tải tài liệu lên Storage, sửa thông tin, đổi danh mục, xử lý lại |
| Nguồn tri thức | `DELETE /api/v1/knowledge-documents/{id}`, `POST /bulk/delete` | ADMIN | Xóa tài liệu và tệp |
| Hỏi đáp | `POST /api/v1/chat` | Công khai (khách hoặc đã đăng nhập) | Hỏi đáp tài liệu học vụ qua luồng RAG (chưa nối tri thức/LLM) |
| Hội thoại | `GET /api/v1/conversations` | Đã đăng nhập | Lịch sử hội thoại |
| Hỗ trợ (HITL) | `POST /api/v1/handovers` / `GET /api/v1/handovers` | Đã đăng nhập / Cán bộ, ADMIN | Tạo yêu cầu hỗ trợ / hàng chờ xử lý |
| Chỉ số | `GET /api/v1/metrics` | ADMIN | Chỉ số sử dụng và chất lượng AI |

> Tài liệu tải lên hiện ở trạng thái "Chờ xử lý": luồng trích xuất và index vào vector store chưa được xây dựng.

---

## 10. Tiến độ phát triển (Feature Roadmap)

### 10.1. Nền tảng kế thừa từ Admission X AI

- [x] Cấu trúc monorepo và cấu hình Docker (`apps/web`, `apps/api`, `infra`).
- [x] Khung API chat (`/api/v1/chat`) và hàng chờ bàn giao (`/api/v1/handovers`).
- [x] Pipeline LangGraph tích hợp trích dẫn và guardrails an toàn.
- [x] Tích hợp ban đầu Agent-Harness và bộ kịch bản kiểm thử nền tảng.

### 10.2. Chuyển đổi sang miền học vụ

- [ ] Chuẩn hóa tên hệ thống, vai trò và thuật ngữ trong giao diện/API.
- [ ] Hoàn thiện workspace Chat AI học vụ và panel trích dẫn nguồn.
- [ ] Hoàn thiện thư viện tài liệu học vụ, bộ lọc và tìm kiếm.
- [ ] Hoàn thiện trang chi tiết tài liệu và trình xem PDF/DOCX.
- [ ] Thu thập, xác thực và phân loại tài liệu học vụ chính thức của EPU.
- [ ] Xây dựng metadata hiệu lực, phiên bản và phạm vi áp dụng.
- [ ] Hoàn thiện ingestion/chunking/embedding/indexing cho kho học vụ.
- [ ] Điều chỉnh intent classifier, prompt, retrieval và grounding check cho miền học vụ.
- [ ] Tích hợp API dữ liệu thật thay cho mock ở các giao diện liên quan.
- [ ] Hoàn thiện handover cho cán bộ học vụ và phân quyền.
- [ ] Xây dựng golden dataset học vụ, chạy đánh giá và đo KPI.

### 10.3. Yêu cầu nâng cao

- [ ] Hybrid retrieval và reranking có đánh giá định lượng.
- [ ] Kiểm tra xung đột và hiệu lực giữa các phiên bản tài liệu.
- [ ] Lịch sử hội thoại nhiều lượt và truy xuất ngữ cảnh an toàn.
- [ ] Dashboard quản trị và audit log đầy đủ.
- [ ] Cache có cơ chế vô hiệu hóa khi tài liệu thay đổi.
- [ ] Quan sát độ trễ, lỗi, chi phí token và chất lượng câu trả lời.
- [ ] Tích hợp dữ liệu học vụ cá nhân **chỉ khi** đã xác định rõ phạm vi, xác thực và quyền truy cập.

---

## 11. Tài liệu liên quan

- [Định hướng sản phẩm (PRODUCT.md)](PRODUCT.md)
- [Đặc tả chi tiết đề tài Học vụ RAG (README_ACADEMIC_RAG_AI.md)](README_ACADEMIC_RAG_AI.md)
- [Đề bài EDU-12 tuyển sinh gốc](docs/EDU-12-DE-BAI.md)
- [Kiến trúc hệ thống](docs/architecture.md)
- [Tài liệu Agent-Harness](docs/agent-harness.md)
- [Tiêu chí đánh giá & Metrics](docs/evaluation.md)

---

## 12. Phạm vi và lưu ý chuyển đổi

Tài liệu này mô tả **đề tài mới trên nền tảng codebase cũ**, không phải biên bản nghiệm thu tính năng. Cần phân biệt:

1. **Đã có trong codebase gốc:** Cấu trúc dự án monorepo, các lệnh chạy, endpoint nền tảng và kiến trúc LangGraph/RAG/HITL.
2. **Đang thiết kế hoặc chuyển đổi:** UI sinh viên, thư viện tài liệu, chi tiết tài liệu, nội dung chatbot và quản trị học vụ.
3. **Cần kiểm chứng/triển khai:** Kho dữ liệu học vụ chính thức, ingestion và seeding, tính hiệu lực văn bản, API tài liệu, lưu trữ hội thoại, evaluation theo dữ liệu học vụ.

Tên thư mục repository `admission-x-ai`, các route `/candidate` và một số tên biến legacy có thể tiếp tục được giữ trong giai đoạn chuyển đổi để tránh thay đổi phá vỡ hệ thống. Việc đổi tên kỹ thuật nên được thực hiện bằng kế hoạch refactor riêng.
