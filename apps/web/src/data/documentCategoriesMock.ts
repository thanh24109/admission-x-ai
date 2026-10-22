import { DocumentCategory, CategoryColor } from "@/types/documentCategory";

/**
 * 7 Danh mục tài liệu học vụ minh họa theo đặc tả thiết kế EPU
 */
export const INITIAL_DOCUMENT_CATEGORIES: DocumentCategory[] = [
  {
    id: "cat-01",
    name: "Quy chế đào tạo",
    slug: "quy-che-dao-tao",
    description:
      "Quy chế đào tạo theo hệ thống tín chỉ, đăng ký học phần, đánh giá học tập, buộc thôi học...",
    documentCount: 12,
    createdAt: "2023-09-01",
  },
  {
    id: "cat-02",
    name: "Học phí & học bổng",
    slug: "hoc-phi-hoc-bong",
    description:
      "Mức thu học phí, thời hạn nộp, miễn giảm, học bổng khuyến khích học tập...",
    documentCount: 8,
    createdAt: "2023-09-01",
  },
  {
    id: "cat-03",
    name: "Lịch học & thi",
    slug: "lich-hoc-thi",
    description:
      "Kế hoạch năm học, lịch học, lịch thi, hoãn thi, thi lại, phúc khảo...",
    documentCount: 6,
    createdAt: "2023-09-01",
  },
  {
    id: "cat-04",
    name: "Thủ tục hành chính",
    slug: "thu-tuc-hanh-chinh",
    description:
      "Giấy xác nhận, bảo lưu, chuyển ngành, cấp lại thẻ, bảng điểm...",
    documentCount: 9,
    createdAt: "2023-09-01",
  },
  {
    id: "cat-05",
    name: "Tốt nghiệp",
    slug: "tot-nghiep",
    description:
      "Điều kiện xét tốt nghiệp, chuẩn đầu ra, khóa luận, cấp bằng...",
    documentCount: 7,
    createdAt: "2023-09-01",
  },
  {
    id: "cat-06",
    name: "Rèn luyện & khen thưởng",
    slug: "ren-luyen-khen-thuong",
    description:
      "Đánh giá điểm rèn luyện, khen thưởng, kỷ luật sinh viên...",
    documentCount: 4,
    createdAt: "2023-09-01",
  },
  {
    id: "cat-07",
    name: "Khác",
    slug: "khac",
    description: "Các tài liệu học vụ khác.",
    documentCount: 3,
    createdAt: "2023-09-01",
  },
];

/**
 * Định nghĩa bảng màu trực quan cho icon container
 */
export const CATEGORY_COLOR_CONFIG: Record<
  string,
  {
    name: string;
    bg: string;
    text: string;
    border: string;
    hex: string;
    badgeBg: string;
  }
> = {
  orange: {
    name: "Cam",
    bg: "bg-orange-50 dark:bg-orange-950/40",
    text: "text-orange-600 dark:text-orange-400",
    border: "border-orange-200 dark:border-orange-800/40",
    hex: "#F97316",
    badgeBg: "bg-orange-500",
  },
  purple: {
    name: "Tím",
    bg: "bg-purple-50 dark:bg-purple-950/40",
    text: "text-purple-600 dark:text-purple-400",
    border: "border-purple-200 dark:border-purple-800/40",
    hex: "#9333EA",
    badgeBg: "bg-purple-500",
  },
  red: {
    name: "Đỏ",
    bg: "bg-red-50 dark:bg-red-950/40",
    text: "text-red-600 dark:text-red-400",
    border: "border-red-200 dark:border-red-800/40",
    hex: "#EF4444",
    badgeBg: "bg-red-500",
  },
  green: {
    name: "Xanh lá",
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-800/40",
    hex: "#10B981",
    badgeBg: "bg-emerald-500",
  },
  blue: {
    name: "Xanh dương",
    bg: "bg-blue-50 dark:bg-blue-950/40",
    text: "text-blue-600 dark:text-blue-400",
    border: "border-blue-200 dark:border-blue-800/40",
    hex: "#3B82F6",
    badgeBg: "bg-blue-500",
  },
  amber: {
    name: "Vàng cam",
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-600 dark:text-amber-400",
    border: "border-amber-200 dark:border-amber-800/40",
    hex: "#F59E0B",
    badgeBg: "bg-amber-500",
  },
  gray: {
    name: "Xám",
    bg: "bg-slate-100 dark:bg-slate-800/60",
    text: "text-slate-600 dark:text-slate-400",
    border: "border-slate-200 dark:border-slate-700",
    hex: "#64748B",
    badgeBg: "bg-slate-500",
  },
};

/**
 * Danh sách icon khả dụng để người dùng chọn
 */
export const AVAILABLE_ICONS = [
  { id: "BookOpen", label: "Sách / Quy chế" },
  { id: "GraduationCap", label: "Mũ cử nhân / Học phí" },
  { id: "CalendarDays", label: "Lịch học / Lịch thi" },
  { id: "FileText", label: "Văn bản / Thủ tục" },
  { id: "Award", label: "Huy hiệu / Tốt nghiệp" },
  { id: "Star", label: "Ngôi sao / Khen thưởng" },
  { id: "MoreHorizontal", label: "Dấu ba chấm / Khác" },
  { id: "Bookmark", label: "Thẻ ghi nhớ" },
  { id: "ShieldCheck", label: "Bảo mật / Kiểm tra" },
  { id: "Layers", label: "Phân tầng / Khối" },
  { id: "Compass", label: "La bàn / Định hướng" },
  { id: "HelpCircle", label: "Hỏi đáp / Trợ giúp" },
];

/**
 * Chuyển đổi chuỗi tiếng Việt có dấu thành chuỗi không dấu
 */
export function removeVietnameseAccents(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/**
 * Tự động tạo slug thân thiện với SEO từ tiếng Việt
 * Ví dụ: "Quy chế đào tạo" -> "quy-che-dao-tao"
 */
export function slugifyVietnamese(text: string): string {
  if (!text) return "";
  const noAccents = removeVietnameseAccents(text).toLowerCase();
  return noAccents
    .replace(/[^a-z0-9\s-]/g, "") // Xóa ký tự đặc biệt
    .trim()
    .replace(/[\s_]+/g, "-") // Thay khoảng trắng và gạch dưới bằng gạch nối
    .replace(/-+/g, "-") // Xóa gạch nối lặp lại
    .replace(/^-+|-+$/g, ""); // Xóa gạch nối ở đầu và cuối
}
