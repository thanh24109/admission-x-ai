export interface StaffStatItem {
  id: string;
  title: string;
  value: string;
  numericValue: number;
  trendText: string;
  trendType: "positive" | "warning";
  subtitle: string;
  icon: "file" | "clock" | "chat" | "users" | "graduation";
  colorScheme: "blue" | "orange" | "emerald" | "purple" | "violet";
}

export interface ProcessingTrendPoint {
  date: string;
  uploaded: number;
  ocr: number;
  pending: number;
  published: number;
}

export interface DocumentCategoryShare {
  name: string;
  count: number;
  percentage: string;
  color: string;
}

export interface StaffPendingDoc {
  id: string;
  title: string;
  updatedAt: string;
  status: "pending" | "ocr_done" | "needs_check" | "processing";
  statusLabel: string;
  statusType: "amber" | "emerald" | "rose" | "blue";
  fileType: "pdf" | "docx";
}

export interface StaffStudentQuestion {
  id: string;
  studentName: string;
  studentInitials: string;
  avatarColor: string;
  question: string;
  priority: "high" | "medium" | "low";
  priorityLabel: string;
  priorityType: "rose" | "amber" | "emerald";
  timeAgo: string;
}

export interface StaffQuickAction {
  id: string;
  title: string;
  description: string;
  icon: "upload" | "review" | "program" | "question" | "stats" | "ai_settings";
  href: string;
}

export interface StaffActivity {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  type: "update" | "approve" | "answer" | "upload";
  color: "rose" | "emerald" | "blue" | "sky";
}

export const STAFF_STATS: StaffStatItem[] = [
  {
    id: "total_docs",
    title: "Tổng tài liệu học vụ",
    value: "124",
    numericValue: 124,
    trendText: "+14,8%",
    trendType: "positive",
    subtitle: "Đã công bố: 98 · Chờ duyệt: 12 · Khác: 14",
    icon: "file",
    colorScheme: "blue",
  },
  {
    id: "pending_docs",
    title: "Tài liệu chờ duyệt",
    value: "12",
    numericValue: 12,
    trendText: "+33,3%",
    trendType: "warning",
    subtitle: "Cần xử lý trong vòng 3 ngày",
    icon: "clock",
    colorScheme: "orange",
  },
  {
    id: "student_questions",
    title: "Câu hỏi sinh viên",
    value: "18",
    numericValue: 18,
    trendText: "+28,6%",
    trendType: "positive",
    subtitle: "Đã trả lời: 15 (83,3%)",
    icon: "chat",
    colorScheme: "emerald",
  },
  {
    id: "supported_students",
    title: "Sinh viên được hỗ trợ",
    value: "2.846",
    numericValue: 2846,
    trendText: "+12,1%",
    trendType: "positive",
    subtitle: "Trong học kỳ này",
    icon: "users",
    colorScheme: "purple",
  },
  {
    id: "training_programs",
    title: "Chương trình đào tạo",
    value: "15",
    numericValue: 15,
    trendText: "+7,1%",
    trendType: "positive",
    subtitle: "Đang triển khai",
    icon: "graduation",
    colorScheme: "violet",
  },
];

export const PROCESSING_TREND_DATA: ProcessingTrendPoint[] = [
  { date: "01/10", uploaded: 35, ocr: 26, pending: 8, published: 14 },
  { date: "05/10", uploaded: 46, ocr: 32, pending: 10, published: 20 },
  { date: "10/10", uploaded: 58, ocr: 38, pending: 15, published: 26 },
  { date: "15/10", uploaded: 76, ocr: 52, pending: 18, published: 32 },
  { date: "20/10", uploaded: 79, ocr: 54, pending: 12, published: 30 },
  { date: "25/10", uploaded: 86, ocr: 58, pending: 14, published: 38 },
  { date: "31/10", uploaded: 92, ocr: 60, pending: 12, published: 40 },
];

export const CATEGORY_DONUT_DATA: DocumentCategoryShare[] = [
  {
    name: "Quy chế, quy định",
    count: 40,
    percentage: "32,3%",
    color: "#0866D9",
  },
  {
    name: "Chương trình đào tạo",
    count: 30,
    percentage: "24,2%",
    color: "#D946EF",
  },
  {
    name: "Học phần",
    count: 23,
    percentage: "18,5%",
    color: "#F59E0B",
  },
  {
    name: "Biểu mẫu",
    count: 15,
    percentage: "12,1%",
    color: "#8B5CF6",
  },
  {
    name: "Hướng dẫn",
    count: 11,
    percentage: "8,9%",
    color: "#06B6D4",
  },
  {
    name: "Khác",
    count: 5,
    percentage: "4,0%",
    color: "#EF4444",
  },
];

export const PENDING_DOCUMENTS: StaffPendingDoc[] = [
  {
    id: "doc-1",
    title: "Quy chế đào tạo đại học (sửa đổi).pdf",
    updatedAt: "Cập nhật 12/10/2026",
    status: "pending",
    statusLabel: "Chờ duyệt",
    statusType: "amber",
    fileType: "pdf",
  },
  {
    id: "doc-2",
    title: "Hướng dẫn đăng ký học phần.docx",
    updatedAt: "Cập nhật 11/10/2026",
    status: "ocr_done",
    statusLabel: "OCR hoàn tất",
    statusType: "emerald",
    fileType: "docx",
  },
  {
    id: "doc-3",
    title: "Biểu mẫu xin bảo lưu kết quả học tập.pdf",
    updatedAt: "Cập nhật 10/10/2026",
    status: "needs_check",
    statusLabel: "Cần kiểm tra",
    statusType: "rose",
    fileType: "pdf",
  },
  {
    id: "doc-4",
    title: "Danh mục học phần tự chọn.pdf",
    updatedAt: "Cập nhật 09/10/2026",
    status: "pending",
    statusLabel: "Chờ duyệt",
    statusType: "amber",
    fileType: "pdf",
  },
];

export const STUDENT_QUESTIONS: StaffStudentQuestion[] = [
  {
    id: "q-1",
    studentName: "Lê Thị Mai",
    studentInitials: "LT",
    avatarColor: "bg-blue-600",
    question: "Em có thể đăng ký học phần ngoài chươ...",
    priority: "high",
    priorityLabel: "Ưu tiên cao",
    priorityType: "rose",
    timeAgo: "5 phút trước",
  },
  {
    id: "q-2",
    studentName: "Nguyễn Hoàng Nam",
    studentInitials: "NH",
    avatarColor: "bg-sky-500",
    question: "Thời hạn nộp đơn xin bảo lưu là khi nào ạ?",
    priority: "medium",
    priorityLabel: "Ưu tiên trung bình",
    priorityType: "amber",
    timeAgo: "32 phút trước",
  },
  {
    id: "q-3",
    studentName: "Phạm Thúy Trang",
    studentInitials: "PT",
    avatarColor: "bg-cyan-600",
    question: "Học phí học kỳ 2 đóng như thế nào?",
    priority: "low",
    priorityLabel: "Ưu tiên thấp",
    priorityType: "emerald",
    timeAgo: "1 giờ trước",
  },
  {
    id: "q-4",
    studentName: "Đặng Quốc Huy",
    studentInitials: "ĐH",
    avatarColor: "bg-blue-500",
    question: "Có thể chuyển ngành trong năm 2 không ạ?",
    priority: "medium",
    priorityLabel: "Ưu tiên trung bình",
    priorityType: "amber",
    timeAgo: "2 giờ trước",
  },
];

export const QUICK_ACTIONS: StaffQuickAction[] = [
  {
    id: "action-1",
    title: "Tải lên tài liệu",
    description: "Thêm tài liệu học vụ mới",
    icon: "upload",
    href: "/staff/documents",
  },
  {
    id: "action-2",
    title: "Kiểm duyệt tài liệu",
    description: "Xem và phê duyệt tài liệu",
    icon: "review",
    href: "/staff/documents/review",
  },
  {
    id: "action-3",
    title: "Quản lý chương trình",
    description: "Xem và cập nhật CTĐT",
    icon: "program",
    href: "/staff/programs",
  },
  {
    id: "action-4",
    title: "Xử lý câu hỏi",
    description: "Trả lời thắc mắc SV",
    icon: "question",
    href: "/staff/questions",
  },
  {
    id: "action-5",
    title: "Thống kê sử dụng",
    description: "Xem báo cáo, thống kê",
    icon: "stats",
    href: "/staff/reports",
  },
  {
    id: "action-6",
    title: "Cài đặt AI (giới hạn)",
    description: "Tùy chỉnh cấu hình chatbot",
    icon: "ai_settings",
    href: "/staff/ai-config",
  },
];

export const RECENT_ACTIVITIES: StaffActivity[] = [
  {
    id: "act-1",
    actor: "Nguyễn Văn A",
    action: "đã cập nhật tài liệu",
    target: "Hướng dẫn xét tốt nghiệp năm 2026.pdf",
    timestamp: "12/10/2026 09:24",
    type: "update",
    color: "rose",
  },
  {
    id: "act-2",
    actor: "Nguyễn Thị Thu Hà",
    action: "đã duyệt tài liệu",
    target: "Danh mục học phần học kỳ 2",
    timestamp: "12/10/2026 08:15",
    type: "approve",
    color: "emerald",
  },
  {
    id: "act-3",
    actor: "Trần Minh Đức",
    action: "đã trả lời câu hỏi sinh viên",
    target: "Về việc đăng ký học phần tự chọn",
    timestamp: "11/10/2026 16:32",
    type: "answer",
    color: "blue",
  },
  {
    id: "act-4",
    actor: "Lê Quang Huy",
    action: "đã tải lên tài liệu",
    target: "Biểu mẫu xác nhận sinh viên.docx",
    timestamp: "11/10/2026 14:20",
    type: "upload",
    color: "sky",
  },
];
