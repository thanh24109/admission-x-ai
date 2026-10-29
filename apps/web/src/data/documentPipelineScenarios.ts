/**
 * SAMPLE DATA (dữ liệu minh họa): the scanned scholarship regulation 1018/QĐ-ĐHĐL of the design
 * at three moments of its first run — running (kdoc-15), paused for OCR review (kdoc-16) and
 * failed at embedding (kdoc-17). Replace with the pipeline API when it exists.
 */
import { DocumentPipelineDetails, FailureState, LifecycleStep } from "@/types/documentPipeline";
import { SAMPLE_INDEXED_PIPELINE } from "./documentPipelineMock";

const UPLOADED_AND_APPROVED: LifecycleStep[] = [
  { label: "Đã tải lên", detail: "27/10 11:40", state: "done" },
  { label: "Đã duyệt", detail: "Phòng CTSV · 11:41", state: "done" },
  { label: "Hàng đợi", detail: "chờ 6 giây", state: "done" },
];

/** What the three moments share: the document facts, an empty history and the category config. */
const SCAN_BASE: Omit<DocumentPipelineDetails, "lifecycle"> = {
  isSample: true,
  facts: {
    docNumber: "1018/QĐ-ĐHĐL",
    docType: "Quy chế",
    issuer: "Phòng Công tác sinh viên",
    issuedAt: "24/04/2026",
    validity: "Áp dụng từ HK2 2025–2026",
    audience: "Sinh viên đại học chính quy",
    visibility: "Công khai cho chatbot",
    language: "Tiếng Việt (vi-VN)",
    pageCount: 20,
  },
  summary: "",
  warnings: [],
  related: [],
  versions: [],
  runs: [],
  outline: [],
  pages: [],
  chunks: [],
  retrievalSample: { question: "", results: [] },
  config: {
    ...SAMPLE_INDEXED_PIPELINE.config,
    version: "v1",
    inheritedFrom: "Học bổng",
    extraction: { ...SAMPLE_INDEXED_PIPELINE.config.extraction, parser: "VietOCR + layout" },
    overrides: {},
  },
};

const SCAN_STEPS = [
  { name: "Tiếp nhận & phân loại", description: "Bản scan (HP Scan, 0 font) · tách 3 phần: Quyết định tr.1–2, Quy chế tr.3–15, Phụ lục tr.16–20." },
  { name: "Tiền xử lý ảnh", description: "Xoay 1 trang ngang (tr.18) · chỉnh nghiêng trung bình 0,6° · lọc dấu đỏ và chữ ký ở 4 trang." },
  { name: "OCR", description: "Nhận dạng chữ tiếng Việt từng dòng, giữ toạ độ để đối chiếu với ảnh." },
  { name: "Nhận dạng bố cục & bảng", description: "Dựng lại bảng có ô gộp, công thức, tiêu đề Chương/Điều." },
  { name: "Hậu kiểm & độ tin cậy", description: "Sửa dấu, ký tự giống nhau (Ð→Đ). Tạm dừng nếu có trang dưới 85%." },
  { name: "Tách văn bản con & phân đoạn", description: "Phụ lục biểu mẫu → tệp đính kèm; Quy chế → chunk theo Chương/Điều/Khoản." },
  { name: "Embedding", description: "text-embedding-3-small · batch 16." },
  { name: "Lập chỉ mục & kích hoạt", description: "Upsert pgvector, truy vấn thử trước khi bật cho chatbot." },
];

/** Artboard 10: OCR of page 12/20 in progress. */
export const SAMPLE_RUNNING_PIPELINE: DocumentPipelineDetails = {
  ...SCAN_BASE,
  lifecycle: [...UPLOADED_AND_APPROVED, { label: "Đang xử lý · bước 3/8", state: "current", tone: "info" }, { label: "Đã index", state: "upcoming" }],
  banner: {
    title: "Đang OCR trang 12/20 · còn khoảng 2 phút",
    text: "Bạn có thể rời trang — sẽ có thông báo khi xong hoặc khi cần đối chiếu. Tài liệu chưa được chatbot sử dụng.",
  },
  active: {
    kind: "running",
    progressPercent: 41,
    stepLabel: "Bước 3/8",
    startedAt: "11:41:08",
    elapsed: "1 phút 28 giây",
    worker: "worker-2",
    branch: "nhánh xử lý bản scan",
    eta: "còn ~2 phút",
    steps: SCAN_STEPS.map((step, index) => ({
      ...step,
      status: index < 2 ? "done" : index === 2 ? "running" : "pending",
      duration: ["2s", "14s", "1m 06s"][index],
    })),
    pages: {
      current: 12,
      total: 20,
      confidences: [71, 94, 95, 93, 64, 96, 97, 95, 94, 96, 93],
      speed: "~6 giây/trang",
      average: "92%",
      threshold: 85,
    },
    liveLog: [
      "11:41:08  INFO  Khởi tạo lần chạy #1 · worker-2",
      "11:41:10  OK    Phân loại: bản scan, 20 trang",
      "11:41:24  OK    Tiền xử lý: 1 trang xoay, 4 trang lọc dấu đỏ",
      "11:41:31  WARN  Trang 1: vùng viết tay, tin cậy 71%",
      "11:41:55  WARN  Trang 5: bảng 7 cột, tin cậy 64%",
      "11:42:24  INFO  OCR trang 12/20…",
    ],
    info: [
      ["Job", "ing_9b41e7"],
      ["Kích hoạt bởi", "Duyệt tự động chuyển hàng đợi"],
      ["Cấu hình", "Mặc định danh mục Học bổng · v1"],
      ["Engine OCR", "VietOCR + layout"],
      ["Ngưỡng đối chiếu", "85%"],
    ],
  },
};

/** Artboard 11: paused after the post-check, three pages under the confidence threshold. */
export const SAMPLE_REVIEW_PIPELINE: DocumentPipelineDetails = {
  ...SCAN_BASE,
  lifecycle: [
    ...UPLOADED_AND_APPROVED,
    { label: "Tạm dừng · cần đối chiếu", state: "current", tone: "warning" },
    { label: "Đã index", state: "upcoming" },
  ],
  banner: {
    title: "Pipeline tạm dừng sau bước Hậu kiểm: 3 trang dưới ngưỡng tin cậy 85%",
    text: "Trang 1 (số hiệu viết tay), trang 5 (bảng Điều 6 và công thức), trang 18 (trang ngang có bảng). Xác nhận hoặc sửa từng trang để tiếp tục.",
  },
  active: {
    kind: "needs_review",
    threshold: 85,
    autoAcceptedCount: 17,
    resumeFrom: "6 · Tách văn bản con & phân đoạn",
    flaggedPages: [
      { page: 1, confidence: 71, reason: "Số hiệu, ngày viết tay → lấy từ tên tệp: 1018, 24/04/2026", kind: "content", confirmed: true },
      { page: 5, confidence: 64, reason: "Bảng Điều 6 có ô gộp, công thức học phí", kind: "content", confirmed: false },
      { page: 18, confidence: 78, reason: "Trang ngang thuộc Phụ lục 2 (biểu mẫu) — không embedding", kind: "form", confirmed: false },
    ],
    focus: {
      page: 5,
      paragraphs: [
        {
          text: "2. Nhiệm vụ của Hội đồng: a) Tư vấn cho Hiệu trưởng xét, cấp học bổng theo quy định. b) Thống nhất phương án giải quyết các vấn đề phát sinh (nếu có) để tư vấn cho Hiệu trưởng xem xét, quyết định.",
          corrections: [
            { word: "bổng", original: "bồng" },
            { word: "để", original: "đề" },
          ],
        },
        {
          text: "Chương II · HỌC BỔNG KHUYẾN KHÍCH HỌC TẬP",
          corrections: [
            { word: "II", original: "JI" },
            { word: "BỔNG", original: "BÓNG" },
          ],
        },
        {
          text: "Điều 6. Phân loại học bổng và mức học bổng khuyến khích học tập",
          corrections: [{ word: "bổng", original: "bồng" }],
        },
      ],
      table: {
        caption: "Bảng dựng lại · Điều 6",
        size: "4 hàng · 7 cột · có ô gộp",
        header: ["STT", "Xếp loại HB", "TBC (thang 4)", "Xếp loại HT", "Điểm RL", "Xếp loại RL", "Mức học bổng"],
        rows: [
          ["1", "Xuất sắc", "3,60–4,00", "Xuất sắc", "90–100", "Xuất sắc", "Học phí học kỳ × 120%"],
          ["2", "Giỏi", "3,60–4,00", "Xuất sắc", "80–89", "Tốt", "Học phí học kỳ × 110%"],
          ["2", "Giỏi", "3,20–3,59", "Giỏi", "80–100", "Tốt trở lên", "Học phí học kỳ × 110%"],
          ["3", "Khá", "2,50–3,19", "Khá", "65–100", "Khá trở lên", "Học phí học kỳ"],
        ],
        lowConfidence: [[1, 5]],
      },
      formula: {
        original: "Học phí học kỳ = 2/ï=. TCHP; x MHP;",
        suggestion: "Học phí học kỳ = Σ (i = 1…n) TCHPᵢ × MHPᵢ",
      },
      tableDescription:
        "Học bổng KKHT loại Xuất sắc: TBC 3,60–4,00 và điểm rèn luyện 90–100, nhận 120% học phí học kỳ. Loại Giỏi: TBC 3,60–4,00 với rèn luyện 80–89, hoặc TBC 3,20–3,59 với rèn luyện từ 80 trở lên, nhận 110%. Loại Khá: các trường hợp còn lại có TBC từ 2,50 và rèn luyện từ 65, nhận 100% học phí học kỳ.",
    },
  },
};

/** Artboard 12: the same run after the review, stopped by the embedding rate limit. */
export const SAMPLE_FAILED_PIPELINE: DocumentPipelineDetails = {
  ...SCAN_BASE,
  lifecycle: [...UPLOADED_AND_APPROVED, { label: "Lỗi ở bước 7/8", state: "failed" }, { label: "Đã index", state: "upcoming" }],
  banner: {
    title: "Embedding thất bại sau 3 lần thử: EMBED_RATE_LIMIT (HTTP 429)",
    text: "Bước 1–6 đã xong và được giữ lại (gồm kết quả OCR đã đối chiếu). Chạy lại từ bước lỗi sẽ không OCR lại.",
  },
  active: {
    kind: "failed",
    stepNumber: 7,
    stepName: "Embedding",
    failedAt: "11:53:40",
    attempts: "sau 3 lần tự thử lại (chờ 4 giây, 8 giây, 16 giây)",
    code: "EMBED_RATE_LIMIT",
    httpStatus: "HTTP 429",
    facts: [
      ["Đã embedding", "16 / 38 chunk"],
      ["Kết quả được giữ", "Bước 1–6"],
      ["Chatbot", "Chưa sử dụng"],
    ],
    cause:
      "Nhà cung cấp embedding từ chối yêu cầu vì vượt hạn mức tốc độ của API key. Có 3 job đang embedding cùng lúc, mỗi job gửi batch 16 chunk.",
    hints: [
      "Chạy lại từ bước lỗi sau khoảng 1 phút — thường đủ để hạn mức hồi lại.",
      "Giảm batch size từ 16 xuống 8 cho lần chạy này.",
      "Lỗi lặp lại thường xuyên: tăng hạn mức hoặc giảm worker ở Hàng đợi xử lý.",
    ],
    technical:
      "job_id   ing_9b41e7 · worker-2 · batch 2/3\nrequest  POST /v1/embeddings  model=text-embedding-3-small  n=16\nresponse 429 rate_limit_exceeded  retry-after=60\nattempts 11:53:12 · 11:53:22 · 11:53:40",
    retryOptions: [
      {
        id: "resume",
        title: "Tiếp tục từ bước lỗi",
        description: "Embedding 22 chunk còn lại, rồi lập chỉ mục. Ước tính khoảng 1 phút.",
        note: "Giữ nguyên OCR, kết quả đối chiếu thủ công và 16 vector đã tạo.",
        safe: true,
        recommended: true,
        label: "Tiếp tục từ bước 7",
      },
      {
        id: "from-chunking",
        title: "Chạy lại từ bước 6 · Phân đoạn",
        description: "Dùng khi muốn đổi chiến lược chunk. Embedding lại toàn bộ 38 chunk.",
        note: "Giữ OCR và kết quả đối chiếu thủ công.",
        safe: true,
        recommended: false,
        label: "Chạy lại từ bước 6",
      },
      {
        id: "all",
        title: "Chạy lại toàn bộ",
        description: "Tiền xử lý và OCR lại 20 trang. Ước tính khoảng 5 phút.",
        note: "Các trang đã sửa tay sẽ được giữ nếu ảnh trang không đổi; trang khác có thể phải đối chiếu lại.",
        safe: false,
        recommended: false,
        label: "Chạy lại toàn bộ",
      },
    ],
    batchSize: 8,
    steps: [
      { name: "Tiếp nhận & phân loại", description: "", note: "Bản scan · 3 phần", duration: "2s", status: "done" },
      { name: "Tiền xử lý ảnh", description: "", note: "1 trang xoay · 4 trang lọc dấu", duration: "14s", status: "done" },
      { name: "OCR", description: "", note: "20/20 trang · TB 92%", duration: "1m 58s", status: "done" },
      { name: "Nhận dạng bố cục & bảng", description: "", note: "3 bảng · 1 công thức", duration: "21s", status: "done" },
      { name: "Hậu kiểm & độ tin cậy", description: "", note: "3 trang dưới ngưỡng", duration: "6s", status: "done" },
      { name: "Chờ đối chiếu thủ công", description: "", note: "Quản trị viên (dev) xác nhận 11:52", duration: "8m 50s", status: "paused" },
      { name: "Tách văn bản con & phân đoạn", description: "", note: "38 chunk · 3 biểu mẫu đính kèm", duration: "3s", status: "done" },
      { name: "Embedding", description: "", note: "16/38 · HTTP 429", duration: "46s", status: "failed" },
      { name: "Lập chỉ mục & kích hoạt", description: "", note: "Chưa chạy", status: "pending" },
    ],
    autoRetry: "Tự chạy lại từ bước lỗi lúc 11:58 (1 lần) với lỗi thuộc loại tạm thời",
    notified: "Đã gửi thông báo tới Quản trị viên (dev) và kênh #rag-ops.",
    catalog: [
      { code: "EMBED_RATE_LIMIT", stage: "Embedding", handling: "auto", fix: "Chờ theo retry-after, giảm batch hoặc số worker." },
      { code: "EMBED_AUTH", stage: "Embedding", handling: "manual", fix: "API key hết hạn hoặc sai — cập nhật ở Cấu hình AI." },
      { code: "INDEX_UNAVAILABLE", stage: "Lập chỉ mục", handling: "auto", fix: "Vector DB không phản hồi — kiểm tra kết nối rồi chạy lại." },
      { code: "STRUCTURE_NOT_FOUND", stage: "Phân đoạn", handling: "manual", fix: "Không nhận diện được Chương/Điều — đổi sang chiến lược Recursive." },
      { code: "OCR_DISABLED", stage: "OCR", handling: "manual", fix: "Trang không có text layer nhưng OCR tắt — bật OCR trong cấu hình." },
      { code: "OCR_LOW_CONFIDENCE", stage: "Hậu kiểm", handling: "not_error", fix: "Chuyển sang trạng thái Cần đối chiếu thay vì báo lỗi." },
      { code: "FILE_CORRUPT", stage: "Tiếp nhận", handling: "no_retry", fix: "Tệp hỏng hoặc có mật khẩu — tải lên tệp mới." },
    ],
  },
};

/**
 * Regulation 1835/QĐ-ĐHĐL of the list and queue artboards (kdoc-22): text PDF whose pages 14–16
 * are scans, while OCR is off in the category config, so extraction stops with OCR_DISABLED.
 */
export const SAMPLE_OCR_DISABLED_PIPELINE: DocumentPipelineDetails = {
  ...SAMPLE_FAILED_PIPELINE,
  facts: {
    ...SCAN_BASE.facts,
    docNumber: "1835/QĐ-ĐHĐL",
    issuer: "Phòng Đào tạo",
    issuedAt: "[ngày ban hành]",
    validity: "chưa nhập ngày (thiếu metadata)",
    pageCount: 46,
  },
  config: {
    ...SCAN_BASE.config,
    inheritedFrom: "Quy chế đào tạo",
    extraction: { ...SAMPLE_INDEXED_PIPELINE.config.extraction, ocrFallback: false },
  },
  lifecycle: [
    { label: "Đã tải lên", detail: "26/10 10:39", state: "done" },
    { label: "Đã duyệt", detail: "Phòng Đào tạo · 10:40", state: "done" },
    { label: "Lỗi ở bước 2/6", state: "failed" },
    { label: "Đã index", state: "upcoming" },
  ],
  banner: {
    title: "Trích xuất dừng: OCR_DISABLED — trang 14–16 không có text layer",
    text: "OCR đang tắt trong cấu hình danh mục Quy chế đào tạo. Bật OCR rồi chạy lại từ bước lỗi; bước Tiếp nhận được giữ lại.",
  },
  active: {
    ...(SAMPLE_FAILED_PIPELINE.active as FailureState),
    stepNumber: 2,
    stepName: "Trích xuất nội dung",
    failedAt: "10:41:12",
    attempts: "không tự thử lại (lỗi cấu hình)",
    code: "OCR_DISABLED",
    httpStatus: "—",
    facts: [
      ["Đã trích xuất", "43 / 46 trang"],
      ["Trang lỗi", "14, 15, 16 (bản scan)"],
      ["Chatbot", "Chưa sử dụng"],
    ],
    cause:
      "Trang 14–16 là ảnh quét chèn vào bản PDF (không có text layer). Cấu hình danh mục Quy chế đào tạo đang tắt OCR, nên pipeline dừng thay vì bỏ trống 3 trang.",
    hints: [
      "Bật “OCR khi thiếu text layer” ở tab Cấu hình pipeline (chỉ cho tài liệu này hoặc cả danh mục).",
      "Hoặc tải lên bản PDF có text layer đầy đủ của văn bản 1835/QĐ-ĐHĐL.",
      "Bổ sung số hiệu và ngày hiệu lực còn thiếu trước khi chạy lại.",
    ],
    technical:
      "job_id   ing_4c2d90 · worker-1\nstage    extract  parser=PyMuPDF  ocr_fallback=false\npages    14,15,16  text_chars=0  image_only=true\nerror    OCR_DISABLED  (category: quy-che-dao-tao)",
    retryOptions: [
      {
        id: "enable-ocr",
        title: "Bật OCR và chạy lại từ bước lỗi",
        description: "OCR 3 trang thiếu text layer, rồi làm sạch, phân đoạn và embedding. Ước tính khoảng 2 phút.",
        note: "Chỉ đổi cấu hình của tài liệu này; danh mục giữ nguyên.",
        safe: true,
        recommended: true,
        label: "Bật OCR & chạy lại",
      },
      {
        id: "new-file",
        title: "Tải lên bản có text layer",
        description: "Thay tệp, giữ metadata và lịch sử; pipeline chạy lại từ đầu.",
        note: "Dùng khi phòng ban có bản PDF gốc.",
        safe: true,
        recommended: false,
        label: "Tải lên tệp mới",
      },
    ],
    steps: [
      { name: "Tiếp nhận & kiểm tra", description: "", note: "PDF 1.7 · 46 trang", duration: "2s", status: "done" },
      { name: "Trích xuất nội dung", description: "", note: "43/46 trang · 3 trang không có text layer", duration: "38s", status: "failed" },
      { name: "Làm sạch & chuẩn hoá", description: "", note: "Chưa chạy", status: "pending" },
      { name: "Phân đoạn (chunking)", description: "", note: "Chưa chạy", status: "pending" },
      { name: "Embedding", description: "", note: "Chưa chạy", status: "pending" },
      { name: "Lập chỉ mục & kích hoạt", description: "", note: "Chưa chạy", status: "pending" },
    ],
    autoRetry: "Không tự chạy lại: lỗi cấu hình cần người xử lý",
    notified: "Đã gửi thông báo tới Quản trị viên (dev) và Phòng Đào tạo.",
  },
};
