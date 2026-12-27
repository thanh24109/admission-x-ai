# Kế hoạch: thiết kế lại RAG theo kho dữ liệu `E:\crawldataepu`

Ngày lập: 26/12/2026. Trạng thái: **chưa triển khai**, chờ anh chốt các quyết định ở mục 4.

## 1. Bên `crawldataepu` đang có gì

Đây là một dự án độc lập, gồm thu thập dữ liệu và một chatbot mẫu. Phần chatbot đã được đo bằng bộ câu hỏi riêng.

**Dữ liệu** (crawl phần công khai của sv.epu.edu.vn ngày 22/12/2026):

| Thành phần | Nội dung |
|---|---|
| `data/catalog.csv` | 71 tài liệu: 30 quy định, 30 hướng dẫn, 11 biểu mẫu; 16 chủ đề. Mỗi tài liệu có số hiệu, ngày ban hành, `trang_thai` (54 đang hiệu lực, 3 chuyển tiếp, 8 cần kiểm tra, 6 hết hiệu lực), `thay_the_boi`, `ghi_chu`, link nguồn, link file gốc và `dang` |
| `data/markdown/*.md` | Văn bản đã sửa lỗi OCR, có front-matter và dấu `<!-- trang N -->` |
| `data/chunks.jsonl` | 1.145 đoạn, dài trung bình 1.088 ký tự (tối đa 2.070). Mỗi đoạn có `muc` (Điều hoặc đề mục), `trang_dau`, `trang_cuoi` và toàn bộ metadata của tài liệu. Đầu mỗi đoạn có dòng tiêu đề và `[Lưu ý hiệu lực: …]` |
| `tai_lieu/` | 71 file gốc (PDF, ảnh, DOC/DOCX, PPTX), xếp theo loại và chủ đề |
| `danh_gia/` | Ba bộ câu hỏi: 60 câu để chỉnh, 20 câu để riêng, 24 câu thao tác. Cột `can_cu` ghi mã tài liệu kèm cụm nguyên văn. Thư mục này có cả kết quả đo của 3 mô hình |

Văn bản được chia đoạn theo dạng tài liệu (`dang`):

- `theo_dieu`: cắt theo Chương, Điều.
- `theo_de_muc`: cắt theo đề mục.
- `theo_buoc`: mỗi chức năng một đoạn, không cắt giữa một bước.
- `bieu_mau`: giữ cả mẫu trong một đoạn.

Khi bảng bị cắt làm đôi, dòng tiêu đề được lặp lại ở phần sau.

**Kiến trúc chatbot** (`so_do/kien_truc_rag.png`, `chatbot/*.py`):

1. **Phân luồng:** câu chỉ xin tài liệu (regex trên chữ không dấu) thì tìm trong danh mục và trả link, không gọi AI.
2. **Viết lại câu hỏi:** chỉ khi hỏi nối tiếp hoặc gõ không dấu.
3. **Xác định khóa:** đọc khóa (D18, khóa 2023…) từ câu hỏi hoặc lịch sử hội thoại. Bảng `QUY_CHE` cho biết khóa nào theo quy chế nào:
   - QĐ 1688 và QĐ 752: khóa D15 trở về trước.
   - QĐ 1835: D16–D21.
   - QĐ 3685: từ D22.

   Chưa biết khóa thì tìm theo D18 và bật cờ "cần hỏi khóa".
4. **Tìm kiếm lai:**
   - BM25 có ghép cặp từ, dùng cho cả bản có dấu và không dấu.
   - Vector BGE-M3 chạy trên máy, 1.024 chiều.
   - Hai kết quả được ghép bằng RRF. Văn bản hết hiệu lực bị loại; văn bản "cần kiểm tra" nhân hệ số 0,8; quy chế không đúng khóa bị loại.
   - Câu hỏi được mở rộng bằng bảng viết tắt của sinh viên (`VIET_TAT`), viết tắt trong văn bản (`VAN_BAN`) và từ đồng nghĩa (`DONG_NGHIA`).
   - Câu gõ không dấu chỉ dùng BM25.
5. **Lấy đoạn:** 8 đoạn tốt nhất. Chưa biết khóa thì thêm tối đa 3 đoạn của QĐ 3685.
6. **AI viết câu trả lời** theo JSON:
   - `trang_thai` là một trong `tra_loi`, `khong_thay`, `ca_nhan`, `tim_tai_lieu`, `ngoai_pham_vi`.
   - `cac_y` là danh sách ý, mỗi ý có trích dẫn `{doan, nguyen_van}`.
7. **Code kiểm tra trích dẫn:**
   - Câu trích phải có thật trong đoạn (bỏ qua dấu câu, hoa thường và dấu tiếng Việt).
   - Mọi con số trong ý phải nằm trong câu trích, hoặc là năm hay tiêu đề của đoạn.
   - Link trong ý phải có trong đoạn.
   - Sai thì cho AI sửa một lần, vẫn sai thì bỏ ý đó.
8. **Kết quả trả về:** từng ý kèm `[n]`. Mỗi trích dẫn có câu nguyên văn, mục, trang và link file gốc. Kèm theo là các lưu ý: cần hỏi khóa, văn bản cần kiểm tra hiệu lực.
9. **Mô hình AI:** `gpt-4o-mini`, dự phòng Gemini, cấu hình trong `.env`. README ghi `gpt-4o-mini` ngừng ngày 14/1/2027 và sẽ thay bằng `gpt-6-luna`.

**Kết quả đo** (đọc tay, ngày 24/12/2026; "đúng và đủ" trên số câu có đáp án trong tài liệu):

- Tìm kiếm: đoạn đúng nằm trong 5 đoạn đầu ở 53/54 câu bộ chỉnh và 17/19 câu bộ để riêng.
- Trả lời:
  - `gpt-6-luna`: 53/54 và 18/19.
  - `gemini-3.1-flash-lite`: 53/54 và 19/19.
  - `gpt-4o-mini`: 42/54 và 17/19.
- README ghi bộ để riêng đã bị dùng để chỉnh, nên lần đo sau cần câu hỏi mới.

## 2. So với hệ thống hiện tại (`apps/api/app/services/rag`)

| Khía cạnh | Hiện tại | `crawldataepu` | Phải sửa |
|---|---|---|---|
| Nạp tài liệu | Admin tải lên, trích xuất (PyMuPDF, Docling, Gemini), duyệt 2 bước, chia đoạn ≤1.800 ký tự theo tiêu đề | Pipeline ngoài máy: OCR, sửa lỗi, chép tay từ ảnh, chia đoạn theo dạng tài liệu | Cách đưa 71 tài liệu vào (quyết định Q2) |
| Metadata tài liệu | Tên, danh mục, trạng thái xuất bản (`draft/published/archived`) | Loại, chủ đề, số hiệu, ngày ban hành, hiệu lực, văn bản thay thế, ghi chú, link nguồn, khóa áp dụng | Thêm cột vào `knowledge_documents` (migration mới) |
| Vector | OpenAI `text-embedding-3-small`, 1.536 chiều, cột `vector(1536)` | BGE-M3 chạy trên máy, 1.024 chiều | Quyết định Q1 |
| Tìm kiếm | Chỉ vector, ngưỡng `RAG_MIN_SIMILARITY` 0,3, top 6 | BM25 + vector, ghép RRF, trọng số theo hiệu lực, lọc theo khóa, mở rộng từ viết tắt | Viết lại `retrieval.py` |
| Khóa học | Không có | Bảng quy chế theo khóa, cờ "cần hỏi khóa" | Thêm mới; lấy khóa từ hồ sơ (`users.academic_year`) nếu có |
| Xin tài liệu | Không có luồng riêng | Trả link, không gọi AI | Thêm luồng mới |
| Sinh câu trả lời | `{answerable, answer, sources}`, trích dẫn theo đoạn | Từng ý kèm câu nguyên văn, code kiểm tra câu và con số, sửa một lần | Viết lại `generation.py` và `prompts.py` |
| Trích dẫn trả về | `{title, source: "đường dẫn tiêu đề · trang N"}` | Câu nguyên văn, mục, trang, link file gốc, số hiệu, hiệu lực | Đổi schema `ChatResponse` và giao diện chat |
| Mô hình | `gpt-4o-mini` qua ModelPool (chỉ OpenAI) | OpenAI, dự phòng Gemini | Thêm Gemini cho phần trả lời; đổi mô hình trước 14/1/2027 |
| Phân loại, Agent | FAQ, PhoBERT, ý định (vùng xám), Agent ReAct | Không có: AI tự chọn `trang_thai` trong cùng một lần gọi | Quyết định Q3 |
| Đánh giá | `academic_rag_v1` (114 câu trên kho mẫu) | 60 + 20 + 24 câu trên dữ liệu thật | Chuyển các bộ câu hỏi sang `evals/` |

Giữ nguyên: xác thực, phân quyền, lưu hội thoại, FAQ (khớp chính xác và khớp gần nghĩa), chặn chèn lệnh, che thông tin cá nhân, nhật ký `chat_turn_traces`, kênh yêu cầu hỗ trợ.

## 3. Thiết kế đề xuất

```
Câu hỏi ─► chặn chèn lệnh, che PII ─► FAQ khớp chính xác ─► chào hỏi
        ─► xin tài liệu? ── có ─► tìm trong danh mục ─► trả link (không gọi AI)
        ─► viết lại (nối tiếp / không dấu) ─► xác định khóa (câu hỏi > lịch sử > hồ sơ)
        ─► FAQ gần nghĩa
        ─► tìm kiếm lai: BM25 + vector ─► RRF ─► trọng số hiệu lực ─► lọc khóa ─► 8 đoạn (+3 QĐ mới nếu chưa biết khóa)
        ─► AI viết từng ý + câu trích ─► kiểm tra trích dẫn, con số (sửa 1 lần)
        ─► trả lời: ý [n], trích dẫn nguyên văn, link file gốc, lưu ý khóa và hiệu lực
```

### Giai đoạn R1: Dữ liệu và metadata

1. **Migration `0017_document_metadata`** thêm vào `knowledge_documents`:
   - `doc_code` (ví dụ `qd-1835`, duy nhất), `doc_type` (`quy_dinh|huong_dan|bieu_mau`), `topic`, `issuing_number`, `issued_on`.
   - `validity` (`hieu_luc|chuyen_tiep|can_kiem_tra|het_hieu_luc`), `superseded_by`, `validity_note`.
   - `source_url`, `original_file_url`, `structure_kind` (`dang`).
   - `cohort_from`, `cohort_to`: phạm vi khóa áp dụng, thay cho bảng `QUY_CHE` viết cứng trong code.

   `document_chunks` thêm `section_label` (`muc`), `page_from`, `page_to` và cột `tsvector` cho tìm từ khóa (nếu chọn BM25 trong Postgres, xem Q4).
2. **16 chủ đề thành danh mục** (`document_categories`). Loại tài liệu (quy định, hướng dẫn, biểu mẫu) là một cột riêng, không gộp vào danh mục.
3. **Script nhập** `scripts/import_epu_corpus.py`, có dry run và `--apply`:
   - Đọc `catalog.csv`, `markdown/` và `chunks.jsonl`; tải 71 file gốc lên Storage.
   - Tạo tài liệu, phiên bản và các mục; lưu nguyên các đoạn đã chia, không chia lại; tạo vector.
   - Chạy lại thì chỉ cập nhật phần đổi, dựa trên `doc_code` và mã băm nội dung.
4. **Dọn dữ liệu cũ:**
   - Gỡ kho mẫu `[Mẫu]` (`npm run seed:mock-corpus -- --remove --apply`).
   - Gỡ các tài liệu đã seed từ `data/crawled/sv_epu` nếu trùng với kho mới.
   - Chuyển các FAQ đang có sang kiểm tra lại theo văn bản mới.
5. Màn hình quản lý tài liệu hiển thị và cho sửa metadata mới, nhất là hiệu lực và khóa áp dụng.

### Giai đoạn R2: Tìm kiếm

1. **Tìm kiếm lai trong `retrieval.py`:** BM25 có dấu và không dấu kèm cặp từ, cộng vector, ghép bằng RRF với k = 60.
2. **Trọng số hiệu lực:** `het_hieu_luc` bị loại; `can_kiem_tra` nhân 0,8.
3. **Lọc theo khóa:**
   - Dùng `cohort_from/to`. Chưa biết khóa thì lấy khóa mặc định, cấu hình bằng `RAG_DEFAULT_COHORT=18`, và bật cờ "cần hỏi khóa".
   - Đưa thêm tối đa 3 đoạn của quy chế mới.
4. **Từ viết tắt và từ đồng nghĩa:** đưa vào file cấu hình YAML (giống `glossary.yaml` của intent), không viết cứng trong code. Gộp với glossary hiện có.
5. **Nguồn khóa của sinh viên:** câu hỏi, rồi lịch sử hội thoại, rồi hồ sơ (`academic_year`, cần thống nhất định dạng: "D18" hay "2023-2027"). Khóa D22 tương ứng tuyển sinh năm 2027.
6. **Luồng xin tài liệu:** nhận diện câu xin tài liệu, tìm trên mô tả tài liệu, trả 3 tài liệu kèm link, không gọi AI.
7. **Bộ lọc `filters` hiện có** (`document_id`, `category_id`) vẫn giữ, để hỏi trong một tài liệu.

### Giai đoạn R3: Sinh câu trả lời và trích dẫn

1. **`prompts.py`:** đổi sang prompt và lược đồ JSON của `crawldataepu` (`trang_thai`, `cac_y`, `trich_dan`). Đổi tên trường sang tiếng Anh cho đồng bộ với code.
2. **Kiểm tra trích dẫn:** chuyển `tim_trich`, `cac_so`, `so_duoc_phep`, `kiem_tra` thành module thuần `rag/quote_check.py`, có kiểm thử đơn vị. Vòng sửa: sai thì gọi lại một lần, vẫn sai thì bỏ ý; không còn ý nào thì trả "không tìm thấy" kèm tài liệu gần nhất.
3. **`ChatResponse` thêm:**
   - `points`: mỗi ý có danh sách số trích dẫn.
   - `citations`: `quote`, `section_label`, `pages`, `issuing_number`, `validity`, `original_file_url`, `source_url`.
   - `documents`: dùng cho luồng xin tài liệu.
   - `notices`: lưu ý cần hỏi khóa, lưu ý hiệu lực.

   `chat_messages.citations` (JSONB) lưu theo dạng mới; tin nhắn cũ vẫn đọc được.
4. **Giao diện chat:**
   - Hiển thị từng ý với `[n]`, bấm vào thì mở câu nguyên văn và trang.
   - Hiện nút "Hỏi lại theo khóa" khi cần hỏi khóa.
   - Link file gốc: hoặc thêm `media.epu.edu.vn` vào allowlist của `chatClient.ts`, hoặc mở file từ Storage bằng liên kết có thời hạn (quyết định Q5).
5. **Các trạng thái `ca_nhan`, `ngoai_pham_vi`** thay phần từ chối hiện tại. `khong_thay` vẫn hướng dẫn liên hệ cán bộ. Đây là chỗ nối với T3 của kênh yêu cầu hỗ trợ sau này.
6. **Mô hình:**
   - Thêm Gemini vào ModelPool cho phần trả lời; thứ tự cấu hình qua `OPENAI_CHAT_MODELS` và `GEMINI_CHAT_MODELS` (hoặc `CHAT_MODEL_ORDER`).
   - Chọn mô hình mặc định theo kết quả đo: `gpt-4o-mini` kém nhất (42/54) và ngừng ngày 14/1/2027.
   - Gửi ra ngoài tối đa 3 lượt hội thoại trước, như bên `crawldataepu`.

### Giai đoạn R4: Đánh giá

1. **Bộ câu hỏi:** chuyển `cau_hoi.csv`, `cau_hoi_kiem_tra.csv` và `cau_hoi_thao_tac.csv` sang `evals/datasets/epu_rag_v1.jsonl`. Giữ `nhom`, `khoa`, đáp án và `can_cu` (mã tài liệu kèm cụm nguyên văn).
2. **`live_runner.py` đo thêm:**
   - Có đoạn đúng trong 5 đoạn đầu.
   - Loại kết quả đúng.
   - Tỷ lệ ý bị bỏ vì trích sai.
   - Thời gian, token và chi phí cho mỗi 1.000 câu.
3. **Mốc đầu tiên:** chạy hệ thống mới trên cùng câu hỏi và so với số của `crawldataepu` (53/54, 17/19). Đó là mức cần đạt khi đã ghép vào hệ thống chính.
4. **Câu hỏi mới:** viết 20–30 câu chưa từng dùng để chỉnh, làm bộ kiểm tra thật.
5. **Bỏ kho mẫu:** gỡ `academic_rag_v1` và kho mẫu khỏi đánh giá chính, hoặc giữ làm kiểm thử hồi quy cho Agent.

### Giai đoạn R5: Dọn dẹp và tài liệu

- Xoá hoặc tắt những phần không còn dùng, tùy quyết định Q3.
- Cập nhật `CLAUDE.md`, `docs/chat/02-rag-pipeline.md` và vẽ lại sơ đồ.
- Ghi quy trình làm mới dữ liệu: chạy `crawldataepu`, rồi `build.py`, rồi script nhập. Ghi lưu ý `robots.txt` của media.epu.edu.vn, cần xin phép Trường trước khi crawl định kỳ.

## 4. Quyết định (đã chốt ngày 26/12/2026, xem 4.1)

| # | Câu hỏi | Lựa chọn | Em đề xuất |
|---|---|---|---|
| Q1 | Mô hình vector | (a) Giữ OpenAI 1.536 chiều, tạo lại vector cho 1.145 đoạn (vài xu, nhẹ máy chủ). (b) Chuyển sang BGE-M3 chạy trên máy như `crawldataepu`: API phải nạp torch và mô hình khoảng 2,3 GB, cần đổi cột thành `vector(1024)` | **(a)**, rồi đo lại. Nếu kết quả tìm kiếm kém hơn 53/54 rõ rệt thì mới chuyển sang (b) |
| Q2 | Cách đưa dữ liệu vào | (a) Script nhập thẳng các đoạn đã chia, đánh dấu đã duyệt (người duyệt là tài khoản nhập). (b) Đưa từng file qua pipeline trích xuất và duyệt của hệ thống | **(a)**: dữ liệu đã được sửa OCR và chia đoạn kỹ hơn pipeline hiện tại. Pipeline cũ vẫn dùng cho tài liệu thêm sau này |
| Q3 | PhoBERT, bước ý định, Agent | (a) Giữ nguyên, chỉ thay phần RAG bên dưới. (b) Bỏ, dùng một lần gọi AI có `trang_thai` như `crawldataepu`. (c) Tắt mặc định (`ROUTER_MODE=off`), giữ code, đo cả hai rồi chọn | **(c)**: `crawldataepu` đạt 53/54 mà không cần Agent. Agent chỉ đáng giữ nếu số đo cho thấy nó cứu được câu nhiều bước |
| Q4 | BM25 chạy ở đâu | (a) Trong Python, nạp toàn bộ đoạn vào bộ nhớ (1.145 đoạn, rất nhẹ), giống code mẫu. (b) Trong Postgres (`tsvector` hoặc `pg_trgm`) | **(a)**, làm mới bộ nhớ khi chỉ mục thay đổi. Chuyển sang (b) khi số đoạn lên hàng chục nghìn |
| Q5 | File gốc mở từ đâu | (a) Link `media.epu.edu.vn` của Trường. (b) Bản đã tải lên Storage, mở bằng liên kết có thời hạn | **(b)**, kèm link nguồn bài viết để đối chiếu. Link của Trường có thể đổi hoặc bị chặn |
| Q6 | Nguồn dữ liệu chuẩn | (a) `crawldataepu` là nguồn chuẩn; sửa trên web sẽ bị ghi đè khi nhập lại. (b) Sau khi nhập, hệ thống chính là nguồn chuẩn | **(a)** trong lúc làm đồ án; khóa sửa nội dung các tài liệu nhập trên giao diện, chỉ cho sửa metadata |

### 4.1 Kết quả chốt

- **Q1:** lúc đầu chọn (a) giữ embedding OpenAI. Đổi lại ngày 26/12/2026: chỉ dùng BGE-M3, xóa embedding OpenAI (xem 4.4).
- **Q2:** (a) nhập thẳng các đoạn đã chia.
- **Q3:** (c) `ROUTER_MODE=off` mặc định, giữ code PhoBERT, bước ý định và Agent; đo ở R4 rồi mới quyết có bật lại không.
- **Q4:** BM25 **nằm trong DB Supabase**, không giữ trong bộ nhớ:
  - Python tách từ (từ đơn và cặp từ, có dấu và không dấu, viết đủ chữ viết tắt) và ghi vào một bảng chỉ mục đảo `chunk_terms`.
  - Điểm BM25 (k1 = 1,2, b = 0,75) tính bằng SQL, kèm bộ lọc hiệu lực, khóa và danh mục.
  - Không dùng được `pg_search` vì DB không có extension này. `tsvector` không cho điểm BM25.
- **Q5:** (b) file gốc trên Storage:
  - Thêm API cấp link có thời hạn cho người dùng chat, khách cũng tải được.
  - Tin nhắn chỉ lưu id tài liệu và trang, không lưu link.
  - Hiện thêm link bài đăng gốc trên `epu.edu.vn`.
- **Khóa sinh viên** (chốt 26/12/2026): phương án A, giữ cách xác định khóa tự động như R2.
  - Không bao giờ hỏi khóa trước khi trả lời.
  - Thứ tự lấy khóa: câu hỏi ("D18"), rồi hội thoại, rồi niên khóa trong hồ sơ.
  - Không biết khóa thì theo QĐ 1835. Chỉ thêm lưu ý (và nút chọn khóa) khi câu trả lời thật sự khác theo khóa.
  - Không chọn B (bỏ khóa) hay C (luôn hỏi khóa).
- **Q6:** (a) `catalog.csv` luôn là chuẩn. Tài liệu nhập (`origin = 'epu_corpus'`) chỉ xem trên web: không sửa, trích xuất, duyệt hay xóa (409 `imported_document_locked`). Sửa trong crawldataepu rồi nhập lại.

### 4.2 Đã làm (R1)

- **Migration `0017_document_metadata`:**
  - `knowledge_documents` thêm `origin`, `doc_code`, `doc_type`, `issuing_number`, `issued_on`, `posted_on`, `validity`, `superseded_by`, `validity_note`, `source_url`, `original_file_url`, `structure_kind`, `cohort_from`, `cohort_to`, `content_sha256`.
  - `document_chunks` thêm `chunk_key`, `section_label`, `page_from`, `page_to`.
- **Đọc kho dữ liệu:** `app/services/epu_corpus.py` (thuần) đọc và kiểm tra kho.
- **Script nhập `scripts/import_epu_corpus.py`** (`npm run import:epu-corpus -- --source E:/crawldataepu [--purge-others] [--apply]`):
  - Mỗi tài liệu: một phiên bản đã duyệt, mỗi đoạn là một section, embedding tạo từ nguyên văn đoạn.
  - Nhập lại: chỉ làm lại tài liệu có nội dung đổi, metadata đổi thì chỉ cập nhật, tài liệu bị bỏ khỏi catalog thì lưu trữ.
- **Retrieval:** bỏ qua tài liệu `validity = 'superseded'`.

### 4.3 Đã làm (R2)

- **Migration `0018_keyword_index`:** bảng `chunk_terms` (chỉ mục đảo, mỗi đoạn có bản có dấu và bản không dấu) và cột `document_chunks.term_count`.
  - Các từ được ghi cùng transaction với các đoạn (`IndexStage`, script nhập).
  - `npm run index:keywords` dựng lại toàn bộ chỉ mục: 1.145 đoạn ra 660.272 dòng, mất khoảng 1 phút 40 giây.
- **Phần từ khóa:**
  - `rag/keywords.py` (thuần): tách từ và cặp từ, bỏ dấu, viết đủ chữ viết tắt, thêm từ đồng nghĩa, đọc khóa, công thức BM25 và RRF.
  - Từ điển nằm trong `rag/keyword_glossary.yaml`.
- **`retrieval.search`:**
  - Tính BM25 bằng SQL và xếp hạng vector chính xác trên toàn bộ đoạn, rồi ghép bằng RRF có trọng số.
  - Loại văn bản hết hiệu lực và quy chế khác khóa. Văn bản cần kiểm tra nhân 0,8.
  - Chưa biết khóa thì giả định D18, bật `needs_cohort` và thêm 3 đoạn QĐ 3685.
  - Thứ tự xác định khóa: câu hỏi, rồi lịch sử hội thoại, rồi hồ sơ (`academic_year`). Khóa được báo cho mô hình trả lời.
- **Kết quả đo** (đoạn đúng nằm trong top 5 / top 8; bộ chỉnh 54 câu, bộ để riêng 19 câu, bộ thao tác 24 câu):

| Cấu hình | Bộ chỉnh | Bộ để riêng | Bộ thao tác |
|---|---|---|---|
| crawldataepu (BM25 + BGE-M3), top 5 | 53 | 17 | — |
| BM25 | 53 / 53 | 17 / 17 | 23 / 23 |
| Vector OpenAI `3-small` | 41 / 43 | — | — |
| Hybrid, trọng số vector 1, câu không dấu chỉ BM25 | 50 / 51 | 18 / 18 | — |
| **Hybrid, trọng số vector 0,3, vector cả câu không dấu (mặc định)** | **54 / 54** | **18 / 19** | **23 / 24** |

  - `text-embedding-3-large` không tốt hơn `3-small`, nên giữ `3-small`.
  - Bộ để riêng đã dùng để chọn trọng số, nên không còn sạch. Ở R4 cần câu hỏi mới để đo.

### 4.4 Đã làm: chuyển sang BGE-M3

- **Bỏ embedding OpenAI:** xóa `ai/embeddings/openai.py`, `http.py` và cấu hình `OPENAI_EMBEDDING_MODEL`. OpenAI giờ chỉ còn dùng để sinh câu trả lời.
- **`ai/embeddings/bge_m3.py`:**
  - Chạy BGE-M3 trên CPU bằng torch và transformers, giống cách crawldataepu tính: vector [CLS], chuẩn hóa, 1024 chiều.
  - Đọc model từ bộ nhớ đệm Hugging Face, không kết nối mạng.
  - Model nạp một lần cho mỗi tiến trình. API nạp sẵn lúc khởi động, mất khoảng 10 giây. Mỗi câu hỏi mất khoảng 0,2 giây.
- **Migration `0019_bge_m3`:**
  - Cột vector của đoạn và FAQ chuyển sang `vector(1024)`. Vector cũ bị xóa, chỉ một lần.
  - Vector của đoạn được phép rỗng.
- **Nhập kho:**
  - Lấy vector có sẵn trong `data/index/chunks.npy`, khớp theo SHA-1 của nội dung đoạn: đủ 960/960 đoạn còn được tìm.
  - 185 đoạn của 6 văn bản hết hiệu lực không có vector. Các đoạn này vẫn có trong chỉ mục từ khóa, nhưng truy xuất không bao giờ lấy chúng.
  - Hash nội dung có tính cả tên model, nên khi đổi model, lần nhập sau tạo phiên bản mới.
- **FAQ:** `npm run embed:faqs -- --apply` tính lại vector cho 21 FAQ.
- **Kiểm tra trên DB dev:**
  - Luồng tải lên → trích xuất → duyệt 2 bước → index chạy thông với 1 PDF và 1 DOCX mẫu (xóa sau khi kiểm tra).
  - FAQ khớp theo nghĩa, và RAG trả lời có trích dẫn.
- **Kết quả đo với BGE-M3** (top 5 / top 8):

| Cấu hình | Bộ chỉnh | Bộ để riêng | Bộ thao tác |
|---|---|---|---|
| Chỉ vector BGE-M3 | 45 / 48 | — | — |
| **Hybrid, trọng số 0,3, vector cả câu không dấu (mặc định)** | **53 / 53** | **18 / 18** | **23 / 24** |
| Hybrid, trọng số 1, câu không dấu chỉ BM25 (như crawldataepu) | 53 / 53 | 17 / 18 | 23 / 24 |

  - So với OpenAI `3-small` thì kém 1 câu ở mỗi bộ: Q50 "hoc phi 1 tin chi bao nhieu" và B18 "dong bao hiem y te bao nhieu tien". Cả hai đều là câu gõ không dấu.
  - Vẫn giữ trọng số 0,3.

### 4.5 Đã làm (R3)

- **Câu trả lời theo ý và trích nguyên văn** (`rag/prompts.ANSWER_PROMPT`, `ANSWER_SCHEMA`, theo `chatbot/tra_loi.py`):
  - Mô hình trả JSON `{status, points: [{text, quotes: [{passage, quote}]}]}`.
  - `status` là một trong `answered | not_found | personal | document_request | out_of_scope`.
- **Kiểm tra trích dẫn** (`rag/quote_check.py`, thuần):
  - Câu trích phải có nguyên văn trong đoạn được dẫn. Câu dài từ 5 từ mà ghi sai số đoạn thì được tìm lại trong các đoạn khác.
  - Mọi con số và đường link trong ý phải có trong câu trích.
  - Có lỗi thì cho mô hình sửa 1 lần. Lần sau vẫn sai thì bỏ ý sai. Kết quả kiểm tra ghi vào bước `verify` của luồng xử lý.
- **Trích dẫn** (`rag/citations.quote_citations`):
  - Đánh số `[n]` theo ý. Mỗi trích dẫn kèm câu trích, số hiệu, tên ngắn ("QĐ 1835"), điều khoản, trang, hiệu lực, khóa áp dụng và link bài đăng.
  - Không bao giờ lưu URL file.
- **Tìm tài liệu** (`rag/documents.py`):
  - Câu xin mẫu đơn hoặc văn bản (`wants_document`) đi đường tắt, không gọi mô hình.
  - Văn bản được xếp hạng bằng BM25 trên mô tả, ghép RRF với thứ tự văn bản của tìm đoạn.
  - `not_found` cũng kèm các tài liệu gần nhất.
- **Khóa (phương án A):**
  - Không hỏi khóa. Chưa biết khóa thì trả lời theo QĐ 1835 (D18), không thêm đoạn QĐ 3685 (`add_new_cohort=False`).
  - Thông báo `cohort_unknown` có nút chọn khóa D15, D16, D22 chỉ hiện khi câu trả lời dùng quy chế đào tạo.
  - Văn bản cần kiểm tra có thông báo `to_verify`.
- **Mô hình:**
  - `ChatModels` (`ai/llm/chat_models.py`) gọi OpenAI hoặc Gemini theo `CHAT_MODEL_ORDER` (mặc định `openai,gemini`).
  - Cấu hình mới: `OPENAI_CHAT_MODELS` (mặc định `gpt-6-luna`), `GEMINI_CHAT_MODELS` (`gemini-3.1-flash-lite`), `GEMINI_CHAT_TIMEOUT_SECONDS` (30).
  - Mô hình không trả lời được thì hiện 3 đoạn gần nhất kèm trích dẫn.
  - `ROUTER_MODE` mặc định là `off`. Agent chỉ dùng OpenAI.
- **API và dữ liệu:**
  - Migration `0020_chat_answer_details`: cột `chat_messages.details` (status, points, documents, notices) và nguồn `personal`, `documents`.
  - `GET /chat/documents/{id}/file?page=` trả URL ký có hạn của file gốc, khách cũng dùng được, chỉ cho văn bản đang phục vụ chat.
  - Danh sách Nguồn tri thức có thêm metadata, số chunk, bộ lọc `origin` và `validity`, cùng thống kê `serving`, `by_validity`, `by_file_type`, `by_origin`.
- **Giao diện:**
  - Chat: pill trích dẫn kiểu "QĐ 1835 · Điều 24", thẻ tài liệu (mở hoặc tải file gốc, bài đăng gốc), ô thông báo khóa và hiệu lực.
  - Khi `not_found`, sinh viên có nút "Gửi câu hỏi cho cán bộ học vụ". Khi `personal` hoặc `out_of_scope`, có gợi ý câu hỏi.
  - Panel trích dẫn tô vàng câu trích và có nút mở file gốc tại đúng trang.
  - Nguồn tri thức: cột Hiệu lực và Chunk, bộ lọc Nguồn và Hiệu lực, dải thống kê theo hiệu lực. Văn bản nhập kho ghi "Kho văn bản EPU · chỉ xem" và ẩn các thao tác sửa.
- **Kiểm tra:**
  - `tests/test_rag_answer_r3.py` (23 test) và `apps/web/tests/chatAnswer.test.ts`.
  - Đã thử trên DB dev với gpt-4o-mini và Gemini: trả lời có trích dẫn, đường tắt tài liệu, personal, not_found, out_of_scope, khóa D15.
  - Chưa chạy các test cần DB live.

### 4.6 Đã làm: xem quá trình xử lý của văn bản kho EPU

- **Migration `0021_page_provenance`:**
  - Thêm 3 phương pháp trang: `tesseract` (OCR), `transcribed` (chép từ ảnh), `native` (chữ có sẵn trong DOCX, DOC, PPTX).
  - Thêm cột `document_pages.confidence`, `original_text` và `document_versions.provenance`.
- **`epu_corpus.load_pages`** đọc dữ liệu crawldataepu để lại:
  - `data/pages` (phương pháp, độ tin cậy, chữ OCR gốc), `data/corrected`, `data/overrides`, `data/transcripts`.
  - `data/corrections` (`ma_file.json`, từ đã sửa theo trang trong `tu.json`, dòng rác đã bỏ trong `dong_bi_bo.txt`).
  - Kết quả: 685 trang của 71 văn bản.
- **Script nhập kho:** mỗi lần chạy ghi dữ liệu trang và provenance cho phiên bản hiện tại nếu khác, không tạo phiên bản mới. DB dev đã được bổ sung cho cả 71 văn bản.
- **Giao diện `/admin/documents/[id]`** cho văn bản kho:
  - Tab Xử lý & nhật ký: dòng thời gian đăng web → tải tệp → trích chữ → sửa lỗi chữ → cắt đoạn → nhập → index.
  - Tab Nội dung trích xuất: phương pháp và độ tin cậy từng trang, nút "Xem chữ OCR gốc".
  - Tab Cấu hình pipeline: cách cắt đoạn, embedding, hiệu lực, khóa áp dụng.
  - Ẩn các nút Trích xuất lại, Sửa metadata, Xóa; tab Duyệt & sàng lọc chỉ xem.

## 5. Thứ tự làm và ước lượng

| Bước | Nội dung | Phụ thuộc |
|---|---|---|
| 1 | Migration metadata, script nhập (dry run), nhập vào DB dev | Q1, Q2, Q6 |
| 2 | Tìm kiếm lai, khóa học, luồng xin tài liệu, kèm kiểm thử | Bước 1, Q4 |
| 3 | Chuyển bộ câu hỏi, đo phần tìm kiếm so với 53/54 | Bước 2 |
| 4 | Prompt mới, kiểm tra trích dẫn, schema `ChatResponse`, Gemini | Bước 2 |
| 5 | Giao diện chat: ý, trích dẫn, lưu ý khóa, link file | Bước 4, Q5 |
| 6 | Đo đầu cuối, chọn mô hình, quyết định Q3 theo số đo | Bước 4 |
| 7 | Dọn dẹp, cập nhật tài liệu, sơ đồ | Bước 6 |

Mỗi bước kết thúc bằng kiểm thử của riêng bước đó và một lần chạy đo.

## 6. Rủi ro

- **Báo cáo đồ án:** báo cáo hiện mô tả kiến trúc cũ (PhoBERT, Agent, kho mẫu, số đo 91,2%). Thiết kế lại thì chương 2–4 phải viết lại phần RAG và phần đánh giá.
- **Kiểm tra con số khá chặt:** quy tắc "mọi con số phải có trong câu trích" có thể bỏ những ý đúng nhưng diễn đạt lại số. Cần theo dõi tỷ lệ ý bị bỏ.
- **Nhầm khóa:** khóa lấy từ hồ sơ có thể sai hoặc trống, và nhầm khóa thì dẫn đúng câu nhưng sai quy chế. Luôn hiển thị quy chế đang dùng trong câu trả lời.
- **Thời điểm đo:** số đo của `crawldataepu` có trước khi ghép vào hệ thống; FAQ, viết lại câu hỏi và che PII có thể làm số thay đổi.
- **Bản quyền và cho phép:** dữ liệu lấy từ trang công khai, nhưng media.epu.edu.vn chặn robot. Cần xin phép Trường trước khi công bố.
