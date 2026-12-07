# Thiết kế: luồng nhận diện ý định cho chatbot học vụ

> Bản thiết kế 2026-12-04, chưa triển khai. Cơ sở là các pain point trong
> [../ideas/STUDENT_PAIN_POINTS.md](../ideas/STUDENT_PAIN_POINTS.md).
> Thay thế dần bước router 4 nhãn của [../agentic-rag/PLAN.md](../agentic-rag/PLAN.md); không phá vỡ API hiện tại.

## 1. Vấn đề của luồng hiện tại

Luồng hiện tại (`services/rag/pipeline.answer_turn`):

```
guardrail → FAQ khớp chính xác → chào hỏi → viết lại câu hỏi → router 4 nhãn
          → (agent | FAQ ngữ nghĩa → RAG)
```

Router chỉ trả lời câu hỏi **"khó hay dễ"** (simple / multi_step / out_of_scope / uncertain). Nó không trả lời câu hỏi
**"sinh viên muốn gì"**. Vì vậy:

- Mọi câu hỏi đều đi chung một đường tìm kiếm, không giới hạn được nhóm tài liệu cần tìm.
- Không biết cần hỏi lại thông tin gì (khóa, GPA, số môn nợ…), chỉ có câu hỏi lại chung "câu chưa rõ".
- Không phân biệt câu hỏi quy định, thủ tục, thời hạn, trường hợp cá nhân hay ngoại lệ cần cán bộ.
- Từ ngữ của sinh viên ("rớt môn", "bị đuổi học") lệch với văn bản ("không đạt", "buộc thôi học").
- Không thống kê được sinh viên hỏi chủ đề gì nhiều, chủ đề nào chatbot hay trả lời hỏng.

## 2. Ý tưởng chính

Thay bước "viết lại câu hỏi + router" bằng một bước **Hiểu câu hỏi (NLU)**. Bước này trả về một **khung ý định** có cấu
trúc. Từ khung đó, **bộ điều phối (policy)** chọn cách xử lý theo cấu hình của từng ý định.

```mermaid
flowchart TD
    Q[Tin nhắn] --> G[Guardrail: injection, che PII]
    G --> F1{FAQ khớp chính xác?}
    F1 -- có --> A1[Trả FAQ]
    F1 -- không --> H{Chào hỏi?}
    H -- có --> A2[Giới thiệu Ebot]
    H -- không --> NLU[Hiểu câu hỏi<br/>câu độc lập · ý định · dạng · slot · truy vấn mở rộng]
    NLU --> P{Bộ điều phối}
    P -- ngoài phạm vi --> R1[Từ chối lịch sự]
    P -- nhạy cảm --> R2[Trả lời đồng cảm + chuyển cán bộ ngay]
    P -- thiếu slot bắt buộc --> R3[Hỏi lại đúng thông tin còn thiếu]
    P -- chưa rõ ý định --> R4[Gợi ý 2-3 ý định gần nhất để chọn]
    P -- tra quy định --> L[FAQ ngữ nghĩa → RAG lọc theo nhóm tài liệu]
    P -- thủ tục --> PR[RAG + khung trả lời thủ tục]
    P -- thời hạn --> D[RAG ưu tiên Thông báo mới nhất]
    P -- trường hợp cá nhân --> AG[Agent + công cụ tính + slot]
    P -- ngoại lệ --> E[RAG hướng dẫn + đề nghị tạo ticket]
    P -- trạng thái hồ sơ --> T[Tra ticket / chuyển cán bộ]
    L & PR & D & AG & E --> V[Kiểm tra căn cứ → trả lời kèm trích dẫn hoặc chuyển cán bộ]
```

## 3. Khung ý định (đầu ra của bước NLU)

Bước NLU chỉ gọi **một lần LLM** với JSON schema strict. Lần gọi này thay luôn bước viết lại câu hỏi đang có.

```json
{
  "standalone_question": "Sinh viên khóa K17 có GPA 2.4 và nợ 2 học phần thì có bị cảnh báo học vụ không?",
  "intent": "diem.canh_bao_thoi_hoc",
  "secondary_intents": [],
  "kind": "personal_case",
  "slots": { "khoa": "K17", "gpa": 2.4, "so_hoc_phan_no": 2 },
  "search_queries": [
    "điều kiện cảnh báo kết quả học tập điểm trung bình tích lũy",
    "số tín chỉ không đạt bị cảnh báo học vụ"
  ],
  "confidence": "high",
  "sensitive": false
}
```

| Trường | Ý nghĩa |
|---|---|
| `standalone_question` | Câu hỏi độc lập, đã gộp ngữ cảnh hội thoại (việc của bước viết lại cũ) |
| `intent` | Một mã trong danh mục ý định (§4), hoặc `he_thong.ngoai_pham_vi` / `he_thong.chua_ro` |
| `secondary_intents` | Tối đa 2 ý định phụ khi câu hỏi gộp nhiều chủ đề; có ý định phụ thì đi agent |
| `kind` | Dạng câu hỏi: `lookup` · `procedure` · `deadline` · `personal_case` · `exception` · `status` |
| `slots` | Thông tin đã trích từ câu hỏi và lịch sử hội thoại |
| `search_queries` | 1–3 truy vấn viết lại bằng **thuật ngữ văn bản**, dựa trên từ điển (§5) |
| `confidence` | `high` / `medium` / `low`; `low` thì xử lý như ý định chưa rõ |
| `sensitive` | Hoàn cảnh khó khăn, sức khỏe, tâm lý |

Danh sách ý định đưa vào prompt được sinh từ registry. LLM chỉ được chọn mã có trong danh sách (`enum` trong schema),
nên không tự bịa ý định mới.

## 4. Danh mục ý định (bản đầu, khoảng 40 ý định)

Hai trục độc lập: **ý định** = chủ đề nghiệp vụ, **dạng** = sinh viên cần loại câu trả lời nào. Cùng ý định
`thi.hoan_thi`, câu "Quy định hoãn thi thế nào?" là `lookup`, còn "Em ốm hôm thi thì làm sao?" là `exception`.

| Nhóm | Ý định |
|---|---|
| **dkhp** – Đăng ký học phần | `han_muc_tin_chi`, `thoi_gian_dang_ky`, `loi_dang_ky` (tiên quyết, trùng lịch, lớp đầy), `rut_hoc_phan`, `hoc_lai_cai_thien`, `hoc_vuot_hoc_he` |
| **hoc_phi** – Học phí | `muc_thu`, `han_nop`, `mien_giam`, `hoan_phi` |
| **thi** – Thi cử | `lich_thi`, `dieu_kien_du_thi`, `hoan_thi`, `phuc_khao` |
| **diem** – Điểm, xếp loại | `thang_diem_quy_doi`, `gpa_xep_loai`, `canh_bao_thoi_hoc` |
| **hoc_bong** – Học bổng | `dieu_kien`, `muc_hoc_bong`, `lich_xet` |
| **ren_luyen** – Rèn luyện, khen thưởng | `cach_tinh`, `khen_thuong_ky_luat` |
| **bien_dong** – Thay đổi việc học | `bao_luu_tam_dung`, `chuyen_nganh_chuyen_truong`, `thoi_hoc_quay_lai`, `song_nganh_van_bang_2` |
| **tot_nghiep** – Đồ án, tốt nghiệp | `dieu_kien`, `chuan_dau_ra`, `dot_xet`, `do_an_thuc_tap`, `van_bang_bang_diem` |
| **giay_to** – Giấy tờ | `xac_nhan_sinh_vien`, `the_thong_tin_ca_nhan` |
| **tan_sv** – Tân sinh viên | `tai_khoan_he_thong`, `chuong_trinh_dao_tao`, `co_van_hoc_tap` |
| **ho_tro** – Hỗ trợ đặc biệt | `hoan_canh_kho_khan` (`sensitive` khi LLM thấy sinh viên đang khủng hoảng), `suc_khoe_tam_ly` (luôn `sensitive`) |
| **he_thong** | `ngoai_pham_vi`, `chua_ro` |

Mã đầy đủ có dạng `<nhóm>.<ý định>`, ví dụ `thi.phuc_khao`. Danh mục sẽ chỉnh dần theo log thực tế (§9).

## 5. Registry ý định và từ điển thuật ngữ (cấu hình, không phải code)

Cùng cách làm với `docs/ai/phase-1/rulebase-v1.yaml`: nghiệp vụ nằm trong file YAML, được kiểm tra khi nạp. Cán bộ đọc
và sửa được, không cần đụng vào pipeline.

`apps/api/app/ai/intents/registry.yaml` (mỗi ý định một mục):

```yaml
- id: diem.canh_bao_thoi_hoc
  name: Cảnh báo học vụ, buộc thôi học
  description: Điều kiện bị cảnh báo kết quả học tập hoặc buộc thôi học, cách thoát cảnh báo.
  examples:
    - "GPA bao nhiêu thì bị cảnh báo học vụ?"
    - "Em nợ 3 môn có bị đuổi học không?"
  categories: [quy-dinh-quy-che]          # slug danh mục tài liệu ưu tiên khi tìm
  slots:
    khoa: { from_profile: academic_year }
    gpa: { type: number }
    so_tin_chi_no: { type: integer }
  required_slots:                          # theo dạng câu hỏi
    personal_case: [gpa]
  clarify: "Để xét trường hợp của bạn, mình cần biết điểm trung bình tích lũy (GPA) hiện tại{and_more}."
  handover: on_no_evidence                 # never | on_no_evidence | always
```

`apps/api/app/ai/intents/glossary.yaml` (cách nói của sinh viên → thuật ngữ văn bản):

```yaml
"rớt môn, trượt môn, tạch môn": "học phần không đạt"
"nợ môn": "học phần chưa đạt, tín chỉ không đạt"
"bị đuổi học": "buộc thôi học"
"học trả nợ": "học lại"
"nghỉ một thời gian": "tạm dừng học tập, bảo lưu kết quả"
```

Từ điển được dùng ở hai chỗ: đưa vào prompt NLU để LLM sinh `search_queries` bằng thuật ngữ văn bản, và bộ quy tắc dự
phòng dùng nó để mở rộng truy vấn khi không có LLM.

## 6. Bộ điều phối: chọn cách xử lý

Thứ tự kiểm tra, dừng ở luật đầu tiên khớp:

1. `intent = he_thong.ngoai_pham_vi` (và không có từ khóa học vụ, giữ nguyên lưới an toàn hiện tại) → từ chối lịch sự.
2. `sensitive` → câu trả lời đồng cảm kèm đầu mối liên hệ, `handover = true`, không chạy RAG.
3. `intent = he_thong.chua_ro` hoặc `confidence = low` → đưa 2–3 ý định gần nhất làm chip để sinh viên chọn
   (thay câu "câu chưa rõ" chung chung).
4. Thiếu slot bắt buộc của (ý định, dạng) → hỏi lại đúng slot còn thiếu.
   - Slot được điền theo thứ tự: câu hỏi → lịch sử hội thoại → hồ sơ người dùng
     (`users.academic_year` → khóa, `department` → ngành, `class_name` → lớp).
   - **Mỗi ý định chỉ hỏi lại tối đa một lần.** Nếu sinh viên vẫn không cung cấp, trả lời theo quy định chung và nói rõ
     là chưa xét trường hợp riêng.
   - Không cần lưu trạng thái hội thoại: lượt sau, bước NLU đọc lại lịch sử (có câu hỏi lại của bot) và tự gộp slot.
5. Định tuyến theo `kind`:

| Dạng | Cách xử lý | Khác với hiện tại |
|---|---|---|
| `lookup` | FAQ ngữ nghĩa → RAG | Tìm bằng `search_queries` (gộp kết quả nhiều truy vấn), ưu tiên `categories` của ý định |
| `procedure` | RAG + khung trả lời thủ tục | Prompt buộc trả lời theo mục *Hồ sơ · Nơi nộp · Thời hạn · Lưu ý*; mục nào văn bản không có thì ghi "chưa có trong văn bản" |
| `deadline` | RAG ưu tiên danh mục Thông báo, văn bản mới nhất | Câu trả lời phải nêu ngày tháng và văn bản nguồn; không có thông báo đợt hiện tại thì nói rõ |
| `personal_case` | Agent, kèm slot trong ngữ cảnh | Giai đoạn I3 thêm công cụ tính (GPA, cảnh báo, học bổng, tốt nghiệp); khách vẫn dùng RAG |
| `exception` | RAG hướng dẫn bước đầu + đề nghị chuyển cán bộ | Giai đoạn I4: tạo ticket thật (vòng ticket khép kín) |
| `status` | Tra ticket của sinh viên | Trước I4: báo chưa hỗ trợ tra cứu, chuyển cán bộ |

Có `secondary_intents` thì đi agent, như nhãn `multi_step_retrieval` hiện nay.

**Tương thích ngược:** vẫn điền `route_decision` theo nhãn cũ (`personal_case` hoặc có ý định phụ →
`multi_step_retrieval`; ngoài phạm vi → `out_of_scope`; chưa rõ → `uncertain`; còn lại → `simple_retrieval`). Giao diện
và test cũ không bị ảnh hưởng.

## 7. Dự phòng và chế độ chạy

`INTENT_MODE` trong cấu hình:

| Giá trị | Hành vi |
|---|---|
| `off` | Luồng hiện tại, không gọi NLU |
| `shadow` | Chạy NLU, ghi kết quả vào trace và đồ thị luồng, nhưng **vẫn xử lý theo luồng cũ**. Dùng để đo trước khi bật |
| `on` | Bộ điều phối theo ý định (§6) |

- **Khi NLU lỗi hoặc không có LLM:** bộ quy tắc dự phòng (`ai/intents/rules.py`) đoán ý định bằng từ khóa trong
  registry và từ điển, dạng câu hỏi bằng mẫu câu ("thủ tục", "nộp ở đâu" → `procedure`; "bao giờ", "hạn" → `deadline`;
  "em", "của em" kèm số liệu → `personal_case`). Router PhoBERT và quy tắc hiện tại vẫn giữ để điền `route_decision`.
- **PhoBERT về sau:** log NLU tích lũy đủ câu hỏi có nhãn ý định thì huấn luyện lại PhoBERT phân loại ý định (LLM làm
  "thầy", PhoBERT làm "trò"). Khi đó câu chắc chắn đi đường nhanh không tốn lời gọi LLM, chỉ câu khó mới gọi LLM. Đây là
  điểm đáng trình bày trong đồ án.

## 8. Ghi vết và giao diện

- `TurnAnswer` và `ChatResponse` thêm `intent`, `intent_kind`, `slots`, `missing_slots`.
- `chat_turn_traces` thêm các cột `intent`, `intent_kind`, `slots jsonb` (migration mới; chú ý số revision vì
  `docs/tickets/PLAN.md` đã dự định dùng 0012).
- `Flow` thêm bước `understand` (thay cho `condense` + `router` khi `INTENT_MODE=on`), detail kiểu
  `diem.canh_bao_thoi_hoc · personal_case · gpa=2.4`.
- Đồ thị luồng của admin: gộp node *Viết lại* và *Router* thành node **Hiểu ý định**; node agent và RAG giữ nguyên;
  thêm node kết thúc *Hỏi lại slot*.
- Trang thống kê (sau này): số câu hỏi theo ý định, tỉ lệ trả lời được theo ý định, tức là **ma trận phủ chủ đề sống**.

## 9. Đánh giá

- Gắn thêm `intent` và `kind` cho `evals/datasets/academic_rag_v1.jsonl`.
- Bộ kiểm thử ý định riêng, khoảng 150 câu, nhiều cách nói đời thường và tiếng lóng, có câu thiếu slot và câu ghép.
- Chỉ số:
  - độ chính xác ý định, độ chính xác dạng câu hỏi;
  - F1 của slot;
  - tỉ lệ hỏi lại (không nên quá 15%);
  - tỉ lệ trả lời được theo từng ý định;
  - độ trễ tăng thêm.
- So sánh `INTENT_MODE=off` với `on` trên cùng bộ câu: số liệu cho chương thực nghiệm của đồ án.

## 10. Giai đoạn triển khai

| Giai đoạn | Nội dung | Kết quả kiểm chứng |
|---|---|---|
| **I1. Nền** | Registry + từ điển + kiểm tra khi nạp; bước NLU (LLM, schema strict) thay bước viết lại; quy tắc dự phòng; `INTENT_MODE` (mặc định `shadow`); ghi trace, flow; test | Chạy `shadow`, đồ thị hiện ý định, hành vi trả lời không đổi |
| **I2. Điều phối** | Bộ điều phối §6: ngoài phạm vi, nhạy cảm, chip ý định, hỏi lại slot, `lookup`/`procedure`/`deadline` với truy vấn mở rộng và ưu tiên danh mục; cập nhật đồ thị | Bật `on`; bộ kiểm thử ý định đạt ngưỡng; câu tiếng lóng tìm đúng đoạn |
| **I3. Trường hợp cá nhân** | Công cụ tính cho agent: GPA và xếp loại, cảnh báo học vụ, điều kiện học bổng, điều kiện tốt nghiệp; slot vào agent | Câu dạng B trả lời có phép tính và trích dẫn điều khoản |
| **I4. Ngoại lệ và trạng thái** | Nối với vòng ticket khép kín ([../tickets/PLAN.md](../tickets/PLAN.md)) | `exception` tạo ticket, `status` tra ticket |
| **I5. Đo và học** | Bộ đánh giá §9, thống kê theo ý định, huấn luyện PhoBERT phân loại ý định từ log | Báo cáo so sánh off/on, PhoBERT đường nhanh |

## 11. Rủi ro và câu hỏi còn mở

- **Độ trễ, chi phí:** câu đầu tiên của hội thoại sẽ thêm một lời gọi LLM (trước đây chỉ viết lại khi có lịch sử).
  Dùng model nhỏ, prompt gọn. Về lâu dài, PhoBERT đường nhanh ở I5 giảm phần này.
- **Danh mục ý định sai hoặc thiếu:** bắt đầu khoảng 40 ý định, chỉnh theo log `shadow`. Không chia quá nhỏ: hai ý định
  dùng chung tài liệu và cách xử lý thì nên gộp.
- **Hồ sơ người dùng thiếu hoặc sai** (`academic_year`, `department` nhiều tài khoản để trống): slot hồ sơ chỉ là gợi
  ý, câu trả lời phải nói rõ đang áp dụng cho khóa nào.
- **FAQ chưa có ý định:** có thể thêm cột `intent` cho `faqs` để lọc FAQ ngữ nghĩa theo ý định; để sau I2.
- **Dữ liệu thật:** NLU giúp hiểu đúng câu hỏi nhưng không thay được tài liệu. Chủ đề chưa có văn bản vẫn phải chuyển
  cán bộ; thống kê theo ý định sẽ chỉ ra cần bổ sung văn bản nào trước.

## 12. Trạng thái triển khai

### I1. Nền (xong 2026-12-05, chế độ `shadow`)

| Thành phần | Vị trí |
|---|---|
| Danh mục 40 ý định, 13 slot | `apps/api/app/ai/intents/registry.yaml` |
| Từ điển thuật ngữ | `apps/api/app/ai/intents/glossary.yaml` |
| Nạp và kiểm tra cấu hình | `app/ai/intents/registry.py` (`load_registry`, `get_registry`) |
| Khung ý định, hồ sơ, hậu kiểm | `app/ai/intents/frame.py` (`IntentFrame`, `UserProfile`, `build_frame`) |
| Bước Hiểu câu hỏi (1 lời gọi LLM, schema strict) | `app/ai/intents/nlu.py` (`understand`) |
| Phân loại dự phòng bằng từ khóa | `app/ai/intents/rules.py` (`classify_by_rules`) |
| Bộ điều phối (hàm thuần) | `app/ai/intents/policy.py` (`decide`, `slot_question`, `asked_for_slots`) |
| Nối vào pipeline | `services/rag/pipeline.py`: bước `understand` sau chào hỏi; câu viết lại của NLU thay bước condense cho câu tiếp nối; câu trả lời vẫn đi luồng cũ |
| Cấu hình | `INTENT_MODE=off\|shadow` (`core/config.py`, mặc định `off`) |
| Ghi vết | `ChatResponse.intent_frame`; cột `intent`, `intent_kind`, `slots` của `chat_turn_traces` (Alembic `0012_intent_trace`) |
| Đồ thị admin | node "Viết lại" thành **Ý định** khi có bước `understand` (`lib/chatFlowGraph.ts`) |
| Test | `test_intent_registry.py`, `test_intent_nlu.py`, `test_intent_policy.py`, `test_pipeline_agent_routing.py` (off và shadow cho cùng câu trả lời), `apps/web/tests/chatFlowGraph.test.ts` |

Kết quả chạy thật với `gpt-4o-mini` trên 11 câu mẫu: cả 11 câu nhận đúng ý định và dạng câu hỏi. Câu tiếp nối "2.1 ạ"
gộp được slot từ lượt trước. Câu ghép nhận ra ý định phụ. Câu mơ hồ có 3 gợi ý.

Mỗi lời gọi tốn khoảng 3 giây và 5.500 token, phần lớn là prompt danh mục; phần prompt tĩnh được OpenAI cache tự động.
Với câu đầu tiên của hội thoại, đây là độ trễ cộng thêm. Với câu tiếp nối, lời gọi này thay cho lời gọi viết lại cũ.

Bài học khi chạy thật: LLM hay chép khóa và ngành từ hồ sơ vào slot và vào câu hỏi, và nhầm "nợ 3 môn" thành "3 tín
chỉ". Đã khắc phục bằng hai cách:
- Prompt nói rõ hai điểm này.
- `build_frame` chỉ giữ slot thuộc ý định chính và ý định phụ.

### Tiếp theo

- **I2:**
  - Handler cho từng `Action`.
  - Tìm kiếm nhiều truy vấn, ưu tiên danh mục của ý định.
  - Prompt riêng cho thủ tục và thời hạn.
  - Chip chọn ý định.
  - Bật `INTENT_MODE=on`.
- **Giảm độ trễ:**
  - Rút gọn danh mục trong prompt (bỏ ví dụ thứ hai, mô tả ngắn hơn).
  - Về lâu dài, PhoBERT đường nhanh (I5).
