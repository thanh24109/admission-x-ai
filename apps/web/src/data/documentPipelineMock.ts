/**
 * SAMPLE DATA (dữ liệu minh họa) for the pipeline tabs of /admin/documents/[id].
 * Mirrors the "Kho tri thức RAG" design artboards; replace with the pipeline API when it exists.
 */
import {
  DocumentPipelineDetails,
  ExtractedPage,
  PageSource,
  PipelineRun,
} from "@/types/documentPipeline";

const PAGE_11_CLEAN = `Chương II
CHẾ ĐỘ MIỄN, GIẢM HỌC PHÍ VÀ HỖ TRỢ CHI PHÍ HỌC TẬP

Điều 7. Nguyên tắc thực hiện chính sách miễn, giảm học phí

1. Nhà nước thực hiện chế độ miễn, giảm học phí theo quy định của pháp luật để tạo điều kiện cho các đối tượng chính sách, sinh viên có hoàn cảnh khó khăn được học tập nâng cao trình độ.

2. Việc miễn, giảm học phí được thực hiện theo từng học kỳ và chỉ trả theo số tháng thực học nhưng không quá 10 tháng/năm học đối với sinh viên đại học chính quy.

3. Không áp dụng chế độ miễn, giảm học phí đối với sinh viên đang hưởng lương hoặc sinh hoạt phí khi đi học; sinh viên học văn bằng thứ hai.

4. Trường hợp sinh viên thuộc đối tượng được hưởng nhiều chính sách cùng một lúc thì chỉ được hưởng mức hỗ trợ cao nhất hoặc theo văn bản hướng dẫn chuyên ngành của Bộ Lao động – Thương binh và Xã hội.`;

const PAGE_11_RAW = `TRƯỜNG ĐẠI HỌC ĐIỆN LỰC          Quy định miễn giảm học phí

Chương II
CHẾ ĐỘ MIỄN, GIẢM HỌC PHÍ VÀ HỖ TRỢ CHI PHÍ HỌC TẬP
Điều 7. Nguyên tắc thực hiện chính sách miễn, giảm học
phí
1. Nhà nước thực hiện chế độ miễn, giảm học phí theo quy định
của pháp luật để tạo điều kiện cho các đối tượng chính sách, sinh
viên có hoàn cảnh khó khăn được học tập nâng cao trình độ.
2. Việc miễn, giảm học phí được thực hiện theo từng học kỳ và chỉ
trả theo số tháng thực học nhưng không quá 10 tháng/năm học đối
với sinh viên đại học chính quy.
3. Không áp dụng chế độ miễn, giảm học phí đối với sinh viên đang
hưởng lương hoặc sinh hoạt phí khi đi học; sinh viên học văn bằng
thứ hai.
4. Trường hợp sinh viên thuộc đối tượng được hưởng nhiều chính
sách cùng một lúc thì chỉ được hưởng mức hỗ trợ cao nhất hoặc theo
văn bản hướng dẫn chuyên ngành của Bộ Lao động - Thương binh và
Xã hội.

                                                          11`;

const PAGE_CHUNKS: Record<number, string[]> = { 11: ["12", "13"], 12: ["14", "15", "16"], 27: ["63"] };

function samplePages(total: number): ExtractedPage[] {
  return Array.from({ length: total }, (_, index) => {
    const page = index + 1;
    const source: PageSource = page >= 27 ? "ocr" : page === 19 ? "table" : "text";
    const note =
      source === "ocr"
        ? "Nguồn: OCR (Tesseract, vie) · độ tin cậy 91%"
        : source === "table"
        ? "Nguồn: text layer · 1 bảng chuyển sang Markdown"
        : "Nguồn: text layer";
    return {
      page,
      source,
      note: page === 11 ? "Nguồn: text layer · 1.482 ký tự sau làm sạch" : note,
      cleanText: page === 11 ? PAGE_11_CLEAN : undefined,
      rawText: page === 11 ? PAGE_11_RAW : undefined,
      chunkIds: PAGE_CHUNKS[page] ?? [],
    };
  });
}

const RUN_3: PipelineRun = {
  number: 3,
  status: "completed_with_warnings",
  startedAt: "25/10/2026 23:12:10",
  finishedAt: "25/10/2026 23:14:57",
  duration: "2 phút 47 giây",
  triggeredBy: "Quản trị viên (dev)",
  configVersion: "v2",
  jobId: "ing_7f3a2c",
  summary: "25/10/2026 23:12 · cấu hình v2 · 64 chunk",
  stages: [
    {
      id: "intake",
      name: "Tiếp nhận & kiểm tra",
      description: "Kiểm tra định dạng, dung lượng, mã hoá; tính SHA-256 để phát hiện trùng.",
      status: "done",
      startedAt: "23:12:10",
      duration: "2s",
      durationSeconds: 2,
      result: "PDF 1.7 hợp lệ · không trùng với 44 tài liệu hiện có.",
    },
    {
      id: "extract",
      name: "Trích xuất nội dung",
      description: "Đọc text layer bằng PyMuPDF; OCR (Tesseract, vie) cho trang có text layer < 50%.",
      status: "warning",
      startedAt: "23:12:12",
      duration: "41s",
      durationSeconds: 41,
      result: "28/28 trang · 26 text layer · 2 OCR · 1 bảng.",
      warning: "Trang 27–28 không có text layer → đã OCR, độ tin cậy 91%.",
    },
    {
      id: "clean",
      name: "Làm sạch & chuẩn hoá",
      description: "Bỏ header/footer lặp, số trang; chuẩn hoá Unicode NFC; ghép dòng bị ngắt.",
      status: "done",
      startedAt: "23:12:53",
      duration: "3s",
      durationSeconds: 3,
      result: "Loại 56 dòng header/footer · 41.320 ký tự sau làm sạch.",
    },
    {
      id: "chunk",
      name: "Phân đoạn (chunking)",
      description: "Tách theo Chương → Điều → Khoản, tối đa 512 token, gắn tiêu đề ngữ cảnh.",
      status: "done",
      startedAt: "23:12:56",
      duration: "1s",
      durationSeconds: 1,
      result: "64 chunk · 4 Chương · 31 Điều · trung bình 286 token.",
    },
    {
      id: "embed",
      name: "Embedding",
      description: "text-embedding-3-small (1536 chiều), batch 16, tự thử lại khi gặp giới hạn tốc độ.",
      status: "done",
      startedAt: "23:12:57",
      duration: "1m 52s",
      durationSeconds: 112,
      result: "64/64 vector · 2 lần thử lại tự động.",
    },
    {
      id: "index",
      name: "Lập chỉ mục & kích hoạt",
      description: "Upsert vào pgvector (HNSW, cosine); vô hiệu vector của phiên bản v1.",
      status: "done",
      startedAt: "23:14:49",
      duration: "8s",
      durationSeconds: 8,
      result: "64 vector upsert · gỡ 386 vector v1 · truy vấn thử 18 ms.",
    },
  ],
  logs: [
    { time: "23:14:57", stage: "Kích hoạt", level: "SUCCESS", message: "Tài liệu đang phục vụ chatbot · phiên bản v2." },
    { time: "23:14:56", stage: "Lập chỉ mục", level: "SUCCESS", message: "Upsert 64 vector vào epu_academic_knowledge_v1; truy vấn thử 18 ms." },
    { time: "23:14:50", stage: "Lập chỉ mục", level: "INFO", message: "Gỡ 386 vector của phiên bản v1." },
    { time: "23:14:49", stage: "Embedding", level: "SUCCESS", message: "Hoàn tất 64/64 vector (1536 chiều)." },
    { time: "23:13:31", stage: "Embedding", level: "INFO", message: "Batch 3/4 gặp HTTP 429 — tự thử lại sau 4s (lần 2/3)." },
    { time: "23:12:57", stage: "Embedding", level: "INFO", message: "Bắt đầu: 4 batch × 16 chunk, text-embedding-3-small." },
    { time: "23:12:57", stage: "Phân đoạn", level: "SUCCESS", message: "64 chunk theo Chương/Điều/Khoản; dài nhất 498 token." },
    { time: "23:12:56", stage: "Làm sạch", level: "SUCCESS", message: "Loại 56 dòng header/footer; chuẩn hoá NFC." },
    { time: "23:12:53", stage: "Trích xuất", level: "SUCCESS", message: "Trích xuất 28/28 trang; 1 bảng chuyển sang Markdown (trang 19)." },
    { time: "23:12:48", stage: "Trích xuất", level: "WARNING", message: "Trang 27–28 không có text layer → OCR, độ tin cậy 91%." },
    { time: "23:12:12", stage: "Tiếp nhận", level: "SUCCESS", message: "PDF hợp lệ; sha256 9c1e…a04f không trùng." },
    { time: "23:12:10", stage: "Hệ thống", level: "INFO", message: "Khởi tạo lần chạy #3 (cấu hình v2) bởi Quản trị viên (dev)." },
  ],
};

const OLDER_RUNS: PipelineRun[] = [
  {
    number: 2,
    status: "failed",
    startedAt: "25/10/2026 23:02:04",
    triggeredBy: "Quản trị viên (dev)",
    configVersion: "v2",
    jobId: "ing_51b0d9",
    summary: "25/10/2026 23:02 · HTTP 429 rate limit sau 3 lần thử",
    stages: [
      ...RUN_3.stages.slice(0, 4),
      {
        ...RUN_3.stages[4],
        status: "failed",
        startedAt: "23:02:51",
        duration: "3m 05s",
        durationSeconds: 185,
        result: "41/64 vector trước khi dừng.",
        error: {
          code: "EMBED_RATE_LIMIT",
          message: "HTTP 429 từ dịch vụ embedding sau 3 lần thử.",
          hint: "Giảm batch size hoặc chờ hạn mức được làm mới rồi chạy lại từ bước Embedding.",
        },
      },
      { ...RUN_3.stages[5], status: "pending", startedAt: undefined, duration: undefined, durationSeconds: 0, result: undefined },
    ],
    logs: [
      { time: "23:05:56", stage: "Embedding", level: "ERROR", message: "Dừng sau 3 lần thử: EMBED_RATE_LIMIT (HTTP 429)." },
      { time: "23:02:51", stage: "Embedding", level: "INFO", message: "Bắt đầu: 4 batch × 16 chunk, text-embedding-3-small." },
      { time: "23:02:04", stage: "Hệ thống", level: "INFO", message: "Khởi tạo lần chạy #2 (cấu hình v2) bởi Quản trị viên (dev)." },
    ],
  },
  {
    number: 1,
    status: "superseded",
    startedAt: "12/03/2024 09:40:00",
    triggeredBy: "Phòng Đào tạo",
    configVersion: "v1",
    jobId: "ing_0a17e3",
    summary: "12/03/2024 · cấu hình v1 · 386 chunk",
    // Older runs only keep their summary.
    stages: [],
    logs: [],
  },
];

/** The fee exemption regulation of the design: indexed, one OCR warning. */
export const SAMPLE_INDEXED_PIPELINE: DocumentPipelineDetails = {
  isSample: true,
  facts: {
    docNumber: "284/QĐ-ĐHĐL",
    docType: "Quy định",
    issuer: "Phòng Đào tạo",
    issuedAt: "10/03/2024",
    validity: "Từ 10/03/2024 · không thời hạn",
    audience: "Sinh viên đại học chính quy",
    visibility: "Công khai cho chatbot",
    language: "Tiếng Việt (vi-VN)",
    pageCount: 28,
  },
  lifecycle: [
    { label: "Đã tải lên", detail: "25/10 23:01", state: "done" },
    { label: "Đã duyệt", detail: "Phòng Đào tạo · 25/10 23:02", state: "done" },
    { label: "Đã xử lý", detail: "lần chạy #3 · 2 phút 47 giây", state: "done" },
    { label: "Đã index", state: "current" },
    { label: "Ngừng sử dụng", state: "upcoming" },
  ],
  insights: {
    pages: { extracted: 28, total: 28, ocr: 2 },
    chunks: { count: 64, averageTokens: 286, strategy: "theo Điều/Khoản" },
    vectors: { indexed: 64, total: 64, collection: "epu_academic_knowledge_v1" },
    citations30d: { count: 87, topChunk: "Điều 8" },
  },
  summary:
    "Quy định chế độ miễn, giảm học phí và hỗ trợ chi phí học tập cho sinh viên chính quy. Chương II nêu nguyên tắc thực hiện (Điều 7: miễn giảm theo học kỳ, không quá 10 tháng/năm; không áp dụng với sinh viên đang hưởng lương hoặc học văn bằng hai) và các đối tượng được miễn 100% học phí (Điều 8: người có công, sinh viên khuyết tật, sinh viên hệ cử tuyển, sinh viên mồ côi, sinh viên thuộc hộ nghèo/cận nghèo…). Hồ sơ minh chứng nộp tại Phòng Công tác Sinh viên.",
  warnings: [
    {
      title: "Trang 27–28 là bản scan, đã dùng OCR",
      detail: "Độ tin cậy OCR trung bình 91%. Nên đối chiếu 4 chunk từ hai trang này trước khi dùng.",
      action: { label: "Đối chiếu", tab: "extracted" },
    },
    {
      title: "Phát hiện 1 bảng ở trang 19",
      detail: "Đã chuyển sang Markdown và giữ trọn trong 1 chunk (chunk #41).",
      action: { label: "Xem chunk", tab: "chunks" },
    },
  ],
  related: [
    {
      relation: "replaces",
      title: "Quy định miễn giảm học phí (bản 2021)",
      note: "Ngừng sử dụng · đã gỡ vector",
    },
    {
      relation: "attachment",
      title: "Đơn đề nghị miễn, giảm học phí.docx",
      note: "Chatbot gửi link tải khi được hỏi về hồ sơ",
    },
  ],
  versions: [
    { label: "v2", date: "25/10/2026", note: "Đổi chunk sang theo Điều/Khoản · 386 → 64 chunk", isCurrent: true },
    { label: "v1", date: "12/03/2024", note: "Tải lên lần đầu · Recursive 512 token", isCurrent: false },
  ],
  runs: [RUN_3, ...OLDER_RUNS],
  outline: [
    { label: "Chương I", pages: "tr. 1–10", level: 0 },
    { label: "Chương II · Chế độ miễn, giảm học phí…", pages: "tr. 11–18", level: 0 },
    { label: "Điều 7 · Nguyên tắc thực hiện", level: 1 },
    { label: "Điều 8 · Đối tượng được miễn 100% học phí", level: 1 },
    { label: "Điều 9 – Điều 14", level: 1 },
    { label: "Chương III", pages: "tr. 19–25", level: 0 },
    { label: "Chương IV", pages: "tr. 26–28", level: 0 },
  ],
  pages: samplePages(28),
  chunks: [
    {
      id: "12",
      page: 11,
      tokens: 168,
      path: "Chương II › Điều 7 › Khoản 1–2",
      status: "indexed",
      citations30d: 21,
      text: "1. Nhà nước thực hiện chế độ miễn, giảm học phí theo quy định của pháp luật để tạo điều kiện cho các đối tượng chính sách, sinh viên có hoàn cảnh khó khăn được học tập nâng cao trình độ.\n2. Việc miễn, giảm học phí được thực hiện theo từng học kỳ và chỉ trả theo số tháng thực học nhưng không quá 10 tháng/năm học đối với sinh viên đại học chính quy.",
    },
    {
      id: "13",
      page: 11,
      tokens: 154,
      path: "Chương II › Điều 7 › Khoản 3–4",
      status: "indexed",
      citations30d: 9,
      text: "3. Không áp dụng chế độ miễn, giảm học phí đối với sinh viên đang hưởng lương hoặc sinh hoạt phí khi đi học; sinh viên học văn bằng thứ hai.\n4. Trường hợp sinh viên thuộc đối tượng được hưởng nhiều chính sách cùng một lúc thì chỉ được hưởng mức hỗ trợ cao nhất hoặc theo văn bản hướng dẫn chuyên ngành của Bộ Lao động – Thương binh và Xã hội.",
    },
    {
      id: "14",
      page: 12,
      tokens: 162,
      path: "Chương II › Điều 8 › Khoản 1–3",
      status: "indexed",
      citations30d: 34,
      text: "1. Người có công với cách mạng và thân nhân của người có công với cách mạng theo quy định của Pháp lệnh Ưu đãi người có công với cách mạng.\n2. Sinh viên khuyết tật theo quy định tại Luật Người khuyết tật và các văn bản hướng dẫn thi hành.\n3. Sinh viên hệ cử tuyển (kể cả học sinh cử tuyển học nghề nội trú với thời gian đào tạo từ 3 tháng trở lên).",
    },
    {
      id: "15",
      page: 12,
      tokens: 197,
      path: "Chương II › Điều 8 › Khoản 4–6",
      status: "indexed",
      citations30d: 18,
      text: "4. Sinh viên mồ côi cả cha lẫn mẹ không nơi nương tựa hoặc mồ côi cha hoặc mẹ nhưng người còn lại bị khuyết tật đặc biệt nặng, không có khả năng lao động tạo thu nhập.\n5. Sinh viên bị mất nguồn nuôi dưỡng thuộc diện được hưởng trợ cấp xã hội hằng tháng theo quy định tại Nghị định số 20/2021/NĐ-CP ngày 15/3/2021 của Chính phủ.\n6. Sinh viên thuộc hộ nghèo, cận nghèo theo chuẩn nghèo đa chiều quốc gia có xác nhận của Ủy ban nhân dân cấp xã nơi thường trú.",
    },
    {
      id: "16",
      page: 12,
      tokens: 41,
      path: "Chương II › Điều 8 › Ghi chú hồ sơ",
      status: "merge_suggested",
      citations30d: 0,
      text: "Sinh viên nộp Giấy chứng nhận hộ nghèo/cận nghèo hoặc bản sao công chứng sổ hộ nghèo định kỳ vào đầu mỗi học kỳ tại Phòng Công tác Sinh viên (Phòng 102 – Tòa nhà A1, Trường Đại học Điện lực).",
    },
    {
      id: "63",
      page: 27,
      tokens: 211,
      path: "Chương IV › Điều 30 (OCR)",
      status: "needs_review",
      citations30d: 2,
      text: "[Nội dung trang 27 được nhận dạng bằng OCR — độ tin cậy 89%. Cần đối chiếu với bản PDF trước khi dùng.]",
    },
  ],
  retrievalSample: {
    question: "Sinh viên khuyết tật có được miễn học phí không?",
    results: [
      {
        rank: 1,
        chunkId: "14",
        page: 12,
        score: 0.87,
        path: "Điều 8 · Khoản 1–3",
        excerpt: "…2. Sinh viên khuyết tật theo quy định tại Luật Người khuyết tật và các văn bản hướng dẫn thi hành…",
      },
      {
        rank: 2,
        chunkId: "15",
        page: 12,
        score: 0.81,
        path: "Điều 8 · Khoản 4–6",
        excerpt: "…sinh viên mồ côi cả cha lẫn mẹ … người còn lại bị khuyết tật đặc biệt nặng…",
      },
      {
        rank: 3,
        chunkId: "13",
        page: 11,
        score: 0.64,
        path: "Điều 7 · Khoản 3–4",
        excerpt: "…không áp dụng chế độ miễn, giảm học phí đối với sinh viên đang hưởng lương…",
      },
    ],
  },
  config: {
    version: "v2",
    inheritedFrom: "Học phí",
    chunking: {
      strategy: "structure",
      maxTokens: 512,
      overlap: 32,
      minMergeTokens: 80,
      tokenizer: "tiktoken · cl100k_base",
      contextHeader: true,
    },
    extraction: {
      parser: "PyMuPDF",
      ocrThreshold: 50,
      ocrLanguage: "Tiếng Việt (vie)",
      ocrFallback: true,
      markdownTables: true,
      stripHeaders: true,
      unicodeNfc: true,
    },
    embedding: {
      model: "text-embedding-3-small",
      dimensions: 1536,
      collection: "epu_academic_knowledge_v1",
      index: "pgvector HNSW · cosine",
    },
    overrides: { overlap: 64 },
  },
};

/** Sample pipeline of a mock document (ids that are not API uuids). */
export function getSamplePipeline(): DocumentPipelineDetails {
  return SAMPLE_INDEXED_PIPELINE;
}
