# ADMISSION X AI — KIẾN TRÚC XỬ LÝ VÀ TRÍCH XUẤT TÀI LIỆU CHO RAG

> **Loại tài liệu:** Architecture & Technical Design Proposal  
> **Phiên bản:** 1.0 — 26/10/2026  
> **Phạm vi:** PDF, DOCX, JPG, PNG; chuyển sang Markdown; kiểm duyệt bởi con người (HITL); chọn lọc tri thức; chunking và embedding cho chatbot hỏi đáp tài liệu học vụ.  
> **Trạng thái:** **Phương án thiết kế đã thống nhất trong trao đổi**, không phải báo cáo xác nhận các thành phần đã được triển khai trong mã nguồn.

---

## 1. Bối cảnh, mục tiêu và nguyên tắc

### 1.1. Bối cảnh

Admission X AI là hệ thống chatbot hỏi đáp tài liệu học vụ dành cho sinh viên Trường Đại học Điện lực. Các vai trò chính:

- **STUDENT:** hỏi đáp và tra cứu tri thức học vụ đã được phép truy cập.
- **ACADEMIC_STAFF:** quản lý, đối chiếu, chỉnh sửa và kiểm duyệt nội dung thuộc phạm vi được giao.
- **ADMIN:** quản trị hệ thống, tài liệu, tài khoản và quy trình xử lý.

Nguồn tài liệu thường dài **10–15 trang** (có thể ngắn hoặc dài hơn), bao gồm văn bản hành chính, quyết định, quy chế, phụ lục, bảng biểu, biểu mẫu và infographic. Bài toán không chỉ là *đọc được chữ* mà còn phải *giữ đúng cấu trúc, điều kiện, ngoại lệ và căn cứ trích dẫn*.

### 1.2. Các quyết định đã chốt

1. Hỗ trợ đầu vào **PDF, DOCX, JPG, PNG** trong pipeline trích xuất. Các loại khác (DOC, PPTX, XLSX...) nếu giao diện quản lý file đang cho phép upload thì **không mặc định được hỗ trợ ingestion RAG**; cần thông báo rõ trạng thái/phạm vi.
2. **Markdown (.md)** là định dạng nội dung thống nhất, dễ đọc và cho cán bộ sửa trước khi làm RAG.
3. **Docling** là lựa chọn trích xuất cho **DOCX** (quyết định 06/11/2026, thay MarkItDown). **PDF có lớp text tốt** đi qua **PyMuPDF**. Những chỗ còn nhắc MarkItDown cho PDF trong tài liệu này là thiết kế ban đầu, không phải cách hệ thống đang chạy.
4. **PyMuPDF** dùng để khảo sát **từng trang PDF**, lấy text/layout và render trang hoặc vùng có vấn đề.
5. **Gemini VLM** dùng cho **JPG/PNG**, **PDF scan**, các vùng/bảng có cấu trúc phức tạp hoặc kết quả parser không đáng tin cậy. Không ép mọi tài liệu đi qua VLM.
6. Với **DOCX**, ưu tiên Docling kết hợp **python-docx** để kiểm tra đoạn, heading, bảng và ô gộp. Chỉ render thành ảnh/PDF để gửi VLM khi cần nhìn bố cục; không giả định gửi DOCX thô vào endpoint vision sẽ giữ layout chính xác.
7. Có **HITL 1 — sửa trích xuất** và **HITL 2 — sàng lọc tri thức**, có thể triển khai trong cùng một giao diện nhưng cần lưu trạng thái và lịch sử riêng.
8. AI được phép **đề xuất** nội dung `KEEP`, `EXCLUDE`, `REVIEW`; `SUMMARIZE` là tùy chọn phát triển sau. **Cán bộ phê duyệt cuối cùng**.
9. **JSON không phải đầu vào bắt buộc của embedding**: JSON/JSONB lưu cấu trúc, thông tin nguồn, quyết định HITL. **Chỉ text có ý nghĩa từ section/chunk** được embedding.
10. Chỉ cho phép **phiên bản nội dung đã duyệt** vào kho truy xuất dành cho sinh viên; bản nháp và tài liệu chưa duyệt không được dùng để trả lời.
11. Không triển khai **OCR engine riêng** trong phương án này. Nhận dạng chữ trong ảnh/scan do **Gemini VLM** xử lý (về bản chất vẫn có thao tác nhận dạng ký tự bằng thị giác).
12. **Không yêu cầu Redis**. Ưu tiên FastAPI + PostgreSQL/pgvector; **LangChain** phục vụ RAG/chunking, **LangGraph** chỉ bổ sung nếu cần workflow agent nhiều bước.

### 1.3. Ngoài phạm vi / chưa quyết định

- Chưa xác nhận model Gemini cụ thể, mức giá/giới hạn API, model embedding, nhà cung cấp LLM trả lời và deployment cuối cùng: cần chọn qua benchmark và cấu hình.
- Chưa có bằng chứng rằng ingestion/chunking/embedding/indexing đã tích hợp hoàn chỉnh với trang upload hiện tại. **Upload thành công ≠ đã trích xuất ≠ đã duyệt ≠ đã index.**
- Không yêu cầu fine-tuning VLM, vector DB thứ hai, OCR truyền thống, Redis, Celery hoặc microservices cho MVP.
- Nội dung chính sách học vụ không được AI tự suy diễn, chỉnh sửa giá trị số, hoặc thay đổi nghĩa khi chuẩn hóa/tóm tắt.

---

## 2. Kiến trúc tổng quan

```mermaid
flowchart TD
    U["STUDENT / ACADEMIC_STAFF / ADMIN"] --> WEB["Next.js UI: upload, review, chat"]
    WEB --> API["FastAPI: JWT / RBAC / Documents / Review / Chat"]
    API --> FILES["File storage: bản gốc"]
    API --> DB[("PostgreSQL: metadata, phiên bản, HITL, jobs, chat")]
    API --> ROUTER{"Loại file?"}
    ROUTER -->|PDF| PDF["PyMuPDF: phân tích từng trang"]
    PDF -->|Trang text tốt| MD["MarkItDown / text + layout"]
    PDF -->|Trang scan / bảng hoặc layout khó| VLM["Gemini VLM"]
    ROUTER -->|DOCX| DOCX["Docling + python-docx"]
    DOCX -->|Bảng/layout khó| RENDER["Render vùng/trang từ DOCX"]
    RENDER --> VLM
    ROUTER -->|JPG/PNG| VLM
    DOCX --> NORMALIZE["Markdown đầy đủ + provenance"]
    MD --> NORMALIZE
    VLM --> NORMALIZE
    NORMALIZE --> HITL1["HITL 1: đối chiếu và sửa Markdown"]
    HITL1 --> SECTION["Tách section: điều, khoản, mục, bảng, block"]
    SECTION --> SUGGEST["AI đề xuất KEEP / EXCLUDE / REVIEW"]
    SUGGEST --> HITL2["HITL 2: cán bộ duyệt nội dung"]
    HITL2 --> CURATED["Curated Markdown + section decisions"]
    CURATED --> CHUNK["Structure-aware chunking"]
    CHUNK --> EMBED["Embedding text chunks"]
    EMBED --> PGV[("PostgreSQL + pgvector")]
    WEB --> CHAT["Chat API / LangChain retrieval"]
    CHAT --> PGV
    PGV --> ANSWER["LLM: trả lời tiếng Việt kèm trích dẫn"]
    ANSWER --> WEB
```

**Hai nhánh tách biệt:**

- **Document ingestion:** upload → trích xuất → HITL → chunk → embedding → index.
- **Question answering:** câu hỏi → lọc quyền → truy xuất nội dung đã duyệt → LLM → trả lời có dẫn nguồn.

> `LangGraph` không cần thiết để chuyển file sang Markdown. Có thể thêm sau cho agentic retrieval: đánh giá bằng chứng, truy xuất lại có giới hạn, fallback/chuyển cán bộ.

---

## 3. Ma trận lựa chọn extractor theo định dạng

| Đầu vào | Đường xử lý mặc định | Trường hợp phải dùng Gemini VLM | Điểm cần kiểm tra |
|---|---|---|---|
| PDF native text | MarkItDown + PyMuPDF | Trang có bố cục khó, bảng sai cấu trúc, ảnh chứa thông tin, thứ tự đọc sai | Kiểm tra **theo trang/vùng**, không phán đoán cho cả file |
| PDF scan | PyMuPDF render ảnh từng trang → Gemini | Các trang không có text hữu dụng / text layer lỗi | Giữ số trang và nguồn ảnh; soát bảng, số, điều khoản |
| PDF hỗn hợp | Router theo từng trang; trộn kết quả đúng thứ tự | Chỉ trang/vùng scan hoặc layout khó | Không lặp nội dung native text và kết quả VLM |
| DOCX thông thường | Docling | Không cần nếu text/heading đạt chất lượng | Bảo toàn heading, danh sách, Điều/Khoản |
| DOCX nhiều bảng | Docling + python-docx | Chỉ bảng gộp ô/layout phức tạp mà parser không tái hiện được; render rồi VLM | Cấu trúc ô gộp, điểm số, header, footer bảng |
| JPG/PNG infographic | Gemini VLM theo block bố cục | Mặc định | Đúng quan hệ tiêu đề–nội dung; thứ tự đọc; chữ nhỏ |

### 3.1. Phân loại PDF theo trang

1. Mở PDF bằng PyMuPDF và duyệt mỗi trang.
2. Thu thông tin: độ dài text, blocks/words, phân bố vùng ảnh, mật độ ký tự và trật tự đọc.
3. Không dùng duy nhất ngưỡng `len(text) > 0` để kết luận trang tốt: OCR layer có thể tồn tại nhưng lỗi; trang bìa ít chữ không có nghĩa là scan lỗi.
4. Với trang native text tốt: dùng MarkItDown/PyMuPDF.
5. Với trang scan, ảnh bảng hoặc text sai thứ tự: render trang/crop vùng phù hợp rồi gửi Gemini.
6. Ghép kết quả thành Markdown **theo thứ tự trang và cấu trúc**, kèm tham chiếu nguồn cho từng vùng.
7. Chặn tình trạng một vùng vừa được parser lấy text vừa được VLM lấy lần hai gây trùng nội dung.

### 3.2. DOCX: văn bản hành chính/quyết định

Ưu tiên bảo toàn:

- Cơ quan ban hành; **số, ký hiệu, ngày ban hành, ngày hiệu lực** (metadata quan trọng).
- Tên văn bản và phạm vi áp dụng.
- Căn cứ pháp lý (có thể lập metadata/tóm tắt nhưng không tự loại mất nguồn).
- **Điều / Khoản / Điểm / Mục / Chương / Phụ lục**.
- Danh sách, bảng học phần, điểm số, tín chỉ, điều kiện, ngoại lệ.
- Chức danh ký, nơi nhận: lưu trong bản đầy đủ và metadata khi hữu ích; cân nhắc loại khỏi embedding nếu chỉ là nhiễu.

Nếu bảng DOCX có `rowspan`/`colspan`, Markdown table cơ bản không biểu diễn được đầy đủ: lưu **table JSON** (ô, hàng/cột, span) hoặc **HTML table bên trong Markdown**, tránh làm phẳng sai bảng.

### 3.3. JPG/PNG infographic: Gemini hiểu bố cục trước khi trích xuất

Với ảnh nhiều cột/khối thông tin độc lập:

1. **Layout pass:** xác định `block_id`, tiêu đề, loại block, vị trí, thứ tự đọc, quan hệ giữa các khối.
2. **Extraction pass:** đọc đầy đủ text của từng block, đúng dấu, số, điều kiện, chú thích. Nếu chữ nhỏ thì crop từ ảnh nguồn và đọc lại.
3. **Structured output:** yêu cầu JSON theo schema rõ ràng; chỉ định không tự viết thêm chính sách.
4. **Compose Markdown:** sắp xếp nội dung theo các heading logic, nhưng giữ `block_id` ↔ `source_region` để cán bộ click xem lại ảnh.
5. **HITL:** so sánh ảnh và Markdown, sửa lỗi và duyệt.

**Ví dụ đã thảo luận:** infographic “Hướng dẫn quy định về học bổng” gồm hai nhóm lớn:

- Bên trái: học bổng khuyến khích học tập, học bổng du học, học bổng tuyển sinh đại học chính quy, học bổng tài trợ.
- Bên phải: điều kiện/tiêu chuẩn/mức học bổng du học; hủy bỏ/bồi hoàn; xử lý kỷ luật.

Không được gom ba điều kiện hủy/bồi hoàn thành một câu chung kiểu “vi phạm bị hủy học bổng”; phải giữ từng điều kiện và đúng quan hệ với loại học bổng.

---

## 4. Định dạng đầu ra: file gốc, Markdown và JSON

### 4.1. Không phải mọi thứ đều chuyển sang JSON để embedding

| Artifact | Nội dung | Chức năng |
|---|---|---|
| `original.pdf` / `.docx` / `.png` | File nguồn, bất biến | Preview, đối chiếu, chứng cứ |
| `extracted.md` | Toàn bộ text/tables đã trích xuất dạng Markdown nháp | Đầu vào HITL 1 |
| `reviewed.md` | Markdown đầy đủ đã sửa và xác nhận độ chính xác | Nguồn sự thật để trích xuất tri thức |
| `structure.json` hoặc JSONB | Section/block ID, trang/vùng nguồn, bảng, extraction method, cờ lỗi | UI đối chiếu và máy xử lý |
| `curation.json` hoặc JSONB | Gợi ý AI, quyết định cuối cùng, người duyệt, lý do, phiên bản | HITL 2, audit |
| `curated.md` | Các section được duyệt để index (có thể tổng hợp tự động) | Đầu vào chunking |
| `chunks` (DB) | Text chunk + metadata + embedding | Retrieval |

**Không bắt buộc phải tạo từng file JSON vật lý.** Cách thực tế là lưu `sections`, `reviews`, `chunks` trong PostgreSQL, dùng JSONB cho metadata linh hoạt. File Markdown có thể lưu object storage hoặc database tùy quy mô.

### 4.2. JSON section mẫu — *minh họa, không phải output của Gemini thật*

```json
{
  "section_id": "doc543_sec_02",
  "document_id": "doc543",
  "version": 1,
  "heading": "Điều 2. Hiệu lực",
  "content": "Quyết định có hiệu lực kể từ ngày ký, áp dụng đánh giá kết quả rèn luyện từ học kỳ 2 năm học 2025–2026.",
  "source_pages": [1],
  "content_type": "article",
  "extraction_method": "gemini_vlm",
  "ai_suggestion": "KEEP",
  "reviewer_decision": "KEEP",
  "extraction_review_status": "APPROVED",
  "curation_review_status": "APPROVED"
}
```

- Trường `content` vẫn là **text**, có thể ở dạng Markdown.
- `source_pages` và `source_region` là provenance để dẫn nguồn.
- `ai_suggestion` không đồng nghĩa với việc cán bộ đã duyệt.
- Đối với bảng nhiều ô gộp: có thêm `cells`, `rowspan`, `colspan` hoặc một cấu trúc bảng tương ứng, không chỉ có `content`.

### 4.3. Ví dụ image block JSON

```json
{
  "image_id": "scholarship_001",
  "document_type": "infographic",
  "blocks": [
    {
      "block_id": "left_01",
      "heading": "Học bổng khuyến khích học tập",
      "reading_order": 1,
      "source_region": {"x1": 0.22, "y1": 0.30, "x2": 0.49, "y2": 0.52},
      "content": "[Nội dung trích xuất đầy đủ từ vùng nguồn]",
      "needs_review": true
    },
    {
      "block_id": "right_02",
      "heading": "Hủy bỏ và bồi hoàn học bổng",
      "reading_order": 5,
      "items": [
        "Không hoàn thành chương trình học tập.",
        "Không trở về nước đúng thời hạn quy định.",
        "Vi phạm các quy định được nêu trong hình ảnh trong thời gian du học."
      ],
      "needs_review": true
    }
  ]
}
```

`source_region` ở đây là **tọa độ minh họa**, **không phải bounding box đã được đo từ ảnh thực**. Trong code phải lấy tọa độ thực từ extractor/VLM hoặc trình duyệt review, sử dụng hệ tọa độ nhất quán và kiểm tra sai số.

---

## 5. Hai vòng HITL và sàng lọc tri thức

### 5.1. HITL 1 — Extraction Review (bắt buộc)

**Mục đích:** Xác nhận nội dung Markdown đúng với file gốc, **chưa quyết định có index hay không**.

**Giao diện đề xuất:** Viewer gốc ở trái (PDF/ảnh/DOCX render), Markdown editor ở phải; chọn trang/vùng và highlight đối ứng; cảnh báo số, ngày, bảng, ô gộp, phần không rõ; lưu draft và lịch sử sửa.

**Thao tác:** sửa Markdown, đối chiếu trang, đánh dấu lỗi, yêu cầu chạy Gemini lại vùng có vấn đề, duyệt bản text đầy đủ. Đối với số, điều kiện và ngoại lệ, **không tự sửa bằng suy đoán**.

**Đầu ra:** `reviewed.md` và trạng thái **extraction_review = APPROVED**.

### 5.2. Phân đoạn theo cấu trúc (sectioning)

Từ bản Markdown đã duyệt, tách các đơn vị:

- Decision header; Điều; Khoản; Điểm; Chương; Mục.
- Bảng, nhóm hàng, tiêu đề phụ lục.
- Với infographic: block/sub-block theo chủ đề.

**Một section không nhất thiết là một chunk.** Section ngắn có thể thành một chunk; section dài có thể thành nhiều chunk nhỏ nhưng phải mang theo heading cha và nguồn.

### 5.3. AI đề xuất Content Curation

Mô hình đọc section và đề xuất:

| Action | Nghĩa | Hướng xử lý |
|---|---|---|
| `KEEP` | Có giá trị trả lời trực tiếp; chứa quy tắc, số, điều kiện, ngoại lệ | Giữ **nội dung đúng nguyên nghĩa** để index |
| `EXCLUDE` | Nhiễu, trang trí hoặc lặp thuần túy đã được xác minh | Không embedding; **vẫn giữ bản gốc** |
| `REVIEW` | Mơ hồ, bảng lỗi, thiếu ngữ cảnh hoặc mâu thuẫn | Chặn index đoạn này đến khi được xử lý |
| `SUMMARIZE` *(giai đoạn sau)* | Dài nhưng hữu ích làm định tuyến theo chủ đề | Tạo tóm tắt hỗ trợ retrieval; **không dùng thay nguồn quy định chi tiết** |

Đối với văn bản hành chính, mặc định **giữ** nội dung liên quan phạm vi áp dụng, hiệu lực, điều kiện, ngoại lệ, số liệu, cách chấm điểm, hướng dẫn chấm, phụ lục. Không để LLM tự xóa điều khoản.

### 5.4. HITL 2 — Curation Review

Cán bộ duyệt đề xuất theo từng section: thay `KEEP`/`EXCLUDE`/`REVIEW`, ghi lý do, xem tác động đến những câu hỏi dự kiến; hệ thống lưu người duyệt, thời điểm, phiên bản và thay đổi.

Nếu có bất đồng/mâu thuẫn chưa giải quyết, không được phê duyệt nhầm. Đoạn mâu thuẫn phải gắn `REVIEW`, đồng thời bảo đảm RAG không đưa ra khẳng định chắc chắn dựa trên phần chưa xác minh.

### 5.5. Tài liệu 10–15 trang có nhiều phần “không quan trọng”

Không nên tóm tắt toàn bộ tài liệu 15 trang còn một trang duy nhất rồi embedding bản tóm tắt đó. Một điều kiện đặc biệt ở cuối phụ lục có thể chính là đáp án mà sinh viên cần. Chiến lược an toàn hơn:

1. **Làm sạch nhiễu trình bày:** header/footer lặp, số trang, chữ trang trí.
2. **Giữ dữ kiện có thể được hỏi:** hiệu lực, thẩm quyền, số quyết định, quyền lợi, mức tiền/điểm, hạn, điều kiện, trường hợp ngoại lệ.
3. **Giữ phần có cấu trúc quan hệ:** bảng và hướng dẫn chấm không tách rời.
4. **Tạo bản summary mục lục/chủ đề (tùy chọn):** phục vụ tìm đúng tài liệu, nhưng khi trả lời phải lấy full section/chunk đã duyệt.
5. **Không mất thông tin:** phần `EXCLUDE` không được xóa khỏi `reviewed.md` và file gốc.

---

## 6. Chunking và Embedding: Text được xử lý thế nào?

### 6.1. Khẳng định kiến trúc

- **Không embedding JSON object thô** như chuỗi `{ "section_id": ..., "review": ... }`.
- JSON được đọc để **lọc section đã duyệt**, lấy `heading + content` (và ngữ cảnh cha phù hợp).
- Chunker chia **text/Markdown** theo cấu trúc và giới hạn token.
- Embedding model chuyển **mỗi chunk text** thành một vector số.
- PostgreSQL + pgvector lưu **text gốc của chunk, vector và metadata**.

### 6.2. Pseudocode

```python
approved_sections = section_repository.get_approved_keep_sections(document_version_id)

for section in approved_sections:
    # Bảo toàn tiêu đề Điều/Khoản/Phụ lục trong ngữ cảnh
    semantic_text = f"{section.parent_heading}\n{section.heading}\n{section.content}"
    chunks = structure_aware_split(semantic_text, section=section)

    vectors = embedding_model.embed_documents([chunk.text for chunk in chunks])
    for chunk, vector in zip(chunks, vectors):
        vector_repo.save(
            document_id=section.document_id,
            document_version_id=section.document_version_id,
            section_id=section.id,
            content=chunk.text,
            embedding=vector,
            metadata={
                "page_start": section.page_start,
                "page_end": section.page_end,
                "category_id": section.category_id,
                "heading_path": section.heading_path,
                "content_type": section.content_type,
                "approval_status": "APPROVED"
            }
        )
```

**Lưu ý bảng:** Không tùy tiện chia tách một hàng và tiêu đề cột thành hai chunk độc lập. Với bảng dài, mỗi chunk nhóm vài hàng nhưng **lặp lại tiêu đề bảng, header cột và chú thích cần thiết**. Một dòng của bảng điểm có thể chuyển thành text giàu ngữ cảnh nhưng phải giữ quan hệ mã tiêu chí–mô tả–điểm–điều kiện.

### 6.3. Ví dụ chunk từ tài liệu Quyết định 543/QĐ-ĐHĐL

**Nguồn tham khảo đã thảo luận:** file PDF scan 10 trang về điều chỉnh, bổ sung tiêu chí đánh giá kết quả rèn luyện. Các nội dung dưới đây là **minh họa rút gọn, không phải bộ chunk đã benchmark/được duyệt**.

```json
{
  "document_id": "doc_543",
  "section_id": "decision_article_2",
  "chunk_id": "chunk_0002",
  "content": "Quyết định 543/QĐ-ĐHĐL — Điều 2. Quyết định có hiệu lực kể từ ngày ký, áp dụng đánh giá kết quả rèn luyện từ học kỳ 2 năm học 2025–2026.",
  "metadata": {
    "source_page": 1,
    "document_version": 1,
    "review_status": "APPROVED"
  }
}
```

Trường `content` đi vào embedding, `metadata` phục vụ lọc và trích dẫn. **Không đưa cùng lúc các chuỗi thông tin trạng thái hoặc JSON keys vào embedding nếu không có lợi ích retrieval rõ ràng.**

### 6.4. Retrieval/Answer

1. Sinh viên hỏi bằng **tiếng Việt**.
2. Kiểm tra JWT/RBAC và phạm vi tài liệu được xem.
3. Embed câu hỏi; vector search `pgvector` (có thể thêm keyword/hybrid retrieval sau).
4. **Lọc phiên bản được duyệt và xuất bản**, theo category/scope nếu cần.
5. Lấy các chunk liên quan và metadata nguồn.
6. LLM trả lời **dựa trên đoạn nguồn**, dẫn tên văn bản + Điều/Mục + trang.
7. Nếu không đủ bằng chứng hoặc các nguồn mâu thuẫn: thông báo chưa đủ căn cứ, không tự đoán.

---

## 7. Trường hợp kiểm thử thực tế đã trao đổi

### 7.1. PDF scan — Quyết định 543/QĐ-ĐHĐL

- Tài liệu **10 trang scan**, không có lớp text hữu dụng.
- Trang 1: quyết định điều chỉnh, bổ sung tiêu chí/khung điểm đánh giá kết quả rèn luyện; áp dụng từ học kỳ 2 năm học 2025–2026.
- Trang 2–5: **Phụ lục 1**, phiếu đánh giá với các nhóm tiêu chí và điểm.
- Trang 6–10: **Phụ lục 2**, hướng dẫn chấm và điều kiện ngoại lệ.
- **Tổng điểm tối đa 100**; các nhóm chính theo biểu mẫu: 20 + 25 + 20 + 25 + 10.
- Không được loại Phụ lục 2 vì chứa quy tắc lựa chọn tiêu chí, trường hợp không được điểm và giải thích cách chấm.
- Điểm cần HITL đối chiếu: **mục 3.2** giữa Phụ lục 1 (trang PDF 4, trông như 10 điểm) và Phụ lục 2 (trang PDF 8, trông như 5 điểm). **Không tự giải quyết mâu thuẫn bằng suy đoán; đánh dấu REVIEW.**

**Luồng mẫu:** PDF scan → render từng trang → Gemini VLM → `extracted.md` → cán bộ soát bảng và những điểm mơ hồ → `reviewed.md` → sections/phụ lục → KEEP/REVIEW → chunking chỉ với phần đã duyệt.

### 7.2. Infographic học bổng EPU

- Ảnh ngang với hai cột nội dung và nhiều hình minh họa.
- Trái: bốn loại học bổng (khuyến khích học tập, du học, tuyển sinh chính quy, tài trợ).
- Phải: điều kiện/mức học bổng du học, các trường hợp hủy/bồi hoàn và xử lý kỷ luật.
- VLM cần giữ các **điều kiện độc lập**, không gom hoặc đảo quan hệ nhóm.
- Cần ghi xuất xứ: infographic có thể là **bản hướng dẫn/tóm lược**, khi có quy chế/quyết định gốc cần ưu tiên nguồn gốc cho các câu hỏi về quyền lợi và quy định chính thức.

**Luồng mẫu:** ảnh → Gemini layout blocks → JSON blocks/provenance → Markdown theo nhóm chủ đề → HITL → sections/chunks theo học bổng và điều kiện → embedding text.

---

## 8. Đề xuất mô hình dữ liệu

Đây là **logical schema**, phải audit schema PostgreSQL hiện có trước khi tạo migration; không tạo bảng trùng. Tên trường minh họa:

| Entity | Trường chính | Ý nghĩa |
|---|---|---|
| `documents` | `id`, `title`, `category_id`, `uploaded_by`, `file_type`, `storage_key` | Metadata và file nguồn |
| `document_versions` | `id`, `document_id`, `version_no`, `extracted_md_key`, `reviewed_md_key`, `curated_md_key` | Bảo toàn các phiên bản |
| `document_sections` | `id`, `version_id`, `parent_id`, `heading`, `content`, `page_start`, `page_end`, `source_regions_jsonb` | Cấu trúc/trang nguồn |
| `extraction_reviews` | `id`, `version_id`, `reviewer_id`, `status`, `notes`, `reviewed_at` | HITL 1 |
| `curation_decisions` | `section_id`, `ai_suggestion`, `decision`, `reason`, `reviewer_id`, `reviewed_at` | HITL 2 |
| `document_tables` *(nếu cần)* | `section_id`, `table_structure_jsonb`, `source_region` | Bảng gộp ô |
| `document_chunks` | `id`, `version_id`, `section_id`, `content`, `embedding VECTOR`, `metadata JSONB` | RAG search |
| `ingestion_jobs` | `id`, `version_id`, `stage`, `status`, `error`, `started_at`, `finished_at` | Theo dõi tiến trình, retry |
| `audit_logs` | `actor_id`, `action`, `resource_id`, `timestamp`, `details` | Truy vết thao tác |

### 8.1. Nguyên tắc versioning

- Không ghi đè file gốc.
- Sửa Markdown sau duyệt phải tạo **phiên bản mới**, không âm thầm sửa nội dung đã index.
- Chỉ index nội dung của phiên bản đã phê duyệt; khi phát hành phiên bản mới, cập nhật/đổi chỉ mục có kiểm soát và ngăn truy xuất phiên bản cũ nếu hết hiệu lực.
- Nếu tài liệu bị xóa/thu hồi, phải gỡ nó khỏi retrieval; không chỉ xóa record metadata.
- Metadata nguồn phải giữ liên hệ đến bản PDF/trang hoặc vùng ảnh mà cán bộ có thể đối chiếu.

### 8.2. Trạng thái: không đánh đồng các khái niệm

Nên tách tối thiểu ba nhóm trạng thái:

- **Extraction:** `UPLOADED`, `EXTRACTING`, `EXTRACTED`, `EXTRACTION_FAILED`.
- **Review:** `NEEDS_EXTRACTION_REVIEW`, `EXTRACTION_APPROVED`, `NEEDS_CURATION_REVIEW`, `CURATION_APPROVED`, `REJECTED`.
- **Index:** `NOT_INDEXED`, `INDEXING`, `INDEXED`, `INDEX_FAILED`.

`PUBLISHED`/`ACCESSIBLE` là trạng thái/điều kiện quyền truy cập riêng, **không tự đồng nghĩa `INDEXED`**. Tên enum thực tế tùy codebase; tránh tạo state machine song song.

---

## 9. API và giao diện cần xây dựng

Các route dưới đây là **hợp đồng đề xuất**, không phải API được xác nhận đang tồn tại. Audit và reuse router/permission có sẵn.

### 9.1. API Documents/Extraction/Review

| Method | Endpoint gợi ý | Chức năng |
|---|---|---|
| `POST` | `/api/v1/admin/documents/upload` | Upload file gốc + metadata; **chưa coi đã index** |
| `GET` | `/api/v1/admin/documents/{id}` | Thông tin file và versions |
| `POST` | `/api/v1/admin/documents/{id}/extract` | Yêu cầu trích xuất theo router, khởi tạo job |
| `GET` | `/api/v1/admin/documents/{id}/extraction` | Markdown nháp + cảnh báo + source mapping |
| `PATCH` | `/api/v1/admin/documents/{id}/extraction-draft` | Lưu bản nháp chỉnh sửa Markdown |
| `POST` | `/api/v1/admin/documents/{id}/extraction-approve` | HITL 1 phê duyệt |
| `GET` | `/api/v1/admin/documents/{id}/sections` | Danh sách section + nguồn |
| `POST` | `/api/v1/admin/documents/{id}/curation-suggestions` | AI đề xuất KEEP/EXCLUDE/REVIEW |
| `PATCH` | `/api/v1/admin/documents/{id}/sections/{section_id}/decision` | Cán bộ lưu quyết định |
| `POST` | `/api/v1/admin/documents/{id}/curation-approve` | HITL 2 phê duyệt |
| `POST` | `/api/v1/admin/documents/{id}/index` | Chỉ mục phiên bản đã được duyệt |
| `GET` | `/api/v1/admin/documents/{id}/jobs` | Theo dõi xử lý thực tế |

**Authorization:** Backend xác minh role/permission + phạm vi tài liệu ở mọi endpoint. `ACADEMIC_STAFF` chỉ duyệt trong phạm vi được giao; `ADMIN` quản lý theo quyền hiện có. Student không được truy cập draft hoặc nội dung chưa công bố.

### 9.2. UI workflow

1. **Nguồn tri thức:** danh sách tài liệu, upload, danh mục, metadata, trạng thái thật.
2. **Chi tiết tài liệu:** tab *File gốc* / *Markdown nháp* / *Phiên bản* / *Tiến trình*.
3. **Kiểm tra trích xuất (HITL 1):** viewer trái, Markdown editor phải, đánh dấu trang/vùng lỗi, lưu và phê duyệt.
4. **Sàng lọc tri thức (HITL 2):** danh sách section, AI đề xuất, cán bộ chọn KEEP/EXCLUDE/REVIEW, xem preview `curated.md`.
5. **Indexing:** trạng thái index theo phiên bản và kết quả thật; chỉ cho phép sau phê duyệt.
6. **Chatbot sinh viên:** chỉ dùng tài liệu công bố và được phân quyền; câu trả lời có citation quay lại bản gốc/section.

---

## 10. Framework và công nghệ

| Lớp | Lựa chọn | Vai trò / ghi chú |
|---|---|---|
| Frontend | **Next.js + React + TypeScript** | Các UI Admin/Staff/Student |
| UI | **Tailwind CSS + thư viện component sẵn có** | Giữ design system của dự án |
| Markdown Editor | **CodeMirror 6** *(đề xuất)* | HITL chỉnh sửa text, diff/version; không bắt buộc nếu repo đã có editor |
| Backend | **FastAPI + Pydantic** | API, validation, RBAC |
| DB Access | **SQLAlchemy + Alembic** *(nếu repo đang dùng)* | ORM/migration |
| Auth | **JWT + RBAC hiện tại** | Bảo vệ upload/review/index/chat |
| PDF inspection/render | **PyMuPDF** | Phân loại trang, crop, render |
| PDF/DOCX → MD | **MarkItDown** | Extractor mặc định cho text thông thường |
| DOCX structure | **python-docx** | Đoạn, bảng, ô gộp, heading |
| JPG/PNG manipulation | **Pillow** | Kích thước, crop, định dạng |
| VLM | **Gemini API qua `google-genai`** | Image understanding và scan/tables fallback |
| Markdown parsing | **markdown-it-py / parser tương đương** *(tùy chọn)* | Chia block/heading; có thể tự triển khai tối giản |
| Chunking | **LangChain text splitters + logic theo cấu trúc** | Chunk theo heading/Điều/Khoản/bảng |
| Embedding | **Một embedding model được benchmark** | Cần đánh giá tiếng Việt, không chốt model trước |
| DB/vector | **PostgreSQL + pgvector** | Metadata, HITL, chunks, vector |
| File storage | **Storage hiện có; local/S3-compatible/Supabase Storage** | File gốc, Markdown, previews; chọn theo repo |
| RAG orchestration | **LangChain** *(có thể dùng khi tích hợp)* | Retriever/LLM/formatting |
| Agentic RAG | **LangGraph** *(không bắt buộc MVP)* | Query routing, evidence check, bounded retry, handoff |
| Cache/Queue | **Không yêu cầu Redis** | MVP có thể dùng DB jobs/worker phù hợp nếu cần |

**Lưu ý về xử lý nền:** VLM nhiều trang và embedding không nên xử lý đồng bộ nếu vượt thời gian chờ API. Có thể bắt đầu với background worker nội bộ/DB-backed jobs nhỏ; nếu cần độ bền, retry và khôi phục sau restart, phải thiết kế cơ chế job bền vững, không dựa vào `FastAPI BackgroundTasks` cho khối lượng lớn. Không bắt buộc Redis.

---

## 11. Yêu cầu chất lượng, lỗi và an toàn dữ liệu

### 11.1. Extraction & VLM

- Không tự động coi JSON đúng schema là **nội dung đúng**.
- Soát những trường nhạy với sai số: mức điểm, số tiền, ngày tháng, số văn bản, phủ định, điều kiện, trường hợp ngoại lệ, hàng/cột bảng.
- Bảng mất cột/ô gộp không được tự đánh dấu verified.
- Nếu VLM không chắc hoặc các trang/phụ lục bất nhất: `REVIEW`, chặn index phần chưa được duyệt.
- Lưu `extraction_method`, `model_version`, provenance và lỗi có thể kiểm tra; không báo “confidence” giả từ cảm tính.
- Đảm bảo không tự dựng nội dung thiếu từ bối cảnh khác.

### 11.2. HITL và RAG

- Mọi quyết định KEEP/EXCLUDE/REVIEW phải gắn `section_id` ổn định và phiên bản.
- Không dùng section chưa được duyệt làm căn cứ trả lời.
- Chỉ số chất lượng cần có: tỷ lệ text đúng, bảng đúng, câu hỏi có trích dẫn đúng, tỷ lệ từ chối khi thiếu căn cứ.
- Kiểm thử với câu hỏi về điều kiện ngoại lệ, bảng điểm, học phí, hiệu lực và văn bản thay thế.
- Không đưa summary vào làm căn cứ duy nhất cho câu trả lời chi tiết.
- Lọc quyền và tình trạng công bố **trước khi đưa context vào LLM**.

### 11.3. Quyền riêng tư, chi phí

- Trước khi gửi ảnh/tài liệu cho Gemini, kiểm tra quy định sử dụng và khả năng chứa dữ liệu cá nhân/nội bộ.
- Chỉ gửi vùng/trang thực sự cần VLM để giảm chi phí và dữ liệu lộ ra ngoài.
- Ghi nhận thời gian/chi phí/lỗi theo job nhưng không log nội dung nhạy cảm hoặc secrets.
- Chọn model Gemini/embedding dựa trên benchmark với tập tài liệu thực (PDF scan, DOCX bảng gộp, infographic có chữ nhỏ).

---

## 12. Kế hoạch triển khai nhỏ theo task

| Task | Nội dung | Điều kiện nghiệm thu |
|---|---|---|
| **1. Audit** | Kiểm tra upload/storage, MarkItDown hiện có, auth/RBAC, danh mục, ingestion cũ, file formats | Có sơ đồ AS-IS, không giả định module tồn tại |
| **2. Extraction router** | PDF per-page + DOCX/ảnh routing, chọn parser/VLM, tạo Markdown nháp và provenance | Test đủ 3 dạng file, trạng thái đúng |
| **3. Gemini image/PDF fallback** | Schema output block/table, crop, retry từng vùng, lỗi | Tách đúng khối infographic, PDF scan; không giả lập OCR |
| **4. HITL 1** | Viewer gốc + editor Markdown + lưu phiên bản + duyệt | Có đối chiếu và log sửa |
| **5. Sectioning + AI suggestions** | Tách điều/khoản/bảng, AI đề xuất KEEP/EXCLUDE/REVIEW | Section và source mapping đúng |
| **6. HITL 2** | Duyệt đề xuất, tạo curated Markdown | Không index nội dung thiếu duyệt |
| **7. Chunking/Embedding/pgvector** | Structure-aware split, bảng, vector, metadata và versioning | Retrieval trả đúng đoạn nguồn |
| **8. Chat integration & evaluation** | Dùng content đã duyệt, citation, quyền truy cập, fallback | Trả lời đúng nguồn; không dùng tài liệu chưa công bố |

**Thứ tự thực hiện:** chỉ làm task sau khi task trước nghiệm thu; không gom toàn bộ thành một prompt Claude Code. Có thể dùng một nhánh feature xuyên suốt module ingestion tùy quy ước Git của dự án.

---

## 13. Câu hỏi kiểm thử nghiệm thu gợi ý

**Từ Quyết định 543/QĐ-ĐHĐL:**

1. Quyết định áp dụng việc đánh giá rèn luyện từ học kỳ nào? *(phải dẫn trang 1/Điều 2)*
2. Tổng điểm đánh giá rèn luyện tối đa là bao nhiêu? *(bảng/phụ lục)*
3. Nhóm ý thức học tập tối đa bao nhiêu điểm? *(phụ lục)*
4. Không đăng ký môn học có được tính điểm ý thức học tập không? *(cần liên kết hướng dẫn chấm)*
5. Mục 3.2 tối đa bao nhiêu điểm? *(nếu nguồn chưa được giải quyết, phải báo mâu thuẫn/chưa xác minh)*

**Từ infographic học bổng:**

1. Ảnh liệt kê những loại học bổng nào?
2. Những trường hợp nào có thể dẫn đến hủy bỏ/bồi hoàn học bổng du học?
3. Quy định xử lý kỷ luật trong infographic nói gì?
4. Văn bản nguồn nào được infographic dẫn chiếu? *(phân biệt bản tóm lược với quyết định/quy chế gốc)*

**Benchmark bắt buộc trước sản xuất:**

- So sánh kết quả parser và Gemini trên tập tài liệu đại diện.
- Kiểm tra không mất chữ/điều kiện/ngoại lệ/bảng.
- Soát liên kết `chunk → section → page/region → file gốc`.
- Kiểm tra mọi đường từ `upload` đến `index` phải qua phê duyệt có hiệu lực.
- Test tài liệu bị thu hồi/đổi phiên bản không còn bị chatbot truy xuất nhầm.

---

## 14. Kết luận thiết kế

```text
PDF native text ──> MarkItDown ───────────────┐
PDF scan ──> render page ──> Gemini VLM ──────┤
PDF bảng phức tạp ──> crop ──> Gemini VLM ────┤
DOCX ──> Docling + python-docx ───────────────┤──> Markdown đầy đủ
DOCX bảng/layout khó ──> render ──> Gemini ──┤
JPG/PNG ──> Gemini (layout + blocks) ─────────┘
                                  │
                                  ▼
                      HITL 1: SỬA MARKDOWN
                                  │
                                  ▼
                   TÁCH SECTIONS + SOURCE JSON
                                  │
                                  ▼
                     AI ĐỀ XUẤT KEEP/EXCLUDE
                                  │
                                  ▼
                      HITL 2: DUYỆT CHỌN LỌC
                                  │
                                  ▼
                      CURATED MARKDOWN (TEXT)
                                  │
                                  ▼
                  STRUCTURE-AWARE CHUNKING
                                  │
                                  ▼
                         EMBEDDING TEXT
                                  │
                                  ▼
                      PostgreSQL + pgvector
                                  │
                                  ▼
                 RAG CHATBOT + TRÍCH DẪN NGUỒN
```

**Phân biệt cuối cùng:**

- **Markdown:** nội dung người đọc/chỉnh sửa; nguồn text cho chunking.
- **JSON/JSONB:** dữ liệu có cấu trúc để quản lý vùng, section, bảng, phiên bản, HITL và provenance.
- **Curated Markdown:** nội dung được duyệt cho RAG; vẫn cần giữ điều kiện/ngoại lệ/số liệu và liên kết nguồn.
- **Chunk:** text có ngữ cảnh + metadata nguồn.
- **Embedding:** vector được sinh **từ text của chunk**, không phải từ toàn bộ JSON quản trị.

> **Nguyên tắc cốt lõi:** “Trích xuất đúng trước, kiểm duyệt trước, index sau; khi trả lời phải có bằng chứng truy ngược được về tài liệu gốc.”
