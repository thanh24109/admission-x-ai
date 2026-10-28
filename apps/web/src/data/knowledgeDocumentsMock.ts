import {
  KnowledgeDocument,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";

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
];

/**
 * 14 Tài liệu học vụ mẫu minh họa phục vụ giao diện Quản lý Nguồn tri thức RAG EPU
 */
export const INITIAL_KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: "kdoc-01",
    filename: "Quy chế đào tạo đại học hệ chính quy năm 2023.pdf",
    description: "Quy định về đào tạo tín chỉ, đăng ký học phần, chuyển ngành và xét tốt nghiệp áp dụng từ năm 2023.",
    categoryId: "cat-01",
    categoryName: "Quy chế đào tạo",
    fileType: "pdf",
    fileSizeBytes: 4404019, // ~4.2 MB
    status: "indexed",
    uploadedAt: "2023-09-15 08:30",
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
    uploadedAt: "2023-09-18 10:15",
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
    uploadedAt: "2024-01-10 14:20",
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
    uploadedAt: "2024-01-15 09:00",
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
    uploadedAt: "2024-02-01 16:45",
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
    status: "processing",
    uploadedAt: "2024-02-18 11:10",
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
    uploadedAt: "2024-02-20 13:30",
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
    status: "failed",
    uploadedAt: "2024-02-22 09:50",
    errorMessage: "Lỗi OCR: Tệp PDF dạng bản quét mờ không có text layer, cần quét lại chất lượng cao.",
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
    uploadedAt: "2024-02-25 15:00",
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
    uploadedAt: "2024-02-28 10:20",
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
    uploadedAt: "2024-03-01 08:45",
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
    uploadedAt: "2024-03-05 14:15",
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
    uploadedAt: "2024-03-08 16:30",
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
    uploadedAt: "2024-03-10 11:00",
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
    keywords: ["học bổng", "khuyến khích học tập", "quy chế"],
  },
];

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
