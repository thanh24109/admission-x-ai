import { AcademicDocument } from "@/types/academicDocument";

/**
 * Danh mục tài liệu học vụ minh họa – Trường Đại học Điện lực (EPU).
 * INVARIANT: Dữ liệu mẫu dùng cho giao diện thư viện, không đại diện cho URL tải thực tế từ CMS.
 */
export const mockAcademicDocuments: AcademicDocument[] = [
  // ==========================================
  // Trang 1: 9 Tài liệu khớp 100% Ảnh tham chiếu
  // ==========================================
  {
    id: "doc-01",
    slug: "quy-che-dao-tao-2023",
    title: "Quy chế đào tạo đại học hệ chính quy năm 2023",
    description:
      "Quy định về tổ chức đào tạo, đăng ký học phần, khối lượng học tập, thang điểm, xét tốt nghiệp và các nội dung liên quan.",
    category: "Quy chế đào tạo",
    categoryTag: "Quy chế đào tạo",
    fileType: "pdf",
    pageCount: 152,
    fileSize: "4.2 MB",
    documentNumber: "1234/QĐ-ĐHĐL",
    issuingAuthority: "Trường Đại học Điện lực",
    issuedAt: "15/08/2023",
    effectiveDate: "15/08/2023",
    effectiveDescription: "Từ năm học 2023 – nay",
    version: "1.0",
    language: "Tiếng Việt",
    viewCount: 1249,
    downloadCount: 386,
    downloadUrl: "/asset/sample-academic-document.pdf",
    fileUrl: "/asset/sample-academic-document.pdf",
    keywords: [
      "quy chế đào tạo",
      "đăng ký học phần",
      "điểm số",
      "xét tốt nghiệp",
      "hệ chính quy",
      "chuyển ngành",
    ],
    relatedDocumentIds: ["doc-03", "doc-rel-01", "doc-rel-02"],
    tableOfContents: [
      { id: "toc-1", title: "Trang bìa & Quyết định ban hành", page: 1, level: 1 },
      { id: "toc-2", title: "Chương I: Những quy định chung", page: 2, level: 1 },
      { id: "toc-3", title: "Điều 1: Phạm vi điều chỉnh và đối tượng áp dụng", page: 2, level: 2 },
      { id: "toc-4", title: "Điều 2: Chương trình đào tạo và thời gian học tập", page: 3, level: 2 },
      { id: "toc-5", title: "Chương II: Tổ chức đào tạo và Đăng ký học phần", page: 4, level: 1 },
      { id: "toc-6", title: "Điều 3: Kế hoạch đào tạo năm học và học kỳ", page: 4, level: 2 },
      { id: "toc-7", title: "Điều 4: Quy trình đăng ký và hủy học phần", page: 5, level: 2 },
      { id: "toc-8", title: "Chương III: Đánh giá kết quả học tập & Thang điểm", page: 8, level: 1 },
      { id: "toc-9", title: "Điều 5: Đánh giá học phần và tính điểm trung bình", page: 8, level: 2 },
      { id: "toc-10", title: "Chương IV: Xét và Công nhận tốt nghiệp", page: 12, level: 1 },
      { id: "toc-11", title: "Điều 6: Điều kiện công nhận tốt nghiệp và cấp bằng", page: 12, level: 2 },
    ],
  },
  {
    id: "doc-02",
    title: "Quy định học phí và miễn giảm học phí năm học 2025–2026",
    description:
      "Mức học phí theo tín chỉ từng nhóm ngành, chính sách miễn giảm, hỗ trợ, gia hạn, đối tượng thụ hưởng...",
    category: "Học phí & học bổng",
    categoryTag: "Học phí & học bổng",
    fileType: "docx",
    pageCount: 28,
    fileSize: "1.4 MB",
    documentNumber: "567/QĐ-ĐHĐL",
    issuingAuthority: "Trường Đại học Điện lực",
    issuedAt: "01/08/2025",
    effectiveDate: "01/08/2025",
    effectiveDescription: "Áp dụng từ năm học 2025–2026",
    version: "2.1",
    language: "Tiếng Việt",
    viewCount: 940,
    downloadCount: 215,
    downloadUrl: "/asset/sample-academic-document.pdf",
    fileUrl: "/asset/sample-academic-document.pdf",
    createdAt: "2025-08-01",
    keywords: ["học phí", "miễn giảm", "chính sách", "tín chỉ", "gia hạn"],
    relatedDocumentIds: ["doc-07", "doc-04"],
  },
  {
    id: "doc-03",
    slug: "quy-dinh-xet-tot-nghiep-dai-hoc",
    title: "Quy định xét tốt nghiệp đại học",
    description:
      "Điều kiện xét tốt nghiệp, chuẩn đầu ra ngoại ngữ và tin học, khoá luận tốt nghiệp, xếp loại tốt nghiệp đại học hệ chính quy.",
    category: "Quy chế đào tạo",
    categoryTag: "Tốt nghiệp",
    fileType: "pdf",
    pageCount: 36,
    fileSize: "1.8 MB",
    documentNumber: "890/QĐ-ĐHĐL",
    issuingAuthority: "Trường Đại học Điện lực",
    issuedAt: "15/08/2023",
    effectiveDate: "01/09/2023",
    effectiveDescription: "Từ năm học 2023 – nay",
    version: "1.2",
    language: "Tiếng Việt",
    viewCount: 820,
    downloadCount: 310,
    downloadUrl: "/asset/sample-academic-document.pdf",
    fileUrl: "/asset/sample-academic-document.pdf",
    createdAt: "2023-09-01",
    keywords: ["tốt nghiệp", "xét tốt nghiệp", "chuẩn đầu ra", "ngoại ngữ", "khoá luận"],
    relatedDocumentIds: ["doc-01", "doc-rel-01"],
  },
  {
    id: "doc-rel-01",
    slug: "huong-dan-dang-ky-hoc-phan",
    title: "Hướng dẫn đăng ký học phần",
    description:
      "Quy trình hướng dẫn chi tiết sinh viên các bước đăng ký học phần trực tuyến, thời gian mở cổng và xử lý học phần trùng lịch.",
    category: "Quy chế đào tạo",
    categoryTag: "Đăng ký học phần",
    fileType: "docx",
    pageCount: 28,
    fileSize: "1.2 MB",
    documentNumber: "342/HD-ĐHĐL",
    issuingAuthority: "Phòng Quản lý Đào tạo – ĐHĐL",
    issuedAt: "10/08/2023",
    effectiveDate: "15/08/2023",
    effectiveDescription: "Áp dụng định kỳ các học kỳ",
    version: "1.0",
    language: "Tiếng Việt",
    viewCount: 650,
    downloadCount: 198,
    downloadUrl: "/asset/sample-academic-document.pdf",
    fileUrl: "/asset/sample-academic-document.pdf",
    createdAt: "2023-08-10",
    keywords: ["đăng ký học phần", "hướng dẫn", "tín chỉ", "lịch đăng ký"],
    relatedDocumentIds: ["doc-01", "doc-rel-02"],
  },
  {
    id: "doc-rel-02",
    slug: "bieu-mau-dang-ky-hoc-tap",
    title: "Biểu mẫu đăng ký học tập",
    description:
      "Tập hợp các mẫu đơn: xin đăng ký học thêm học phần, đăng ký học vượt, học cải thiện điểm và đơn xin mở lớp bổ sung.",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "pdf",
    pageCount: 12,
    fileSize: "800 KB",
    documentNumber: "BM-04/ĐT-ĐHĐL",
    issuingAuthority: "Phòng Quản lý Đào tạo – ĐHĐL",
    issuedAt: "20/08/2023",
    effectiveDate: "01/09/2023",
    effectiveDescription: "Hiện hành",
    version: "1.0",
    language: "Tiếng Việt",
    viewCount: 520,
    downloadCount: 175,
    downloadUrl: "/asset/sample-academic-document.pdf",
    fileUrl: "/asset/sample-academic-document.pdf",
    createdAt: "2023-08-20",
    keywords: ["biểu mẫu", "đăng ký học tập", "học vượt", "cải thiện điểm"],
    relatedDocumentIds: ["doc-01", "doc-rel-01"],
  },
  {
    id: "doc-04",
    title: "Các biểu mẫu học vụ thông dụng",
    description:
      "Bao gồm các biểu mẫu: đăng ký học phần, xin xác nhận sinh viên, bảo lưu kết quả, chuyển ngành...",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "docx",
    pageCount: 12,
    fileSize: "650 KB",
    effectiveDate: "15/08/2025",
    createdAt: "2025-08-15",
    keywords: ["biểu mẫu", "đơn từ", "xác nhận", "bảo lưu", "chuyển ngành"],
  },
  {
    id: "doc-05",
    title: "Lịch học và lịch thi học kỳ 1 năm học 2025–2026",
    description:
      "Các mốc thời gian đăng ký học phần, nộp học phí, giữa kỳ, thi cuối kỳ, nghỉ Tết, khung giờ tiết học...",
    category: "Lịch học & thi",
    categoryTag: "Lịch học & thi",
    fileType: "pdf",
    pageCount: 8,
    effectiveDate: "01/08/2025",
    createdAt: "2025-08-01",
    keywords: ["lịch học", "lịch thi", "học kỳ 1", "thi cuối kỳ", "thời khóa biểu"],
  },
  {
    id: "doc-06",
    title: "Hướng dẫn thủ tục hành chính dành cho sinh viên",
    description:
      "Thủ tục cấp bảng điểm, giấy xác nhận sinh viên, cấp lại thẻ, bảo lưu, thôi học, chuyển ngành...",
    category: "Thủ tục hành chính",
    categoryTag: "Thủ tục hành chính",
    fileType: "docx",
    pageCount: 18,
    effectiveDate: "15/08/2025",
    createdAt: "2025-08-15",
    keywords: ["thủ tục", "hành chính", "bảng điểm", "thẻ sinh viên", "thôi học"],
  },
  {
    id: "doc-07",
    title: "Quy định học bổng khuyến khích học tập",
    description:
      "Điều kiện, tiêu chí xét học bổng, quy trình, thời gian nộp hồ sơ, công bố kết quả và các mức học bổng.",
    category: "Học phí & học bổng",
    categoryTag: "Học phí & học bổng",
    fileType: "pdf",
    pageCount: 10,
    effectiveDate: "01/07/2025",
    createdAt: "2025-07-01",
    keywords: ["học bổng", "khuyến khích", "tiêu chí", "khen thưởng", "điểm rèn luyện"],
  },
  {
    id: "doc-08",
    title: "Hướng dẫn đăng ký học phần học kỳ 1",
    description:
      "Hướng dẫn chi tiết cách đăng ký, điều chỉnh, hủy học phần trên hệ thống, lưu ý quan trọng.",
    category: "Quy chế đào tạo",
    categoryTag: "Học phần",
    fileType: "docx",
    pageCount: 14,
    effectiveDate: "01/08/2025",
    createdAt: "2025-08-01",
    keywords: ["đăng ký", "học phần", "hệ thống", "hủy học phần", "điều chỉnh"],
  },
  {
    id: "doc-09",
    title: "Quy định tổ chức thi, kiểm tra và xử lý vi phạm",
    description:
      "Hình thức thi, điều kiện dự thi, quy định phòng thi, vắng thi, hoãn thi, phúc khảo và các mức xử lý vi phạm.",
    category: "Quy chế đào tạo",
    categoryTag: "Kiểm tra & đánh giá",
    fileType: "pdf",
    pageCount: 22,
    effectiveDate: "01/09/2023",
    createdAt: "2023-09-01",
    keywords: ["thi", "kiểm tra", "vi phạm", "phúc khảo", "hoãn thi", "phòng thi"],
  },

  // ==========================================
  // Trang 2 & 3 & 4 (Hoàn thiện đủ 32 tài liệu)
  // ==========================================
  {
    id: "doc-10",
    title: "Quy chế công tác sinh viên hệ đại học chính quy",
    description:
      "Quyền lợi và nghĩa vụ của sinh viên, đánh giá kết quả rèn luyện, khen thưởng và kỷ luật sinh viên.",
    category: "Quy chế đào tạo",
    categoryTag: "Công tác sinh viên",
    fileType: "pdf",
    pageCount: 45,
    effectiveDate: "01/10/2023",
    createdAt: "2023-10-01",
    keywords: ["công tác sinh viên", "điểm rèn luyện", "kỷ luật", "khen thưởng"],
  },
  {
    id: "doc-11",
    title: "Hướng dẫn đánh giá điểm rèn luyện trực tuyến",
    description:
      "Quy trình tự đánh giá điểm rèn luyện trên cổng thông tin sinh viên, thời hạn nộp minh chứng và phê duyệt.",
    category: "Thủ tục hành chính",
    categoryTag: "Điểm rèn luyện",
    fileType: "docx",
    pageCount: 16,
    effectiveDate: "15/09/2024",
    createdAt: "2024-09-15",
    keywords: ["rèn luyện", "minh chứng", "phê duyệt", "tự đánh giá"],
  },
  {
    id: "doc-12",
    title: "Biểu mẫu TN-01 – Đơn đề nghị xét tốt nghiệp",
    description:
      "Mẫu đơn đề nghị xét tốt nghiệp dành cho sinh viên đã tích lũy đủ tín chỉ và hoàn thành chuẩn đầu ra.",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "docx",
    pageCount: 2,
    effectiveDate: "01/03/2024",
    createdAt: "2024-03-01",
    keywords: ["biểu mẫu", "đơn xét tốt nghiệp", "TN-01", "tốt nghiệp"],
  },
  {
    id: "doc-13",
    title: "Lịch học và lịch thi học kỳ 2 năm học 2025–2026",
    description:
      "Kế hoạch giảng dạy học kỳ 2, tuần học dự trữ, lịch thi học kỳ và thời gian nghỉ hè của sinh viên.",
    category: "Lịch học & thi",
    categoryTag: "Lịch học & thi",
    fileType: "pdf",
    pageCount: 8,
    effectiveDate: "10/01/2026",
    createdAt: "2026-01-10",
    keywords: ["lịch học", "lịch thi", "học kỳ 2", "nghỉ hè", "kế hoạch đào tạo"],
  },
  {
    id: "doc-14",
    title: "Quy định về thực tập doanh nghiệp và đồ án tốt nghiệp",
    description:
      "Quy trình liên hệ cơ sở thực tập, viết báo cáo thực tập tốt nghiệp và bảo vệ đồ án tốt nghiệp.",
    category: "Quy chế đào tạo",
    categoryTag: "Thực tập & đồ án",
    fileType: "pdf",
    pageCount: 32,
    effectiveDate: "01/11/2023",
    createdAt: "2023-11-01",
    keywords: ["thực tập", "đồ án", "doanh nghiệp", "báo cáo", "hội đồng"],
  },
  {
    id: "doc-15",
    title: "Biểu mẫu HP-02 – Đơn xin gia hạn nộp học phí",
    description:
      "Mẫu đơn dành cho sinh viên có hoàn cảnh khó khăn xin gia hạn thời gian nộp học phí học kỳ.",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "docx",
    pageCount: 3,
    effectiveDate: "01/08/2025",
    createdAt: "2025-08-01",
    keywords: ["học phí", "gia hạn", "HP-02", "hoàn cảnh khó khăn"],
  },
  {
    id: "doc-16",
    title: "Quy định quản lý và sử dụng ký túc xá EPU",
    description:
      "Quy chế nội trú, tiêu chuẩn phòng ở, mức phí lưu trú và quy định an ninh trật tự khu ký túc xá.",
    category: "Khác",
    categoryTag: "Ký túc xá",
    fileType: "pdf",
    pageCount: 20,
    effectiveDate: "01/08/2024",
    createdAt: "2024-08-01",
    keywords: ["ký túc xá", "nội trú", "lưu trú", "an ninh"],
  },
  {
    id: "doc-17",
    title: "Thủ tục xin cấp lại mật khẩu tài khoản sinh viên",
    description:
      "Hướng dẫn các bước xác minh danh tính và khôi phục mật khẩu tài khoản email và cổng sinh viên EPU.",
    category: "Thủ tục hành chính",
    categoryTag: "Hệ thống số",
    fileType: "docx",
    pageCount: 6,
    effectiveDate: "10/05/2024",
    createdAt: "2024-05-10",
    keywords: ["mật khẩu", "tài khoản", "email", "cổng sinh viên", "quên mật khẩu"],
  },
  {
    id: "doc-18",
    title: "Quy định chuẩn đầu ra Tiếng Anh và Tin học",
    description:
      "Bảng quy đổi các chứng chỉ quốc tế TOEIC, IELTS, TOEFL, VSTEP và chứng chỉ tin học MOS, IC3.",
    category: "Quy chế đào tạo",
    categoryTag: "Chuẩn đầu ra",
    fileType: "pdf",
    pageCount: 15,
    effectiveDate: "01/01/2024",
    createdAt: "2024-01-01",
    keywords: ["chuẩn đầu ra", "tiếng anh", "tin học", "toeic", "ielts", "vstep"],
  },
  {
    id: "doc-19",
    title: "Biểu mẫu CT-03 – Đơn xin chuyển ngành, chuyển cơ sở",
    description:
      "Mẫu đơn đề nghị chuyển ngành học hoặc cơ sở đào tạo kèm hướng dẫn điều kiện xét duyệt.",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "docx",
    pageCount: 4,
    effectiveDate: "01/07/2024",
    createdAt: "2024-07-01",
    keywords: ["chuyển ngành", "CT-03", "điều kiện chuyển", "biểu mẫu"],
  },
  {
    id: "doc-20",
    title: "Chính sách trợ cấp xã hội và hỗ trợ chi phí học tập",
    description:
      "Chi tiết về đối tượng sinh viên vùng cao, hộ nghèo, cận nghèo được hưởng trợ cấp xã hội theo Nghị định.",
    category: "Học phí & học bổng",
    categoryTag: "Trợ cấp xã hội",
    fileType: "pdf",
    pageCount: 24,
    effectiveDate: "01/09/2024",
    createdAt: "2024-09-01",
    keywords: ["trợ cấp", "xã hội", "hộ nghèo", "chính sách", "miễn giảm"],
  },
  {
    id: "doc-21",
    title: "Lịch thi lại và thi cải thiện điểm học kỳ 1",
    description:
      "Lịch tổ chức thi đánh giá lại dành cho sinh viên vắng thi có lý do chính đáng hoặc đăng ký cải thiện điểm.",
    category: "Lịch học & thi",
    categoryTag: "Lịch học & thi",
    fileType: "pdf",
    pageCount: 6,
    effectiveDate: "15/02/2026",
    createdAt: "2026-02-15",
    keywords: ["thi lại", "cải thiện", "lịch thi", "học kỳ 1"],
  },
  {
    id: "doc-22",
    title: "Quy định bảo lưu kết quả học tập và nghỉ học tạm thời",
    description:
      "Thời hạn bảo lưu tối đa, thủ tục nộp đơn xin tạm nghỉ và quy trình đăng ký nhập học trở lại.",
    category: "Quy chế đào tạo",
    categoryTag: "Bảo lưu & nghỉ học",
    fileType: "pdf",
    pageCount: 14,
    effectiveDate: "01/09/2023",
    createdAt: "2023-09-01",
    keywords: ["bảo lưu", "nghỉ học", "tạm thời", "nhập học lại"],
  },
  {
    id: "doc-23",
    title: "Biểu mẫu BL-01 – Đơn xin bảo lưu kết quả học tập",
    description:
      "Mẫu đơn xin bảo lưu kết quả học tập kèm minh chứng y tế hoặc giấy triệu tập nghĩa vụ quân sự.",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "docx",
    pageCount: 2,
    effectiveDate: "01/08/2024",
    createdAt: "2024-08-01",
    keywords: ["bảo lưu", "BL-01", "nghĩa vụ quân sự", "đơn từ"],
  },
  {
    id: "doc-24",
    title: "Hướng dẫn đăng ký tham gia hoạt động Đoàn - Hội",
    description:
      "Quy chế cộng điểm rèn luyện khi tham gia các hoạt động tình nguyện, câu lạc bộ và phong trào sinh viên.",
    category: "Khác",
    categoryTag: "Đoàn - Hội",
    fileType: "docx",
    pageCount: 10,
    effectiveDate: "20/09/2024",
    createdAt: "2024-09-20",
    keywords: ["đoàn hội", "tình nguyện", "câu lạc bộ", "rèn luyện"],
  },
  {
    id: "doc-25",
    title: "Quy định đào tạo cùng lúc hai chương trình (Song bằng)",
    description:
      "Điều kiện về điểm trung bình tích lũy CPA để được đăng ký học văn bằng thứ hai tại trường.",
    category: "Quy chế đào tạo",
    categoryTag: "Song bằng",
    fileType: "pdf",
    pageCount: 18,
    effectiveDate: "01/10/2023",
    createdAt: "2023-10-01",
    keywords: ["song bằng", "văn bằng hai", "cpa", "hai chương trình"],
  },
  {
    id: "doc-26",
    title: "Thủ tục xin cấp bảng điểm và giấy xác nhận tốt nghiệp tạm thời",
    description:
      "Thời gian tiếp nhận đơn và trả kết quả tại bộ phận một cửa Phòng Đào tạo cơ sở 1 và cơ sở 2.",
    category: "Thủ tục hành chính",
    categoryTag: "Một cửa",
    fileType: "docx",
    pageCount: 8,
    effectiveDate: "01/06/2024",
    createdAt: "2024-06-01",
    keywords: ["bảng điểm", "xác nhận tốt nghiệp", "một cửa", "tạm thời"],
  },
  {
    id: "doc-27",
    title: "Danh sách các quỹ học bổng doanh nghiệp tài trợ năm 2025",
    description:
      "Thông tin học bổng EVN, Siemens, ABB, Schneider Electric dành cho sinh viên ngành Điện - Năng lượng.",
    category: "Học phí & học bổng",
    categoryTag: "Học bổng doanh nghiệp",
    fileType: "pdf",
    pageCount: 12,
    effectiveDate: "01/10/2025",
    createdAt: "2025-10-01",
    keywords: ["học bổng", "doanh nghiệp", "evn", "tài trợ", "điện"],
  },
  {
    id: "doc-28",
    title: "Lịch đăng ký học phần học kỳ hè năm học 2025–2026",
    description:
      "Khung thời gian mở cổng đăng ký học kỳ hè dành cho sinh viên học vượt hoặc trả nợ môn.",
    category: "Lịch học & thi",
    categoryTag: "Lịch học & thi",
    fileType: "pdf",
    pageCount: 6,
    effectiveDate: "01/05/2026",
    createdAt: "2026-05-01",
    keywords: ["học kỳ hè", "học vượt", "trả nợ môn", "lịch học"],
  },
  {
    id: "doc-29",
    title: "Biểu mẫu PK-01 – Đơn đề nghị phúc khảo bài thi",
    description:
      "Mẫu đơn đề nghị chấm lại bài thi kết thúc học phần, thời hạn nộp đơn không quá 15 ngày sau công bố điểm.",
    category: "Biểu mẫu",
    categoryTag: "Biểu mẫu",
    fileType: "docx",
    pageCount: 2,
    effectiveDate: "01/09/2023",
    createdAt: "2023-09-01",
    keywords: ["phúc khảo", "PK-01", "chấm lại", "khiếu nại điểm"],
  },
  {
    id: "doc-30",
    title: "Quy định về văn hóa học đường và quy tắc ứng xử",
    description:
      "Quy tắc giao tiếp, trang phục khi đến trường và sử dụng không gian mạng văn minh đối với sinh viên EPU.",
    category: "Khác",
    categoryTag: "Văn hóa học đường",
    fileType: "pdf",
    pageCount: 16,
    effectiveDate: "01/09/2024",
    createdAt: "2024-09-01",
    keywords: ["văn hóa", "ứng xử", "trang phục", "học đường"],
  },
  {
    id: "doc-31",
    title: "Hướng dẫn sử dụng thư viện điện tử và tài liệu số",
    description:
      "Cách tra cứu giáo trình điện tử, luận văn và truy cập cơ sở dữ liệu quốc tế ScienceDirect, IEEE.",
    category: "Khác",
    categoryTag: "Thư viện số",
    fileType: "pdf",
    pageCount: 26,
    effectiveDate: "15/10/2024",
    createdAt: "2024-10-15",
    keywords: ["thư viện số", "giáo trình", "ieee", "sciencedirect", "tài liệu"],
  },
  {
    id: "doc-32",
    title: "Quy định xét khen thưởng sinh viên thủ khoa, á khoa đầu ra",
    description:
      "Tiêu chí bình xét danh hiệu sinh viên xuất sắc toàn khóa, khen thưởng của Hiệu trưởng trong lễ tốt nghiệp.",
    category: "Học phí & học bổng",
    categoryTag: "Khen thưởng",
    fileType: "pdf",
    pageCount: 10,
    effectiveDate: "01/11/2024",
    createdAt: "2024-11-01",
  },
];

/**
 * Tìm kiếm tài liệu học vụ theo ID hoặc slug.
 */
export function getDocumentById(idOrSlug: string): AcademicDocument | undefined {
  if (!idOrSlug) return undefined;
  const decoded = decodeURIComponent(idOrSlug).trim().toLowerCase();
  return mockAcademicDocuments.find(
    (d) =>
      d.id.toLowerCase() === decoded ||
      (d.slug && d.slug.toLowerCase() === decoded)
  );
}

/**
 * Lấy danh sách tài liệu liên quan cho một tài liệu học vụ.
 */
export function getRelatedDocuments(doc: AcademicDocument, limit: number = 3): AcademicDocument[] {
  let related: AcademicDocument[] = [];

  if (doc.relatedDocumentIds && doc.relatedDocumentIds.length > 0) {
    related = doc.relatedDocumentIds
      .map((id) => mockAcademicDocuments.find((d) => d.id === id || d.slug === id))
      .filter((d): d is AcademicDocument => Boolean(d));
  }

  // Nếu chưa đủ số lượng, bổ sung từ cùng danh mục
  if (related.length < limit) {
    const fallback = mockAcademicDocuments.filter(
      (d) => d.id !== doc.id && d.category === doc.category && !related.some((r) => r.id === d.id)
    );
    related = [...related, ...fallback];
  }

  return related.slice(0, limit);
}

