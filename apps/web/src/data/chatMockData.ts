import type {
  AcademicConversation,
  ChatCitation,
  ChatMessage,
  QuestionSuggestion,
  RelatedDocumentItem,
  SuggestionTabKey,
} from "../types/chat.ts";

export const initialChatMessages: ChatMessage[] = [
  {
    id: "msg-welcome-01",
    role: "assistant",
    content: `Xin chào! 👋
Mình là Trợ lý Tuyển sinh AI của Trường Đại học Điện lực (EPU).
Mình có thể hỗ trợ bạn tìm hiểu về:

🏫 Thông tin ngành học và chương trình đào tạo
📊 Phương thức xét tuyển, tổ hợp môn theo Đề án chính thức
💳 Học phí, học bổng và chính sách hỗ trợ sinh viên
📑 Quy trình nộp hồ sơ và giải đáp thắc mắc tuyển sinh

Bạn đang quan tâm đến ngành học hoặc thông tin tuyển sinh nào? 😊`,
    timestamp: "Hôm nay",
    chips: [
      "Các ngành đào tạo tại EPU",
      "Phương thức xét tuyển",
      "Điều kiện xét tuyển học bạ",
      "Chính sách học bổng",
    ],
  },
];

export const suggestionSets: Record<SuggestionTabKey, QuestionSuggestion[][]> = {
  popular: [
    [
      { id: "p-1", text: "Ngành Công nghệ thông tin xét tuyển những phương thức nào?", category: "popular" },
      { id: "p-2", text: "Điểm chuẩn EPU năm vừa qua là bao nhiêu?", category: "popular" },
      { id: "p-3", text: "Học phí ngành Kỹ thuật điện được tính như thế nào?", category: "popular" },
      { id: "p-4", text: "Có những học bổng nào dành cho tân sinh viên?", category: "popular" },
      { id: "p-5", text: "Lịch trình nộp hồ sơ xét tuyển?", category: "popular" },
      { id: "p-6", text: "Điều kiện xét tuyển học bạ như thế nào?", category: "popular" },
    ],
    [
      { id: "p-7", text: "Hồ sơ đăng ký xét tuyển gồm những giấy tờ gì?", category: "popular" },
      { id: "p-8", text: "Cơ hội việc làm ngành Logistics sau khi ra trường?", category: "popular" },
      { id: "p-9", text: "Ký túc xá EPU có đủ chỗ cho tân sinh viên không?", category: "popular" },
      { id: "p-10", text: "Chính sách miễn giảm học phí cho đối tượng ưu tiên?", category: "popular" },
      { id: "p-11", text: "Quy trình xác nhận nhập học trực tuyến?", category: "popular" },
      { id: "p-12", text: "Các tổ hợp môn xét tuyển phổ biến của trường?", category: "popular" },
    ],
  ],
  by_major: [
    [
      { id: "m-1", text: "Chương trình đào tạo ngành Công nghệ kỹ thuật điện?", category: "by_major" },
      { id: "m-2", text: "Khoa Công nghệ thông tin có những chuyên ngành nào?", category: "by_major" },
      { id: "m-3", text: "Ngành Quản trị kinh doanh đào tạo những kỹ năng gì?", category: "by_major" },
      { id: "m-4", text: "Thời gian đào tạo hệ đại học chính quy là mấy năm?", category: "by_major" },
      { id: "m-5", text: "Ngành Năng lượng tái tạo ra trường làm ở đâu?", category: "by_major" },
      { id: "m-6", text: "Có chương trình liên kết quốc tế hay chất lượng cao không?", category: "by_major" },
    ],
  ],
  admissions: [
    [
      { id: "a-1", text: "Thời gian mở cổng đăng ký xét tuyển đợt 1?", category: "admissions" },
      { id: "a-2", text: "Cách tính điểm ưu tiên khu vực và đối tượng?", category: "admissions" },
      { id: "a-3", text: "Ngưỡng đảm bảo chất lượng đầu vào của trường?", category: "admissions" },
      { id: "a-4", text: "Được đăng ký tối đa bao nhiêu nguyện vọng vào EPU?", category: "admissions" },
      { id: "a-5", text: "Xét tuyển kết hợp chứng chỉ ngoại ngữ cần tối thiểu bao nhiêu?", category: "admissions" },
      { id: "a-6", text: "Khi nào nhà trường công bố kết quả trúng tuyển?", category: "admissions" },
    ],
  ],
  tuition: [
    [
      { id: "t-1", text: "Mức học phí tính theo tín chỉ hay theo kỳ học?", category: "tuition" },
      { id: "t-2", text: "Học bổng thủ khoa và á khoa đầu vào là bao nhiêu?", category: "tuition" },
      { id: "t-3", text: "Thời hạn nộp học phí của tân sinh viên kỳ 1?", category: "tuition" },
      { id: "t-4", text: "Các quỹ học bổng doanh nghiệp tài trợ cho sinh viên EPU?", category: "tuition" },
      { id: "t-5", text: "Hình thức thanh toán học phí qua ngân hàng hay trực tuyến?", category: "tuition" },
    ],
  ],
};

/**
 * Academic Citations matching EPU reference screenshot.
 * Clearly labeled as structured reference data for document-grounded academic answers.
 */
export const academicReferenceCitations: ChatCitation[] = [
  {
    id: "cite-qc-2023",
    title: "Quy chế đào tạo đại học (ban hành năm 2023)",
    source: "Trường Đại học Điện lực",
    chapterSection: "Chương IV — Xét và công nhận tốt nghiệp • Trang 1–3",
    documentCategory: "Quy chế",
    fileType: "pdf",
    page: "Trang 1",
    fileSize: "2.4 MB",
    issuingOrg: "Trường Đại học Điện lực",
    issuingYear: "Ban hành năm 2023",
    effectivePeriod: "Hiệu lực: 2023–nay",
    relevanceScore: 79,
    chunkId: "Đoạn #73",
    url: "/candidate/documents",
    isAllowedDestination: true,
    excerpt: `Điều 1. Điều kiện xét tốt nghiệp
Sinh viên được xét và công nhận tốt nghiệp khi đã xứng đầy đủ các điều kiện sau:
-a) Tích lũy đủ số tín chỉ và hoàn thành tất cả các học phần bắt buộc của chương trình đào tạo;
-b) Không còn học phần nào bị điểm F;
-c) Điểm trung bình tích lũy toàn khoá (CPA) đạt từ 2,00 trở lên;
-d) Có chứng chỉ Giáo dục quốc phòng — an ninh và hoàn thành các học phần Giáo dục thể chất.`,
  },
  {
    id: "cite-hd-2024",
    title: "Hướng dẫn xét tốt nghiệp năm 2024",
    source: "Trường Đại học Điện lực",
    chapterSection: "Mục 2 — Thời điểm xét tốt nghiệp • Trang 4",
    documentCategory: "Hướng dẫn",
    fileType: "docx",
    page: "Trang 4",
    fileSize: "850 KB",
    issuingOrg: "Trường Đại học Điện lực",
    issuingYear: "Ban hành năm 2024",
    effectivePeriod: "Hiệu lực: 2024–nay",
    relevanceScore: 65,
    chunkId: "Đoạn #112",
    url: "/candidate/documents",
    isAllowedDestination: true,
    excerpt: `Mục 2. Thời điểm xét tốt nghiệp và cấp bằng
Trường tổ chức xét tốt nghiệp 3 đợt mỗi năm vào tháng 3, tháng 7 và tháng 11. Sinh viên nộp đơn đề nghị xét tốt nghiệp (mẫu TN-01) kèm bản sao chứng chỉ ngoại ngữ, tin học về Phòng Đào tạo trước ngày 10 của tháng xét. Hội đồng xét tốt nghiệp họp trong tuần thứ ba của tháng xét.`,
  },
  {
    id: "cite-bm-tn01",
    title: "Biểu mẫu TN-01 – Đơn đề nghị xét tốt nghiệp",
    source: "Phòng Đào tạo - EPU",
    chapterSection: "Phụ lục 1 • Trang 1",
    documentCategory: "Biểu mẫu",
    fileType: "pdf",
    page: "Trang 1",
    fileSize: "420 KB",
    issuingOrg: "Phòng Đào tạo EPU",
    issuingYear: "Ban hành năm 2023",
    effectivePeriod: "Hiệu lực: 2023–nay",
    relevanceScore: 54,
    chunkId: "Đoạn #15",
    url: "/candidate/documents",
    isAllowedDestination: true,
    excerpt: `Mẫu đơn đề nghị xét tốt nghiệp (Mẫu TN-01) dành cho sinh viên hoàn thành chương trình đào tạo nộp về Phòng Đào tạo trước ngày 10 của tháng xét.`,
  },
];

export const academicSuggestedQuestionSets: string[][] = [
  [
    "Điều kiện tốt nghiệp đại học là gì?",
    "Cách tính điểm trung bình tích lũy?",
    "Thời điểm xét tốt nghiệp trong năm?",
    "Thủ tục xin xác nhận sinh viên?",
    "Có được bảo lưu kết quả học tập không?",
    "Quy định về học lại học phần?",
  ],
  [
    "Hồ sơ xin chuyển ngành gồm những gì?",
    "Thời gian tối đa hoàn thành khóa học?",
    "Quy định miễn học phần Giáo dục thể chất?",
    "Cách tra cứu điểm rèn luyện từng học kỳ?",
    "Điều kiện nhận học bổng khuyến khích?",
    "Thủ tục xin cấp lại thẻ sinh viên bị mất?",
  ],
];

export const initialAcademicConversations: AcademicConversation[] = [
  {
    id: "conv-1",
    title: "Điều kiện để được xét tốt nghiệp là gì?",
    messageCount: 2,
    updatedAt: "Vừa xong",
    selectedCitationId: "cite-qc-2023",
    messages: [
      {
        id: "msg-1-u",
        role: "user",
        content: "Điều kiện để được xét tốt nghiệp đại học hệ chính quy là gì?",
        timestamp: "10:24",
      },
      {
        id: "msg-1-a",
        role: "assistant",
        content: `1 Quy định xét và công nhận tốt nghiệp đại học hệ chính quy (trang 1)
Điều kiện xét tốt nghiệp: Sinh viên được xét và công nhận tốt nghiệp khi đáp ứng đầy đủ các điều kiện sau:
-a) Tích lũy đủ số tín chỉ và hoàn thành tất cả các học phần bắt buộc của chương trình đào tạo;
-b) Không còn học phần nào bị điểm F;
-c) Điểm trung bình tích lũy toàn khoá (CPA) đạt từ 2,00 trở lên theo thang điểm 4;
-d) Có chứng chỉ Giáo dục quốc phòng – an ninh và hoàn thành các học phần Giáo dục thể chất;

2 Thời điểm xét tốt nghiệp (trang 2)
Thời điểm xét tốt nghiệp và cấp bằng: Trường tổ chức xét tốt nghiệp 3 đợt mỗi năm vào tháng 3, tháng 7 và tháng 11. Sinh viên nộp đơn đề nghị xét tốt nghiệp (mẫu TN-01) kèm bản sao chứng chỉ ngoại ngữ, tin học về Phòng Đào tạo trước ngày 10 của tháng xét. Hội đồng xét tốt nghiệp họp trong tuần thứ ba của tháng xét.

3 Trường hợp chưa đủ điều kiện
Sinh viên chưa đủ điều kiện tốt nghiệp sẽ được tiếp tục đăng ký học các học phần còn thiếu trong thời gian tối đa của khóa học và phải nộp học phí theo quy định.`,
        timestamp: "10:24",
        citations: academicReferenceCitations,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-2",
    title: "Cách đăng ký học phần học kỳ mới",
    messageCount: 4,
    updatedAt: "18 phút trước",
    selectedCitationId: "cite-qc-2023",
    messages: [
      {
        id: "msg-2-u",
        role: "user",
        content: "Cách đăng ký học phần học kỳ mới trên cổng sinh viên EPU?",
        timestamp: "09:45",
      },
      {
        id: "msg-2-a",
        role: "assistant",
        content: `1 Đăng nhập cổng sinh viên
Sinh viên sử dụng tài khoản cá nhân đăng nhập hệ thống qldt.epu.edu.vn trong khung giờ quy định cho từng khóa học.

2 Đăng ký theo kế hoạch đào tạo
Chọn học phần theo lộ trình chương trình đào tạo hoặc đăng ký học lại/học cải thiện điểm theo thời khóa biểu công bố.`,
        timestamp: "09:46",
        citations: [academicReferenceCitations[0]],
      },
    ],
  },
  {
    id: "conv-3",
    title: "Thủ tục xin giấy xác nhận sinh viên",
    messageCount: 6,
    updatedAt: "1 giờ trước",
    selectedCitationId: "cite-bm-tn01",
    messages: [
      {
        id: "msg-3-u",
        role: "user",
        content: "Thủ tục xin giấy xác nhận sinh viên để vay vốn ngân hàng chính sách?",
        timestamp: "09:00",
      },
      {
        id: "msg-3-a",
        role: "assistant",
        content: `1 Nộp đơn trực tuyến
Sinh viên nộp phiếu yêu cầu cấp giấy xác nhận qua cổng một cửa điện tử hoặc trực tiếp tại Phòng Công tác sinh viên.

2 Thời gian nhận kết quả
Thời gian xử lý từ 1 - 2 ngày làm việc kể từ thời điểm nhận đủ hồ sơ hợp lệ.`,
        timestamp: "09:02",
        citations: [academicReferenceCitations[2]],
      },
    ],
  },
  {
    id: "conv-4",
    title: "Hạn nộp học phí học kỳ 1",
    messageCount: 3,
    updatedAt: "2 giờ trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
  {
    id: "conv-5",
    title: "Quy định về điểm trung bình tích lũy",
    messageCount: 8,
    updatedAt: "1 ngày trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
  {
    id: "conv-6",
    title: "Chương trình đào tạo ngành Điện",
    messageCount: 5,
    updatedAt: "1 ngày trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
  {
    id: "conv-7",
    title: "Điều kiện chuyển ngành",
    messageCount: 4,
    updatedAt: "2 ngày trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
  {
    id: "conv-8",
    title: "Cách xin bảo lưu kết quả học tập",
    messageCount: 6,
    updatedAt: "3 ngày trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
  {
    id: "conv-9",
    title: "Thủ tục nghỉ học tạm thời",
    messageCount: 3,
    updatedAt: "4 ngày trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
  {
    id: "conv-10",
    title: "Quy định rút học phần",
    messageCount: 4,
    updatedAt: "5 ngày trước",
    selectedCitationId: "cite-qc-2023",
    messages: [],
  },
];

/**
 * Related documents for candidate chat session.
 * INVARIANT: Never manufacture mock document records with fake PDF badges, sizes, or CMS links.
 * Verified documents are populated from authentic catalog data.
 */
export const chatRelatedDocuments: RelatedDocumentItem[] = [];
