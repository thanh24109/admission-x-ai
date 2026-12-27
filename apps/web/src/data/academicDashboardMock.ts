export interface StudentProfileData {
  name: string;
  role: string;
  studentId: string;
  program: string;
  programCode: string;
  faculty: string;
  currentSemester: string;
  academicYear: string;
  enrolledCoursesCount: number;
}

export interface OverviewStatItem {
  id: string;
  title: string;
  value: string | number;
  subtext: string;
  iconName: "FileText" | "MessageSquare" | "BookOpen" | "CalendarDays";
  color: "blue" | "green" | "purple" | "orange";
  actionText: string;
  actionHref: string;
  trend?: string;
}

export interface SuggestedQuestionChip {
  id: string;
  label: string;
  question: string;
}

export interface TrainingProgramItem {
  id: string;
  name: string;
  code: string;
  faculty: string;
  query: string;
}

export interface FeaturedCourseItem {
  id: string;
  name: string;
  code: string;
  credits: number;
  query: string;
}

export interface QuickServiceItem {
  id: string;
  label: string;
  icon: "BookOpen" | "GraduationCap" | "CreditCard" | "Award" | "Calendar" | "FileCheck";
  color: "blue" | "purple" | "emerald" | "amber" | "rose" | "indigo";
  query: string;
  routeHref?: string;
}

/**
 * Mock data sinh viên và học vụ EPU (Dữ liệu minh họa hiển thị)
 */
export const studentProfileMock: StudentProfileData = {
  name: "Nguyễn Văn An",
  role: "Sinh viên",
  studentId: "21103100123",
  program: "Công nghệ kỹ thuật điện, điện tử",
  programCode: "7510301",
  faculty: "Khoa Điện",
  currentSemester: "Học kỳ 2 - Năm học 2025–2026",
  academicYear: "2025–2026",
  enrolledCoursesCount: 5,
};

/**
 * 4 Thẻ KPI thống kê tổng quan học vụ
 */
export const academicOverviewStatsMock: OverviewStatItem[] = [
  {
    id: "stat-docs",
    title: "Tài liệu học vụ",
    value: 38,
    subtext: "Quy chế, CTĐT, học phần...",
    iconName: "FileText",
    color: "blue",
    actionText: "Xem danh sách →",
    actionHref: "/candidate/documents",
  },
  {
    id: "stat-questions",
    title: "Câu hỏi đã giải đáp",
    value: 12,
    subtext: "Hội thoại học vụ",
    trend: "↑ 3 hôm nay",
    iconName: "MessageSquare",
    color: "green",
    actionText: "Xem lịch sử →",
    actionHref: "/candidate/conversations",
  },
  {
    id: "stat-program",
    title: "Chương trình đang theo học",
    value: "Công nghệ kỹ thuật điện, điện tử",
    subtext: "Mã ngành: 7510301",
    iconName: "BookOpen",
    color: "purple",
    actionText: "Xem chương trình →",
    actionHref: "/candidate/chat?q=Chương trình đào tạo ngành Công nghệ kỹ thuật điện, điện tử gồm những học phần nào?",
  },
  {
    id: "stat-schedule",
    title: "Lịch học tuần này",
    value: 5,
    subtext: "Học phần đang theo học",
    iconName: "CalendarDays",
    color: "orange",
    actionText: "Xem thời khóa biểu →",
    actionHref: "/candidate/chat?q=Thời khóa biểu và lịch học các môn trong tuần này của tôi",
  },
];

/**
 * Danh sách gợi ý câu hỏi nhanh cho thanh tìm kiếm AI Hero
 */
export const heroSuggestedQuestionsMock: SuggestedQuestionChip[] = [
  {
    id: "q-1",
    label: "Quy chế đào tạo",
    question: "Quy chế đào tạo hiện hành quy định điều kiện tốt nghiệp như thế nào?",
  },
  {
    id: "q-2",
    label: "Chương trình đào tạo",
    question: "Chương trình đào tạo ngành Công nghệ kỹ thuật điện, điện tử gồm những học phần nào?",
  },
  {
    id: "q-3",
    label: "Điều kiện tốt nghiệp",
    question: "Điều kiện để được xét công nhận tốt nghiệp đại học chính quy là gì?",
  },
  {
    id: "q-4",
    label: "Học phí học kỳ này",
    question: "Các quy định về học phí và thời hạn đóng học phí học kỳ này là gì?",
  },
  {
    id: "q-5",
    label: "Học bổng khuyến khích",
    question: "Sinh viên cần đáp ứng những điều kiện nào để được xét học bổng khuyến khích học tập?",
  },
  {
    id: "q-6",
    label: "Điều kiện dự thi",
    question: "Điều kiện để sinh viên được dự thi kết thúc học phần là gì?",
  },
];

/**
 * Chương trình đào tạo
 */
export const trainingProgramsMock: TrainingProgramItem[] = [
  {
    id: "prog-01",
    name: "Công nghệ kỹ thuật điện, điện tử",
    code: "7510301",
    faculty: "Khoa Điện",
    query: "Chi tiết khung chương trình ngành Công nghệ kỹ thuật điện, điện tử",
  },
  {
    id: "prog-02",
    name: "Công nghệ thông tin",
    code: "7480201",
    faculty: "Khoa CNTT",
    query: "Khung chương trình đào tạo ngành Công nghệ thông tin EPU gồm những môn nào?",
  },
  {
    id: "prog-03",
    name: "Quản trị kinh doanh",
    code: "7340101",
    faculty: "Khoa Kinh tế",
    query: "Chương trình đào tạo và chuẩn đầu ra ngành Quản trị kinh doanh",
  },
];

/**
 * Học phần nổi bật
 */
export const featuredCoursesMock: FeaturedCourseItem[] = [
  {
    id: "course-01",
    name: "Toán cao cấp",
    code: "MATH101",
    credits: 3,
    query: "Mô tả học phần và đề cương môn Toán cao cấp",
  },
  {
    id: "course-02",
    name: "Xác suất thống kê",
    code: "MATH102",
    credits: 3,
    query: "Mục tiêu và phương pháp đánh giá môn Xác suất thống kê",
  },
  {
    id: "course-03",
    name: "Kỹ thuật điện đại cương",
    code: "EE201",
    credits: 3,
    query: "Đề cương chi tiết học phần Kỹ thuật điện đại cương",
  },
];

/**
 * Dịch vụ nhanh học vụ (2 cột)
 */
export const quickAcademicServicesMock: QuickServiceItem[] = [
  {
    id: "srv-01",
    label: "Quy chế đào tạo",
    icon: "BookOpen",
    color: "blue",
    query: "Quy chế đào tạo hiện hành của trường Đại học Điện lực quy định những nội dung chính nào?",
  },
  {
    id: "srv-02",
    label: "Điều kiện tốt nghiệp",
    icon: "GraduationCap",
    color: "purple",
    query: "Điều kiện xét và công nhận tốt nghiệp đại học chính quy là gì?",
  },
  {
    id: "srv-03",
    label: "Học phí & tài chính",
    icon: "CreditCard",
    color: "emerald",
    query: "Mức thu học phí và các thời hạn nộp học phí học kỳ này?",
  },
  {
    id: "srv-04",
    label: "Học bổng & hỗ trợ",
    icon: "Award",
    color: "amber",
    query: "Tiêu chuẩn xét học bổng khuyến khích học tập cho sinh viên?",
  },
  {
    id: "srv-05",
    label: "Lịch học vụ",
    icon: "Calendar",
    color: "rose",
    query: "Kế hoạch năm học và lịch thi kết thúc học phần đợt này?",
  },
  {
    id: "srv-06",
    label: "Thủ tục hành chính",
    icon: "FileCheck",
    color: "indigo",
    query: "Hướng dẫn làm thủ tục xin cấp giấy chứng nhận sinh viên và bảng điểm học vụ?",
  },
];
