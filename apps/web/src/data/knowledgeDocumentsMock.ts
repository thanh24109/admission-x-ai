import type {
  KnowledgeDocument,
  KnowledgeDocumentFileType,
  KnowledgeDocumentSampleInfo,
} from "../types/knowledgeDocument.ts";

export interface KnowledgeCategoryOption {
  id: string;
  name: string;
}

export const KNOWLEDGE_CATEGORIES: KnowledgeCategoryOption[] = [
  { id: "cat-01", name: "Quy chế đào tạo" },
  { id: "cat-02", name: "Học phí & học bổng" },
  { id: "cat-03", name: "Lịch học & thi" },
  { id: "cat-04", name: "Thủ tục hành chính" },
  { id: "cat-05", name: "Tốt nghiệp" },
  { id: "cat-06", name: "Rèn luyện & khen thưởng" },
  { id: "cat-07", name: "Khác" },
  { id: "cat-08", name: "Thông báo chung" },
];

/**
 * Tài liệu học vụ mẫu minh họa phục vụ giao diện Quản lý Nguồn tri thức RAG EPU
 */
const SAMPLE_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: "kdoc-01",
    filename: "Quy chế đào tạo đại học hệ chính quy năm 2023.pdf",
    description: "Quy định về đào tạo tín chỉ, đăng ký học phần, chuyển ngành và xét tốt nghiệp áp dụng từ năm 2023.",
    categoryId: "cat-01",
    categoryName: "Quy chế đào tạo",
    fileType: "pdf",
    fileSizeBytes: 4404019, // ~4.2 MB
    status: "indexed",
    uploadedAt: "15/09/2023 08:30",
    fileUrl: "/asset/sample-academic-document.pdf",
    keywords: ["quy chế đào tạo", "tín chỉ", "học phần", "tốt nghiệp"],
  },
  {
    id: "kdoc-02",
    filename: "Hướng dẫn đăng ký học phần.docx",
    description: "Cẩm nang hướng dẫn sinh viên thao tác đăng ký môn học và hủy môn trên cổng thông tin sinh viên.",
    categoryId: "cat-01",
    categoryName: "Quy chế đào tạo",
    fileType: "docx",
    fileSizeBytes: 1153433, // ~1.1 MB
    status: "indexed",
    uploadedAt: "18/09/2023 10:15",
    fileUrl: "/asset/sample-academic-document.pdf",
    keywords: ["đăng ký học phần", "hủy môn", "cổng sinh viên"],
  },
  {
    id: "kdoc-03",
    filename: "Thông tin học phí năm 2026.pdf",
    description: "Quyết định ban hành mức thu học phí theo tín chỉ cho các khối ngành kỹ thuật, kinh tế năm 2026.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 2936012, // ~2.8 MB
    status: "indexed",
    uploadedAt: "10/01/2024 14:20",
    fileUrl: "/asset/sample-academic-document.pdf",
    keywords: ["học phí", "tín chỉ", "năm 2026", "mức thu"],
  },
  {
    id: "kdoc-04",
    filename: "Biểu mẫu đăng ký học tập.xlsx",
    description: "Mẫu đơn xin học vượt, học lại, chuyển lớp học phần và đơn xin miễn giảm môn học.",
    categoryId: "cat-04",
    categoryName: "Thủ tục hành chính",
    fileType: "xlsx",
    fileSizeBytes: 552960, // ~540 KB
    status: "indexed",
    uploadedAt: "15/01/2024 09:00",
    keywords: ["biểu mẫu", "đơn xin học vượt", "miễn giảm"],
  },
  {
    id: "kdoc-05",
    filename: "Quy định xét và công nhận tốt nghiệp.pdf",
    description: "Tiêu chuẩn xét tốt nghiệp, chuẩn đầu ra ngoại ngữ, tin học và chứng chỉ kỹ năng mềm bắt buộc.",
    categoryId: "cat-05",
    categoryName: "Tốt nghiệp",
    fileType: "pdf",
    fileSizeBytes: 3670016, // ~3.5 MB
    status: "indexed",
    uploadedAt: "01/02/2024 16:45",
    fileUrl: "/asset/sample-academic-document.pdf",
    keywords: ["xét tốt nghiệp", "chuẩn đầu ra", "ngoại ngữ", "bằng tốt nghiệp"],
  },
  {
    id: "kdoc-06",
    filename: "Lịch học và lịch thi học kỳ 1.pdf",
    description: "Thông báo lịch tổ chức giảng dạy và ca thi kết thúc học phần đợt 1 năm học 2025-2026.",
    categoryId: "cat-03",
    categoryName: "Lịch học & thi",
    fileType: "pdf",
    fileSizeBytes: 1887436, // ~1.8 MB
    status: "indexed",
    uploadedAt: "18/02/2024 11:10",
    keywords: ["lịch học", "lịch thi", "học kỳ 1", "ca thi"],
  },
  {
    id: "kdoc-07",
    filename: "Quy định học bổng khuyến khích học tập.docx",
    description: "Chính sách xét cấp học bổng khuyến khích học tập cho sinh viên có kết quả rèn luyện xuất sắc.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "docx",
    fileSizeBytes: 911360, // ~890 KB
    status: "pending",
    uploadedAt: "20/02/2024 13:30",
    keywords: ["học bổng", "khuyến khích học tập", "điểm rèn luyện"],
  },
  {
    id: "kdoc-08",
    filename: "Hướng dẫn thủ tục hành chính sinh viên.pdf",
    description: "Quy trình xin cấp giấy xác nhận sinh viên, cấp lại thẻ sinh viên, làm thủ tục hoãn nghĩa vụ quân sự.",
    categoryId: "cat-04",
    categoryName: "Thủ tục hành chính",
    fileType: "pdf",
    fileSizeBytes: 2202009, // ~2.1 MB
    status: "indexed",
    uploadedAt: "22/02/2024 09:50",
    keywords: ["thủ tục", "giấy xác nhận", "thẻ sinh viên", "nghĩa vụ quân sự"],
  },
  {
    id: "kdoc-09",
    filename: "Khung chương trình đào tạo ngành Công nghệ thông tin.pdf",
    description: "Danh mục các môn học tiên quyết, môn bắt buộc, môn tự chọn và số tín chỉ ngành CNTT.",
    categoryId: "cat-01",
    categoryName: "Quy chế đào tạo",
    fileType: "pdf",
    fileSizeBytes: 5347737, // ~5.1 MB
    status: "indexed",
    uploadedAt: "25/02/2024 15:00",
    keywords: ["khung chương trình", "CNTT", "số tín chỉ"],
  },
  {
    id: "kdoc-10",
    filename: "Quy chế đánh giá điểm rèn luyện sinh viên.docx",
    description: "Bộ tiêu chí chấm điểm rèn luyện định kỳ 5 tiêu chí theo khung hướng dẫn của Bộ GD&ĐT.",
    categoryId: "cat-06",
    categoryName: "Rèn luyện & khen thưởng",
    fileType: "docx",
    fileSizeBytes: 737280, // ~720 KB
    status: "indexed",
    uploadedAt: "28/02/2024 10:20",
    keywords: ["điểm rèn luyện", "đánh giá", "khen thưởng"],
  },
  {
    id: "kdoc-11",
    filename: "Sổ tay sinh viên EPU năm học 2025-2026.pptx",
    description: "Tài liệu tập huấn tân sinh viên giới thiệu tổng quan trường, các khoa viện và nội quy ký túc xá.",
    categoryId: "cat-07",
    categoryName: "Khác",
    fileType: "pptx",
    fileSizeBytes: 15204352, // ~14.5 MB
    status: "indexed",
    uploadedAt: "01/03/2024 08:45",
    keywords: ["sổ tay sinh viên", "tân sinh viên", "nội quy"],
  },
  {
    id: "kdoc-12",
    filename: "Mẫu đơn xin hoãn thi và phúc khảo điểm.doc",
    description: "Biểu mẫu hành chính dành cho sinh viên cần hoãn kỳ thi vì lý do y tế hoặc đề nghị phúc khảo bài thi.",
    categoryId: "cat-03",
    categoryName: "Lịch học & thi",
    fileType: "doc",
    fileSizeBytes: 327680, // ~320 KB
    status: "indexed",
    uploadedAt: "05/03/2024 14:15",
    keywords: ["hoãn thi", "phúc khảo", "biểu mẫu"],
  },
  {
    id: "kdoc-13",
    filename: "Hướng dẫn xét chuẩn đầu ra ngoại ngữ và tin học.pdf",
    description: "Quy đổi chứng chỉ quốc tế TOEIC, IELTS, TOEFL và chứng chỉ ứng dụng CNTT nâng cao tương đương.",
    categoryId: "cat-05",
    categoryName: "Tốt nghiệp",
    fileType: "pdf",
    fileSizeBytes: 1992294, // ~1.9 MB
    status: "processing",
    uploadedAt: "08/03/2024 16:30",
    keywords: ["chuẩn đầu ra", "ngoại ngữ", "TOEIC", "tin học"],
  },
  {
    id: "kdoc-14",
    filename: "Quy định miễn giảm học phí cho đối tượng chính sách.pdf",
    description: "Hướng dẫn nộp hồ sơ xin miễn giảm 100%, 70%, 50% học phí theo Nghị định của Chính phủ.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 1468006, // ~1.4 MB
    status: "indexed",
    uploadedAt: "10/03/2024 11:00",
    keywords: ["miễn giảm học phí", "chính sách", "hộ nghèo"],
  },
  {
    // Pipeline state sample of the design: run in progress (data/documentPipelineScenarios.ts).
    id: "kdoc-15",
    title: "Quy chế xét, cấp học bổng dành cho sinh viên Trường Đại học Điện lực",
    filename: "1018-qd-dhdl-quy-che-xet-cap-hoc-bong.pdf",
    description: "Quy chế xét, cấp học bổng khuyến khích học tập; bản scan 20 trang.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 4928307, // ~4.7 MB
    status: "processing",
    uploadedAt: "27/10/2026 11:40",
    uploadedBy: "Quản trị viên (dev)",
    keywords: ["học bổng", "khuyến khích học tập", "quy chế"],
  },
  {
    // Pipeline state sample of the design: paused for OCR review (data/documentPipelineScenarios.ts).
    id: "kdoc-16",
    title: "Quy chế xét, cấp học bổng dành cho sinh viên Trường Đại học Điện lực",
    filename: "1018-qd-dhdl-quy-che-xet-cap-hoc-bong.pdf",
    description: "Quy chế xét, cấp học bổng khuyến khích học tập; bản scan 20 trang.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 4928307, // ~4.7 MB
    status: "processing",
    uploadedAt: "27/10/2026 11:40",
    uploadedBy: "Quản trị viên (dev)",
    keywords: ["học bổng", "khuyến khích học tập", "quy chế"],
  },
  {
    // Pipeline state sample of the design: embedding failed (data/documentPipelineScenarios.ts).
    id: "kdoc-17",
    title: "Quy chế xét, cấp học bổng dành cho sinh viên Trường Đại học Điện lực",
    filename: "1018-qd-dhdl-quy-che-xet-cap-hoc-bong.pdf",
    description: "Quy chế xét, cấp học bổng khuyến khích học tập; bản scan 20 trang.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 4928307, // ~4.7 MB
    status: "failed",
    uploadedAt: "27/10/2026 11:40",
    uploadedBy: "Quản trị viên (dev)",
    errorMessage: "Embedding: EMBED_RATE_LIMIT (HTTP 429) sau 3 lần thử; bước 1–6 được giữ lại.",
    keywords: ["học bổng", "khuyến khích học tập", "quy chế"],
  },
  // Rows of the "Nguồn tri thức" artboard (01); their detail reuses the pipeline samples by status.
  {
    id: "kdoc-18",
    title: "Thông báo đăng ký xét cấp học bổng tài trợ của Tập đoàn Điện lực Việt Nam",
    filename: "3863-tb-dhdl-hoc-bong-evn.pdf",
    description: "Thông báo nhận hồ sơ xét cấp học bổng tài trợ EVN năm học 2026–2027, kèm đơn đăng ký.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 1258291, // ~1.2 MB
    status: "processing",
    uploadedAt: "27/10/2026 09:12",
    uploadedBy: "Quản trị viên (dev)",
    keywords: ["học bổng", "EVN", "tài trợ"],
  },
  {
    id: "kdoc-19",
    title: "Đơn xin cấp học bổng EVN",
    filename: "Don_xin_cap_hoc_bong_EVN.docx",
    description: "Biểu mẫu đính kèm thông báo 3863/TB-ĐHĐL; chatbot gửi link tải, không embedding.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "docx",
    fileSizeBytes: 19763, // ~19,3 KB
    status: "indexed",
    uploadedAt: "27/10/2026 09:12",
    uploadedBy: "Quản trị viên (dev)",
    keywords: ["đơn xin học bổng", "EVN", "biểu mẫu"],
  },
  {
    id: "kdoc-20",
    title: "Thông báo đăng ký xét cấp học bổng NITORI năm 2026",
    filename: "3862-tb-dhdl-hoc-bong-nitori-2026.pdf",
    description: "Điều kiện, hồ sơ và thời hạn đăng ký học bổng NITORI dành cho sinh viên năm 2026.",
    categoryId: "cat-02",
    categoryName: "Học phí & học bổng",
    fileType: "pdf",
    fileSizeBytes: 2202009, // ~2,1 MB
    status: "indexed",
    uploadedAt: "22/10/2026 14:30",
    uploadedBy: "Phòng Công tác sinh viên",
    fileUrl: "/asset/sample-academic-document.pdf",
    keywords: ["học bổng", "NITORI", "năm 2026"],
  },
  {
    id: "kdoc-21",
    title: "Thông báo phối hợp làm việc với cơ quan công an về phòng ngừa hành vi vi phạm",
    filename: "3855-tb-dhdl-phoi-hop-co-quan-cong-an.pdf",
    description: "Chờ Phòng Công tác sinh viên duyệt nội dung trước khi đưa vào kho tri thức.",
    categoryId: "cat-08",
    categoryName: "Thông báo chung",
    fileType: "pdf",
    fileSizeBytes: 663552, // ~648 KB
    status: "pending",
    uploadedAt: "26/10/2026 16:05",
    uploadedBy: "Quản trị viên (dev)",
    keywords: ["thông báo", "an ninh trật tự"],
  },
  {
    id: "kdoc-22",
    title: "Quy chế đào tạo trình độ đại học",
    filename: "1835-qd-dhdl-quy-che-dao-tao.pdf",
    description: "Quy chế đào tạo trình độ đại học theo tín chỉ; bản 46 trang, một phần là bản scan.",
    categoryId: "cat-01",
    categoryName: "Quy chế đào tạo",
    fileType: "pdf",
    fileSizeBytes: 5662310, // ~5,4 MB
    status: "failed",
    uploadedAt: "26/10/2026 10:41",
    uploadedBy: "Quản trị viên (dev)",
    errorMessage: "Trích xuất: trang 14–16 không có text layer nhưng OCR đang tắt (OCR_DISABLED).",
    keywords: ["quy chế đào tạo", "tín chỉ", "đại học"],
  },
];

const FOREVER = "Không thời hạn";

/** The scholarship regulation 1018/QĐ-ĐHĐL as one sample: the paused and failed moments are separate screens. */
const SCAN_1018 = {
  docNumber: "1018/QĐ-ĐHĐL",
  docType: "Quy chế",
  pageCount: 20,
  validity: { label: "Từ HK2 2025–2026", note: FOREVER, tone: "ok" as const },
  chunks: null,
};

/**
 * Columns of the list artboard (01) that the API does not have yet: number, type, validity,
 * chunks, progress, stage. Sample values (dữ liệu minh họa), dated around 29/10/2026; together
 * the listed documents give the figures of the artboard (45 documents, 38 indexed, 3 running,
 * 2 waiting for approval, 1 failed, 1 retired, 4 ending within 14 days).
 */
const SAMPLE_INFO: Record<string, KnowledgeDocumentSampleInfo> = {
  "kdoc-01": { docType: "Quy chế", pageCount: 52, validity: { label: "Từ 15/09/2023", note: FOREVER, tone: "ok" }, chunks: 118, statusNote: "52/52 trang · 118 vector" },
  "kdoc-02": { docType: "Hướng dẫn", pageCount: 12, validity: { label: "Từ 18/09/2023", note: FOREVER, tone: "ok" }, chunks: 21, statusNote: "12/12 trang · 21 vector" },
  "kdoc-03": { docType: "Quyết định", pageCount: 8, validity: { label: "01/01 – 31/12/2026", note: "Còn 63 ngày", tone: "ok" }, chunks: 14, statusNote: "8/8 trang · 1 bảng · 14 vector" },
  "kdoc-04": { stage: "attachment", docType: "Biểu mẫu", validity: { label: "Theo quy chế gốc", note: FOREVER, tone: "ok" }, chunks: null, statusNote: "Không embedding · chatbot gửi link tải", relation: "Đính kèm của Quy chế đào tạo 2023" },
  "kdoc-05": { docType: "Quy định", pageCount: 24, validity: { label: "Từ 01/02/2024", note: FOREVER, tone: "ok" }, chunks: 57, statusNote: "24/24 trang · 57 vector" },
  "kdoc-06": { docType: "Thông báo", pageCount: 6, validity: { label: "HK1 2026–2027", note: "Đến 18/01/2027", tone: "ok" }, chunks: 15, statusNote: "6/6 trang · 2 bảng · 15 vector" },
  "kdoc-07": { stage: "review", docType: "Quy định", pageCount: 9, validity: { label: "Từ 20/02/2024", note: FOREVER, tone: "ok" }, chunks: null, statusNote: "Chờ Phòng CTSV duyệt nội dung", updatedAt: "28/10/2026 08:20" },
  "kdoc-08": { docType: "Hướng dẫn", pageCount: 14, validity: { label: "Từ 22/02/2024", note: FOREVER, tone: "ok" }, chunks: 30, statusNote: "14/14 trang · 30 vector" },
  "kdoc-09": { docType: "Khung chương trình", pageCount: 64, validity: { label: "Khóa 2024–2028", note: FOREVER, tone: "ok" }, chunks: 143, statusNote: "64/64 trang · 9 bảng · 143 vector" },
  "kdoc-10": { docType: "Quy chế", pageCount: 11, validity: { label: "Từ 28/02/2024", note: FOREVER, tone: "ok" }, chunks: 26, statusNote: "11/11 trang · 26 vector" },
  "kdoc-11": { docType: "Tài liệu", pageCount: 38, validity: { label: "Năm học 2025–2026", note: "Đã hết hiệu lực 31/08/2026", tone: "expired" }, chunks: 72, statusNote: "38/38 slide · 72 vector" },
  "kdoc-12": { stage: "attachment", docType: "Biểu mẫu", validity: { label: "Theo quy chế gốc", note: FOREVER, tone: "ok" }, chunks: null, statusNote: "Không embedding · chatbot gửi link tải" },
  "kdoc-13": { docType: "Hướng dẫn", pageCount: 10, validity: { label: "Từ 08/03/2024", note: FOREVER, tone: "ok" }, chunks: 23, progress: { percent: 78, stage: "Embedding", note: "Embedding · 18/23 chunk" } },
  "kdoc-14": { docNumber: "284/QĐ-ĐHĐL", docType: "Quy định", pageCount: 28, validity: { label: "Từ 10/03/2024", note: FOREVER, tone: "ok" }, chunks: 64, statusNote: "28/28 trang · 64 vector", relation: "1 biểu mẫu đính kèm", updatedAt: "25/10/2026 23:14" },
  "kdoc-15": { ...SCAN_1018, progress: { percent: 41, stage: "Trích xuất", note: "Trích xuất · OCR trang 12/20 · tin cậy TB 92%" } },
  "kdoc-16": { ...SCAN_1018, hiddenFromList: true, progress: { percent: 63, stage: "Hậu kiểm", note: "Tạm dừng · 3 trang cần đối chiếu OCR" } },
  "kdoc-17": { ...SCAN_1018, hiddenFromList: true },
  "kdoc-18": { docNumber: "3863/TB-ĐHĐL", docType: "Thông báo", pageCount: 4, validity: { label: "20/10 – 15/11/2026", note: "Còn 17 ngày", tone: "ok" }, chunks: 13, progress: { percent: 62, stage: "Embedding", note: "Embedding · 8/13 chunk" }, relation: "1 biểu mẫu đính kèm" },
  "kdoc-19": { stage: "attachment", docType: "Biểu mẫu", validity: { label: "Theo văn bản gốc", note: "Đến 15/11/2026", tone: "ok" }, chunks: null, statusNote: "Không embedding · chatbot gửi link tải", relation: "Đính kèm của 3863/TB-ĐHĐL" },
  "kdoc-20": { docNumber: "3862/TB-ĐHĐL", docType: "Thông báo", pageCount: 3, validity: { label: "15/10 – 08/11/2026", note: "Sắp hết · còn 10 ngày", tone: "warning" }, chunks: 9, statusNote: "3/3 trang · 9 vector" },
  "kdoc-21": { stage: "review", docNumber: "3855/TB-ĐHĐL", docType: "Thông báo", pageCount: 2, validity: { label: "Từ 18/10/2026", note: FOREVER, tone: "ok" }, chunks: null, statusNote: "Chờ Phòng CTSV duyệt nội dung" },
  "kdoc-22": { docNumber: "1835/QĐ-ĐHĐL", docType: "Quy chế", pageCount: 46, validity: { label: "Từ [ngày hiệu lực]", note: "Thiếu metadata", tone: "missing" }, chunks: null },
  "kdoc-23": { stage: "retired", docType: "Thông báo", pageCount: 4, validity: { label: "Đến 15/11/2025", note: "Đã hết hiệu lực", tone: "expired" }, chunks: 0, statusNote: "Đã gỡ 12 vector · giữ file gốc", relation: "Đã được thay thế bởi 3863/TB-ĐHĐL", updatedAt: "27/10/2026 09:12" },
};

/** Indexed documents that fill the list up to the size of the design; one row each. */
const MORE_INDEXED: {
  id: string;
  title: string;
  categoryId: string;
  fileType: KnowledgeDocumentFileType;
  kb: number;
  uploadedAt: string;
  docType: string;
  pages: number;
  chunks: number;
  validity?: KnowledgeDocumentSampleInfo["validity"];
  keywords: string[];
}[] = [
  { id: "kdoc-24", title: "Quy định về học phần Giáo dục thể chất và Giáo dục quốc phòng – an ninh", categoryId: "cat-01", fileType: "pdf", kb: 1640, uploadedAt: "12/09/2025 09:20", docType: "Quy định", pages: 18, chunks: 41, keywords: ["giáo dục thể chất", "quốc phòng", "học phần"] },
  { id: "kdoc-25", title: "Hướng dẫn đăng ký học cải thiện điểm", categoryId: "cat-01", fileType: "pdf", kb: 920, uploadedAt: "20/09/2025 14:05", docType: "Hướng dẫn", pages: 6, chunks: 12, keywords: ["học cải thiện", "đăng ký"] },
  { id: "kdoc-26", title: "Quy định chuẩn đầu ra tiếng Anh đối với sinh viên khóa 2023", categoryId: "cat-05", fileType: "pdf", kb: 1330, uploadedAt: "03/10/2025 10:40", docType: "Quy định", pages: 10, chunks: 22, keywords: ["chuẩn đầu ra", "tiếng Anh", "khóa 2023"] },
  { id: "kdoc-27", title: "Thông báo lịch thi kết thúc học phần đợt 2 học kỳ 1 năm học 2026–2027", categoryId: "cat-03", fileType: "pdf", kb: 2460, uploadedAt: "16/10/2026 15:30", docType: "Thông báo", pages: 9, chunks: 18, validity: { label: "02/11 – 30/11/2026", note: "Còn 32 ngày", tone: "ok" }, keywords: ["lịch thi", "học kỳ 1"] },
  { id: "kdoc-28", title: "Thông báo đăng ký học phần học kỳ 2 năm học 2026–2027", categoryId: "cat-03", fileType: "pdf", kb: 1130, uploadedAt: "15/10/2026 08:10", docType: "Thông báo", pages: 4, chunks: 9, validity: { label: "20/10 – 01/11/2026", note: "Sắp hết · còn 3 ngày", tone: "warning" }, keywords: ["đăng ký học phần", "học kỳ 2"] },
  { id: "kdoc-29", title: "Thông báo nộp học phí học kỳ 1 năm học 2026–2027", categoryId: "cat-02", fileType: "pdf", kb: 710, uploadedAt: "28/09/2026 09:00", docType: "Thông báo", pages: 3, chunks: 7, validity: { label: "01/10 – 04/11/2026", note: "Sắp hết · còn 6 ngày", tone: "warning" }, keywords: ["học phí", "hạn nộp"] },
  { id: "kdoc-30", title: "Quyết định ban hành mức thu học phí năm học 2026–2027", categoryId: "cat-02", fileType: "pdf", kb: 1950, uploadedAt: "05/08/2026 16:20", docType: "Quyết định", pages: 12, chunks: 26, keywords: ["học phí", "mức thu", "2026–2027"] },
  { id: "kdoc-31", title: "Hướng dẫn thanh toán học phí trực tuyến", categoryId: "cat-02", fileType: "png", kb: 820, uploadedAt: "29/09/2026 11:15", docType: "Hướng dẫn", pages: 1, chunks: 3, keywords: ["thanh toán", "học phí", "trực tuyến"] },
  { id: "kdoc-32", title: "Quy định về công tác sinh viên nội trú tại ký túc xá", categoryId: "cat-04", fileType: "pdf", kb: 1420, uploadedAt: "22/08/2025 13:45", docType: "Quy định", pages: 15, chunks: 33, keywords: ["ký túc xá", "nội trú"] },
  { id: "kdoc-33", title: "Hướng dẫn cấp bảng điểm và giấy xác nhận sinh viên", categoryId: "cat-04", fileType: "docx", kb: 210, uploadedAt: "11/11/2025 09:30", docType: "Hướng dẫn", pages: 4, chunks: 8, keywords: ["bảng điểm", "giấy xác nhận"] },
  { id: "kdoc-34", title: "Thông báo xét tốt nghiệp đợt tháng 12/2026", categoryId: "cat-05", fileType: "pdf", kb: 640, uploadedAt: "14/10/2026 10:00", docType: "Thông báo", pages: 3, chunks: 7, validity: { label: "15/10 – 10/11/2026", note: "Sắp hết · còn 12 ngày", tone: "warning" }, keywords: ["xét tốt nghiệp", "tháng 12"] },
  { id: "kdoc-35", title: "Quy định về đồ án, khóa luận tốt nghiệp", categoryId: "cat-05", fileType: "pdf", kb: 2250, uploadedAt: "17/03/2025 15:10", docType: "Quy định", pages: 22, chunks: 49, keywords: ["đồ án", "khóa luận"] },
  { id: "kdoc-36", title: "Quy định khen thưởng sinh viên đạt thành tích xuất sắc", categoryId: "cat-06", fileType: "pdf", kb: 1010, uploadedAt: "08/04/2025 08:50", docType: "Quy định", pages: 8, chunks: 17, keywords: ["khen thưởng", "thành tích"] },
  { id: "kdoc-37", title: "Hướng dẫn tự đánh giá điểm rèn luyện trực tuyến", categoryId: "cat-06", fileType: "jpg", kb: 1230, uploadedAt: "02/10/2026 14:00", docType: "Hướng dẫn", pages: 1, chunks: 2, keywords: ["điểm rèn luyện", "tự đánh giá"] },
  { id: "kdoc-38", title: "Quy định về văn hóa học đường", categoryId: "cat-06", fileType: "pdf", kb: 870, uploadedAt: "25/02/2025 09:15", docType: "Quy định", pages: 7, chunks: 15, keywords: ["văn hóa học đường", "nội quy"] },
  { id: "kdoc-39", title: "Thông báo lịch nghỉ Tết Nguyên đán Đinh Mùi 2027", categoryId: "cat-08", fileType: "pdf", kb: 410, uploadedAt: "09/10/2026 16:40", docType: "Thông báo", pages: 2, chunks: 4, validity: { label: "Đến 21/02/2027", note: "Còn 115 ngày", tone: "ok" }, keywords: ["nghỉ Tết", "lịch nghỉ"] },
  { id: "kdoc-40", title: "Sơ đồ khu giảng đường và phòng học", categoryId: "cat-07", fileType: "png", kb: 2150, uploadedAt: "30/08/2025 10:25", docType: "Tài liệu", pages: 1, chunks: 2, keywords: ["sơ đồ", "giảng đường"] },
  { id: "kdoc-41", title: "Quy định về bảo hiểm y tế sinh viên", categoryId: "cat-04", fileType: "pdf", kb: 930, uploadedAt: "19/09/2025 08:35", docType: "Quy định", pages: 7, chunks: 14, keywords: ["bảo hiểm y tế", "BHYT"] },
  { id: "kdoc-42", title: "Hướng dẫn sử dụng cổng thông tin sinh viên", categoryId: "cat-07", fileType: "pdf", kb: 3890, uploadedAt: "06/09/2025 15:55", docType: "Hướng dẫn", pages: 26, chunks: 52, keywords: ["cổng sinh viên", "hướng dẫn sử dụng"] },
  { id: "kdoc-43", title: "Quy định đào tạo song ngành trình độ đại học", categoryId: "cat-01", fileType: "pdf", kb: 1210, uploadedAt: "14/05/2025 11:05", docType: "Quy định", pages: 11, chunks: 24, keywords: ["song ngành", "văn bằng hai"] },
  { id: "kdoc-44", title: "Quy định công nhận kết quả học tập và chuyển đổi tín chỉ", categoryId: "cat-01", fileType: "docx", kb: 390, uploadedAt: "27/06/2025 09:45", docType: "Quy định", pages: 9, chunks: 19, keywords: ["chuyển đổi tín chỉ", "công nhận kết quả"] },
  { id: "kdoc-45", title: "Thông báo tuyển chọn sinh viên nghiên cứu khoa học năm 2026", categoryId: "cat-08", fileType: "pdf", kb: 780, uploadedAt: "18/03/2026 14:20", docType: "Thông báo", pages: 3, chunks: 6, validity: { label: "18/03 – 30/04/2026", note: "Đã hết hiệu lực", tone: "expired" }, keywords: ["nghiên cứu khoa học"] },
  { id: "kdoc-46", title: "Quy định về học bổng tài trợ của doanh nghiệp", categoryId: "cat-02", fileType: "pdf", kb: 1520, uploadedAt: "10/01/2026 10:10", docType: "Quy định", pages: 12, chunks: 27, keywords: ["học bổng tài trợ", "doanh nghiệp"] },
  { id: "kdoc-47", title: "Quy định tổ chức học kỳ phụ (học kỳ hè)", categoryId: "cat-03", fileType: "pdf", kb: 700, uploadedAt: "02/04/2026 13:35", docType: "Quy định", pages: 5, chunks: 11, keywords: ["học kỳ hè", "học kỳ phụ"] },
];

/** Retired sample of the design: replaced by 3863/TB-ĐHĐL, vectors removed, file kept. */
const RETIRED_DOCUMENT: KnowledgeDocument = {
  id: "kdoc-23",
  title: "Thông báo xét cấp học bổng tài trợ của Tập đoàn Điện lực Việt Nam năm 2025",
  filename: "tb-hoc-bong-evn-2025.pdf",
  description: "Bản năm 2025, đã được thay thế bởi thông báo 3863/TB-ĐHĐL.",
  categoryId: "cat-02",
  categoryName: "Học phí & học bổng",
  fileType: "pdf",
  fileSizeBytes: 1153433, // ~1,1 MB
  status: "indexed",
  uploadedAt: "20/10/2025 10:00",
  uploadedBy: "Phòng Công tác sinh viên",
  keywords: ["học bổng", "EVN", "năm 2025"],
};

function categoryNameOf(id: string): string {
  return KNOWLEDGE_CATEGORIES.find((category) => category.id === id)?.name ?? "Khác";
}

function fileExtension(type: KnowledgeDocumentFileType): string {
  return type === "jpg" ? "jpg" : type;
}

const MORE_INDEXED_DOCUMENTS: KnowledgeDocument[] = MORE_INDEXED.map((row) => ({
  id: row.id,
  title: row.title,
  filename: `${slugForFile(row.title)}.${fileExtension(row.fileType)}`,
  description: "",
  categoryId: row.categoryId,
  categoryName: categoryNameOf(row.categoryId),
  fileType: row.fileType,
  fileSizeBytes: row.kb * 1024,
  status: "indexed",
  uploadedAt: row.uploadedAt,
  fileUrl: row.fileType === "pdf" ? "/asset/sample-academic-document.pdf" : undefined,
  keywords: row.keywords,
}));

for (const row of MORE_INDEXED) {
  SAMPLE_INFO[row.id] = {
    docType: row.docType,
    pageCount: row.pages,
    validity: row.validity ?? { label: `Từ ${row.uploadedAt.split(" ")[0]}`, note: FOREVER, tone: "ok" },
    chunks: row.chunks,
    statusNote: `${row.pages}/${row.pages} trang · ${row.chunks} vector`,
  };
}

/** "Quy định về học phần…" → "quy-dinh-ve-hoc-phan…" (ASCII file name, like the crawler's). */
function slugForFile(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/** Tài liệu mẫu kèm các trường mẫu của artboard danh sách. */
export const INITIAL_KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = [
  ...SAMPLE_DOCUMENTS,
  RETIRED_DOCUMENT,
  ...MORE_INDEXED_DOCUMENTS,
].map((doc) => ({
  ...doc,
  uploadedBy: doc.uploadedBy ?? "Quản trị viên (dev)",
  sample: SAMPLE_INFO[doc.id],
}));

/**
 * Định dạng dung lượng tệp sang chuỗi hiển thị B, KB, MB
 */
export function getDocumentTitle(doc: Pick<KnowledgeDocument, "title" | "filename">): string {
  return doc.title?.trim() || doc.filename;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(1).replace(".", ",")} ${sizes[i]}`;
}

/**
 * Trích xuất định dạng tệp từ tên tệp
 */
export function extractFileType(filename: string): KnowledgeDocumentFileType | "unsupported" {
  const ext = filename.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "pdf":
      return "pdf";
    case "docx":
      return "docx";
    case "doc":
      return "doc";
    case "pptx":
      return "pptx";
    case "xlsx":
      return "xlsx";
    case "jpg":
    case "jpeg":
      return "jpg";
    case "png":
      return "png";
    default:
      return "unsupported";
  }
}
