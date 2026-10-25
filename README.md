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

Các lệnh dưới đây phục vụ chạy **codebase hiện có**; không tự chuyển đổi nội dung tuyển sinh thành học vụ.

### Yêu cầu tiên quyết

- Python `>= 3.11`
- Node.js `>= 20`
- Docker và Docker Compose (tùy chọn)
- `uv` và `npm` cho môi trường phát triển local

### 8.1. Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

- Web App: [http://localhost:3000](http://localhost:3000)
- API Docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### 8.2. Local Development (từ thư mục gốc)

Tại thư mục gốc repository:

```bash
# Cài đặt dependencies
npm run setup

# Hoặc cài đặt thủ công
uv sync
npm --prefix apps/web install

# Chạy frontend và backend đồng thời
npm run dev

# Hoặc chạy riêng từng dịch vụ
npm run dev:api   # hoặc: uv run uvicorn app.main:app --reload --port 8000
npm run dev:web   # hoặc: npm --prefix apps/web run dev
```

### 8.3. Kiểm thử và lint

```bash
# Chạy toàn bộ kiểm thử
npm run test

# Chạy riêng kiểm thử API
npm run test:api

# Chạy riêng bộ kiểm thử đánh giá evals
npm run test:evals

# Kiểm tra linting và formatting
npm run lint:api
npm run format:api
npm run lint:web
```

### 8.4. Crawler tài liệu học vụ — Cổng thông tin sinh viên

Crawler thu thập tin tức học vụ từ cổng thông tin sinh viên [sv.epu.edu.vn](https://sv.epu.edu.vn/sinh-vien-dang-nhap.html) cho 4 danh mục: Bản tin xu hướng mới nhất, Thông báo chung, Cẩm nang sinh viên, Quy định - Quy chế. Mỗi bài viết được lưu kèm các tệp đính kèm (PDF, DOCX, hình ảnh).

```bash
npm run crawler:student-portal                 # 10 bài mới nhất mỗi danh mục
npm run crawler:student-portal -- --max-articles 0   # toàn bộ bài viết
npm run test:crawler
```

Cấu trúc đầu ra:

```text
data/crawled/sv_epu/
├── <danh-mục>/<yyyy-mm-dd>_<slug>/
│   ├── page.html        # trang gốc
│   ├── content.html     # nội dung bài viết
│   ├── content.txt
│   ├── metadata.json    # tiêu đề, ngày, URL, tệp đính kèm (sha256, kích thước)
│   └── files/           # PDF, DOCX, hình ảnh
├── articles.jsonl
└── manifest.json
```

Crawler tuyển sinh cũ (chương trình đào tạo, tin tuyển sinh) và dữ liệu của nó đã được gỡ bỏ.

---

## 9. Danh mục API chính (`apps/api`)

Bảng liệt kê các endpoint kỹ thuật kế thừa và vai trò mong muốn trong đề tài học vụ:

| Method | Endpoint kế thừa | Vai trò trong đề tài mới |
| :--- | :--- | :--- |
| `GET` | `/health` | Kiểm tra trạng thái dịch vụ |
| `POST` | `/api/v1/chat` | Hỏi đáp tài liệu học vụ qua luồng RAG (cần cập nhật tri thức/nghiệp vụ) |
| `GET` | `/api/v1/conversations` | Lịch sử hội thoại của người dùng (cần xác minh phân quyền và lưu trữ) |
| `POST` | `/api/v1/handovers` | Tạo yêu cầu hỗ trợ học vụ (HITL) |
| `GET` | `/api/v1/handovers` | Hàng chờ xử lý của cán bộ học vụ |
| `GET` | `/api/v1/metrics` | Chỉ số sử dụng và đánh giá chất lượng AI |

> Các API quản lý tài liệu, xem trước, tìm kiếm thư viện, tải tệp và báo cáo vấn đề cần được đối chiếu và phát triển theo lộ trình mới.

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
