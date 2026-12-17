/**
 * Sample mock data (dữ liệu minh họa) for the Admin CMS "Hoạt động sinh viên"
 * management page (/admin/cms/announcements).
 * Phase A frontend-only fixture: changes stay in local browser state until Phase B integration.
 */

export type AdminActivityStatus = "published" | "pending" | "draft" | "archived";

export type AdminActivityTopic =
  | "Hoạt động sinh viên"
  | "Tình nguyện"
  | "Đoàn - Hội"
  | "Văn hóa - Thể thao"
  | "Hướng nghiệp";

export interface AdminStudentActivity {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string[];
  /** Formatted body from the rich text editor; `content` then holds its plain paragraphs. */
  contentHtml?: string;
  topic: AdminActivityTopic;
  image: string;
  author: string;
  source: string;
  status: AdminActivityStatus;
  featured: boolean;
  publishedDate: string; // ISO YYYY-MM-DD
  displayDate: string; // DD/MM/YYYY
  updatedAt: string;
  views: number;
  /** True when the slug exists in /sinhvien/bai-viet/[slug] public mock list. */
  hasPublicRoute?: boolean;
}

export const ADMIN_ACTIVITY_TOPICS: AdminActivityTopic[] = [
  "Hoạt động sinh viên",
  "Tình nguyện",
  "Đoàn - Hội",
  "Văn hóa - Thể thao",
  "Hướng nghiệp",
];

export const ADMIN_ACTIVITY_IMAGE_PRESETS: { label: string; src: string }[] = [
  { label: "Tiết kiệm năng lượng EPU", src: "/news/spotlight_3563.jpg" },
  { label: "Ngày Quốc tế Tình nguyện 5/12", src: "/news/spotlight_3561.jpg" },
  { label: "Mang kiến thức vào cộng đồng", src: "/news/spotlight_3560.jpg" },
  { label: "Giúp bạn học tốt hơn", src: "/news/spotlight_3559.jpg" },
  { label: "Lan tỏa tinh thần tình nguyện", src: "/news/spotlight_3556.jpg" },
  { label: "Giọt hồng EPU", src: "/news/spotlight_3553.jpg" },
  { label: "Gala Chào tân sinh viên", src: "/news/activity_3551.jpg" },
  { label: "Hội nghị tập huấn", src: "/news/activity_3525.jpg" },
  { label: "Vui hội đón trăng", src: "/news/activity_3518.jpg" },
  { label: "Hành trang Tân sinh viên", src: "/news/activity_3483.jpg" },
];

export const MOCK_ADMIN_STUDENT_ACTIVITIES: AdminStudentActivity[] = [
  {
    id: "act-11",
    title: "Sinh viên EPU chung tay tiết kiệm năng lượng, lan tỏa lối sống xanh",
    slug: "sinh-vien-epu-chung-tay-tiet-kiem-nang-luong",
    excerpt:
      "Tiết kiệm năng lượng là hành động thiết thực của mỗi sinh viên EPU, góp phần bảo đảm an ninh năng lượng quốc gia, bảo vệ môi trường và hướng tới tương lai bền vững.",
    content: [
      "Một chiếc đèn còn sáng sau giờ học, một chiếc quạt vẫn quay khi phòng đã vắng người, một chiếc máy tính chưa được tắt khi không còn sử dụng. Những điều tưởng chừng nhỏ bé ấy đang âm thầm gây lãng phí năng lượng mỗi ngày.",
      "Năm 2026 đánh dấu bước tiến mới trong chính sách sử dụng năng lượng tiết kiệm và hiệu quả tại Việt Nam theo Luật số 77/2025/QH15 và Chỉ thị số 10/CT-TTg.",
      "Tắt một công tắc hôm nay – Bật một tương lai xanh ngày mai!",
    ],
    topic: "Hoạt động sinh viên",
    image: "/news/spotlight_3563.jpg",
    author: "Nguyễn Minh Anh",
    source: "Bộ phận Truyền thông - Trung tâm TT&QHDN",
    status: "published",
    featured: true,
    publishedDate: "2026-12-08",
    displayDate: "08/12/2026",
    updatedAt: "08/12/2026 09:15",
    views: 1842,
    hasPublicRoute: true,
  },
  {
    id: "act-12",
    title:
      "Sinh viên Điện lực: Lan tỏa giá trị từ những việc làm tình nguyện, hưởng ứng Ngày Quốc tế Tình nguyện 5/12/2026",
    slug: "lan-toa-gia-tri-tu-nhung-viec-lam-tinh-nguyen",
    excerpt:
      "Từ những buổi sáng sớm hỗ trợ thí sinh tại các điểm thi, những đêm thức canh nồi bánh chưng đến những giờ lắp ráp bộ đèn tình nguyện, mỗi hoạt động đều ghi dấu nhiệt tình của sinh viên EPU.",
    content: [
      "Hưởng ứng Ngày Quốc tế Tình nguyện 5/12, Đoàn Thanh niên – Hội Sinh viên Trường Đại học Điện lực tiếp tục phát động các phong trào tình nguyện gắn với thế mạnh chuyên môn của sinh viên.",
      "Các đội hình tình nguyện đã thực hiện nhiều công trình thanh niên ý nghĩa tại địa bàn Thủ đô và các tỉnh lân cận.",
    ],
    topic: "Tình nguyện",
    image: "/news/spotlight_3561.jpg",
    author: "Trần Quốc Bảo",
    source: "Đoàn Thanh niên - Hội Sinh viên EPU",
    status: "published",
    featured: true,
    publishedDate: "2026-12-07",
    displayDate: "07/12/2026",
    updatedAt: "07/12/2026 16:40",
    views: 1420,
    hasPublicRoute: true,
  },
  {
    id: "act-13",
    title: "Sinh viên Điện lực - Mang kiến thức vào những việc có ích cho cộng đồng",
    slug: "mang-kien-thuc-vao-nhung-viec-co-ich-cho-cong-dong",
    excerpt:
      "Tình nguyện bằng tri thức là một hình thức cống hiến thiết thực, thể hiện sự gắn kết giữa học tập, rèn luyện và trách nhiệm đối với xã hội.",
    content: [
      "Hưởng ứng Ngày Quốc tế Tình nguyện (05/12/2026), mỗi sinh viên Trường Đại học Điện lực phát huy kiến thức chuyên môn để hỗ trợ cộng đồng: kiểm tra điện an toàn, hướng dẫn sử dụng công nghệ và kèm cặp học tập.",
    ],
    topic: "Tình nguyện",
    image: "/news/spotlight_3560.jpg",
    author: "Lê Thu Hà",
    source: "Phòng Công tác sinh viên",
    status: "published",
    featured: false,
    publishedDate: "2026-12-04",
    displayDate: "04/12/2026",
    updatedAt: "04/12/2026 14:20",
    views: 986,
    hasPublicRoute: true,
  },
  {
    id: "act-14",
    title: "Sinh viên Điện lực - Giúp bạn học tốt hơn",
    slug: "giup-ban-hoc-tot-hon",
    excerpt:
      "Một buổi ngồi cùng bạn học, lần lượt xem lại cách làm và thử giải một bài tương tự có thể giúp sinh viên nhận ra chỗ còn vướng và tiến bộ nhanh hơn.",
    content: [
      "Mô hình nhóm học tập đồng hành tại các liên chi đoàn tiếp tục lan tỏa tinh thần sẻ chia tri thức trong giảng đường EPU.",
    ],
    topic: "Hoạt động sinh viên",
    image: "/news/spotlight_3559.jpg",
    author: "Phạm Hoàng Nam",
    source: "Hội Sinh viên EPU",
    status: "published",
    featured: false,
    publishedDate: "2026-12-03",
    displayDate: "03/12/2026",
    updatedAt: "03/12/2026 11:05",
    views: 754,
    hasPublicRoute: true,
  },
  {
    id: "act-15",
    title: "Kế hoạch tổ chức Tuần lễ Sinh hoạt công dân – Sinh viên giữa khóa năm học 2026 – 2027",
    slug: "tuan-le-sinh-hoat-cong-dan-giua-khoa-2026-2027",
    excerpt:
      "Cập nhật lịch học chuyên đề quy chế học vụ, an toàn thông tin, kỹ năng nghề nghiệp và định hướng rèn luyện cho sinh viên các khóa.",
    content: [
      "Phòng Công tác sinh viên dự kiến triển khai Tuần lễ Sinh hoạt công dân giữa khóa theo hình thức kết hợp trực tiếp tại hội trường và trực tuyến trên hệ thống E-learning.",
      "Sinh viên theo dõi lịch phân bổ theo từng khoa để tham gia đầy đủ và hoàn thành bài thu hoạch đúng hạn.",
    ],
    topic: "Đoàn - Hội",
    image: "/news/activity_3525.jpg",
    author: "Nguyễn Văn A",
    source: "Phòng Công tác sinh viên",
    status: "pending",
    featured: false,
    publishedDate: "2026-12-10",
    displayDate: "10/12/2026",
    updatedAt: "10/12/2026 08:30",
    views: 0,
  },
  {
    id: "act-16",
    title: "Những lưu ý khi tham gia Gala Chào tân sinh viên 2026 và Chung kết “TURN ON THE ENERGY”",
    slug: "nhung-luu-y-khi-tham-gia-gala-chao-tan-sinh-vien-2026",
    excerpt:
      "Gala Chào tân sinh viên 2026 & Chung kết cuộc thi nhảy đối kháng “TURN ON THE ENERGY” là sự kiện được mong chờ dành cho tân sinh viên khóa D21.",
    content: [
      "Sinh viên tham dự mang theo thẻ sinh viên, có mặt trước giờ khai mạc 30 phút và tuân thủ hướng dẫn của Ban tổ chức về khu vực chỗ ngồi, gửi xe và an ninh trật tự.",
    ],
    topic: "Văn hóa - Thể thao",
    image: "/news/activity_3551.jpg",
    author: "Đỗ Lan Phương",
    source: "Đoàn Thanh niên EPU",
    status: "published",
    featured: false,
    publishedDate: "2026-10-09",
    displayDate: "09/10/2026",
    updatedAt: "09/10/2026 15:10",
    views: 3210,
    hasPublicRoute: true,
  },
  {
    id: "act-17",
    title: "Mở đăng ký tham gia Ngày hội việc làm & Kết nối doanh nghiệp ngành Năng lượng 2027",
    slug: "ngay-hoi-viec-lam-ket-noi-doanh-nghiep-2027",
    excerpt:
      "Bản thảo thông báo mời doanh nghiệp đối tác và sinh viên năm cuối đăng ký gian hàng, phỏng vấn thử và nộp CV trực tuyến.",
    content: [
      "Trung tâm Tuyển sinh & Quan hệ doanh nghiệp phối hợp cùng các khoa chuyên môn dự kiến tổ chức Ngày hội việc làm mùa xuân với hơn 45 doanh nghiệp ngành điện, tự động hóa và CNTT.",
    ],
    topic: "Hướng nghiệp",
    image: "/news/spotlight_3556.jpg",
    author: "Vũ Đức Thịnh",
    source: "Trung tâm TT&QHDN",
    status: "draft",
    featured: false,
    publishedDate: "2026-12-11",
    displayDate: "11/12/2026",
    updatedAt: "09/12/2026 21:45",
    views: 0,
  },
  {
    id: "act-18",
    title: "Vui hội đón trăng 2026 – Khi sân trường Đại học Điện lực rộn ràng tiếng trẻ thơ",
    slug: "vui-hoi-don-trang-2026",
    excerpt:
      "Chương trình Vui hội đón trăng do Đoàn Thanh niên – Hội Sinh viên tổ chức mang đến đêm hội ấm áp cho con em cán bộ, giảng viên và các em nhỏ quanh khu vực trường.",
    content: [
      "Các tình nguyện viên sinh viên đã chuẩn bị mâm cỗ trông trăng, đèn ông sao, trò chơi dân gian và những tiết mục văn nghệ đặc sắc.",
    ],
    topic: "Văn hóa - Thể thao",
    image: "/news/activity_3518.jpg",
    author: "Trần Quốc Bảo",
    source: "Đoàn Thanh niên EPU",
    status: "published",
    featured: false,
    publishedDate: "2026-10-01",
    displayDate: "01/10/2026",
    updatedAt: "01/10/2026 20:00",
    views: 1560,
    hasPublicRoute: true,
  },
  {
    id: "act-19",
    title: "Tổng kết Chiến dịch tình nguyện Mùa hè xanh 2026",
    slug: "chien-dich-tinh-nguyen-mua-he-xanh-2026",
    excerpt:
      "Hơn 300 chiến sĩ tình nguyện đã tham gia sửa chữa điện dân dụng, xây dựng công trình thanh niên và dạy học cho trẻ em tại các địa phương.",
    content: [
      "Các đội hình đã sửa chữa, lắp đặt điện an toàn cho hơn 500 hộ dân, xây dựng 3 công trình thanh niên và tổ chức lớp học hè cho trẻ em.",
    ],
    topic: "Tình nguyện",
    image: "/news/spotlight_3561.jpg",
    author: "Lê Thu Hà",
    source: "Đoàn Thanh niên - Hội Sinh viên EPU",
    status: "archived",
    featured: false,
    publishedDate: "2026-08-25",
    displayDate: "25/08/2026",
    updatedAt: "26/08/2026 10:00",
    views: 2140,
    hasPublicRoute: true,
  },
  {
    id: "act-20",
    title: "Ngày hội hiến máu tình nguyện “Giọt hồng EPU” 2026",
    slug: "hien-mau-tinh-nguyen-giot-hong-epu-2026",
    excerpt:
      "Hơn 600 đơn vị máu đã được tiếp nhận trong ngày hội, lan tỏa tinh thần sẻ chia của sinh viên Trường Đại học Điện lực.",
    content: [
      "Chương trình phối hợp cùng Viện Huyết học – Truyền máu Trung ương, góp phần bổ sung nguồn máu cho công tác cấp cứu và điều trị.",
    ],
    topic: "Tình nguyện",
    image: "/news/spotlight_3553.jpg",
    author: "Nguyễn Minh Anh",
    source: "Hội Sinh viên EPU",
    status: "pending",
    featured: false,
    publishedDate: "2026-12-09",
    displayDate: "09/12/2026",
    updatedAt: "09/12/2026 17:15",
    views: 0,
  },
];

export function slugifyVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function formatIsoToDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
