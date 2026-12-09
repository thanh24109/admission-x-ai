/**
 * Mock data for the "Sinh viên" section (/sinhvien), modelled on https://epu.edu.vn/sinhvien.
 * The live site only has the category "Hoạt động sinh viên"; these articles are samples for the
 * demo, not real announcements. Images reuse the files already in public/news.
 */

export type StudentPostCategorySlug = "hoatdongsinhvien" | "cauhoithuonggap";

export type StudentPostTabId = "all" | StudentPostCategorySlug;

export type StudentPostTextRun =
  | string
  | { text: string; strong?: boolean; italic?: boolean };

export type StudentPostBlock =
  | { type: "paragraph"; runs: StudentPostTextRun[] }
  | { type: "figure"; src: string; alt: string; caption?: string };

export interface StudentPost {
  id: string;
  slug: string;
  aliases?: string[];
  title: string;
  excerpt: string;
  /** Paragraphs of the article body (fallback when blocks is not provided). */
  content: string[];
  /** Rich structured article blocks (paragraphs with inline emphasis + captioned figures). */
  blocks?: StudentPostBlock[];
  category: string;
  categorySlug: StudentPostCategorySlug;
  image: string;
  author: string;
  /** Attribution line shown at the bottom right of the article. */
  source?: string;
  /** ISO date, used for sorting. */
  date: string;
  /** dd/mm/yyyy, as shown on the page. */
  displayDate: string;
}

export const STUDENT_POST_TABS: { id: StudentPostTabId; label: string; href: string }[] = [
  { id: "all", label: "Tất cả", href: "/sinhvien" },
  { id: "hoatdongsinhvien", label: "Hoạt động sinh viên", href: "/sinhvien/hoatdongsinhvien" },
  // No articles yet: the tab shows the empty state, as on epu.edu.vn.
  { id: "cauhoithuonggap", label: "Câu hỏi thường gặp", href: "/sinhvien/cauhoithuonggap" },
];

const CATEGORY = "Hoạt động sinh viên";
const AUTHOR = "Trường Đại học Điện lực";

export const STUDENT_POSTS: StudentPost[] = [
  {
    id: "sv-11",
    slug: "sinh-vien-epu-chung-tay-tiet-kiem-nang-luong",
    aliases: ["sinh-vien-epu-tat-mot-cong-tac-bat-mot-tuong-lai-xanh-hwfPB"],
    title: "Sinh viên EPU chung tay tiết kiệm năng lượng, lan tỏa lối sống xanh",
    excerpt:
      "Tiết kiệm năng lượng là hành động thiết thực của mỗi sinh viên EPU, góp phần bảo đảm an ninh năng lượng quốc gia, bảo vệ môi trường và hướng tới tương lai bền vững.",
    content: [
      "Một chiếc đèn còn sáng sau giờ học, một chiếc quạt vẫn quay khi phòng đã vắng người, một chiếc máy tính chưa được tắt khi không còn sử dụng. Những điều tưởng chừng nhỏ bé ấy đang âm thầm gây lãng phí năng lượng mỗi ngày.",
      "Năm 2026 đánh dấu bước tiến mới trong chính sách sử dụng năng lượng tiết kiệm và hiệu quả tại Việt Nam. Luật số 77/2025/QH15 sửa đổi, bổ sung một số điều của Luật Sử dụng năng lượng tiết kiệm và hiệu quả chính thức có hiệu lực từ ngày 01/01/2026.",
      "Từ giảng đường đến phòng trọ, hãy để mỗi sinh viên EPU trở thành một đại sứ tiết kiệm năng lượng, góp phần hiện thực hóa thông điệp “Tiết kiệm năng lượng - Thịnh vượng tương lai”.",
    ],
    blocks: [
      {
        type: "paragraph",
        runs: [
          "Một chiếc đèn còn sáng sau giờ học, một chiếc quạt vẫn quay khi phòng đã vắng người, một chiếc máy tính chưa được tắt khi không còn sử dụng. Những điều tưởng chừng nhỏ bé ấy đang âm thầm gây lãng phí năng lượng mỗi ngày.",
        ],
      },
      {
        type: "paragraph",
        runs: [
          "Năm 2026 đánh dấu bước tiến mới trong chính sách sử dụng năng lượng tiết kiệm và hiệu quả tại Việt Nam. Luật số 77/2025/QH15 sửa đổi, bổ sung một số điều của Luật Sử dụng năng lượng tiết kiệm và hiệu quả chính thức có hiệu lực từ ngày 01/01/2026. Đặc biệt, tại Chỉ thị số 10/CT-TTg ngày 30/3/2026, Thủ tướng Chính phủ đặt mục tiêu phấn đấu tiết kiệm tối thiểu 3% tổng điện năng tiêu thụ toàn quốc trong năm 2026. Tiết kiệm năng lượng đang trở thành một giải pháp quan trọng nhằm giảm áp lực cung ứng điện, bảo đảm an ninh năng lượng và thúc đẩy chuyển dịch xanh.",
        ],
      },
      {
        type: "paragraph",
        runs: [{ text: "Sinh viên EPU có thể đóng góp gì vào mục tiêu đó?", strong: true }],
      },
      {
        type: "paragraph",
        runs: [
          "Hãy thử một phép tính đơn giản: Nếu 1.000 sinh viên cùng tiết kiệm 0,1 kWh điện mỗi ngày, sau một năm, tổng lượng điện tiết kiệm được sẽ đạt 36.500 kWh. Những hành động nhỏ, khi được duy trì thường xuyên và nhân rộng trong cộng đồng, có thể tạo nên giá trị lớn. ",
          { text: "(Số liệu minh họa giả định).", italic: true },
        ],
      },
      {
        type: "figure",
        src: "/news/energy_saving_1.jpg",
        alt: "Sinh viên EPU chung tay tiết kiệm năng lượng, lan tỏa lối sống xanh",
        caption: "Ảnh minh họa.",
      },
      { type: "paragraph", runs: ["Mỗi sinh viên có thể bắt đầu ngay hôm nay:"] },
      {
        type: "paragraph",
        runs: ["Tắt đèn, quạt, điều hòa và các thiết bị điện không cần thiết khi rời phòng học."],
      },
      { type: "paragraph", runs: ["Tận dụng ánh sáng và thông gió tự nhiên."] },
      {
        type: "paragraph",
        runs: ["Ưu tiên sử dụng thiết bị có hiệu suất năng lượng cao, quan tâm đến nhãn năng lượng khi mua sắm."],
      },
      {
        type: "paragraph",
        runs: ["Lựa chọn phương tiện giao thông công cộng, đi bộ hoặc xe đạp khi phù hợp."],
      },
      {
        type: "paragraph",
        runs: ["Chủ động chia sẻ kiến thức, đề xuất sáng kiến tiết kiệm năng lượng với bạn bè và cộng đồng."],
      },
      {
        type: "figure",
        src: "/news/energy_saving_2.jpg",
        alt: "Sinh viên Trường Đại học Điện lực tắt thiết bị điện sau giờ học",
        caption: "Sinh viên Trường Đại học Điện lực tắt thiết bị điện sau giờ học.",
      },
      {
        type: "figure",
        src: "/news/energy_saving_3.jpg",
        alt: "Tận dụng ánh sáng tự nhiên trong các hoạt động học tập tại Nhà trường",
        caption: "Tận dụng ánh sáng tự nhiên trong các hoạt động học tập tại Nhà trường.",
      },
      {
        type: "paragraph",
        runs: [
          "Với sinh viên Trường Đại học Điện lực, tiết kiệm năng lượng còn là cơ hội đưa tri thức chuyên môn vào thực tiễn. Thành tích giải Ba tại Cuộc thi “Tìm hiểu pháp luật về sử dụng năng lượng tiết kiệm và hiệu quả” năm 2026 là minh chứng cho tinh thần học hỏi, sáng tạo và trách nhiệm của sinh viên EPU đối với lĩnh vực năng lượng.",
        ],
      },
      {
        type: "figure",
        src: "/news/energy_saving_4.jpg",
        alt: "Sinh viên EPU tại Cuộc thi tìm hiểu pháp luật về sử dụng năng lượng tiết kiệm và hiệu quả năm 2026",
        caption:
          "Sinh viên EPU khẳng định bản lĩnh, tri thức tại Cuộc thi tìm hiểu pháp luật về sử dụng năng lượng tiết kiệm và hiệu quả năm 2026.",
      },
      {
        type: "paragraph",
        runs: [
          "Từ giảng đường đến phòng trọ, từ kiến thức chuyên môn đến những lựa chọn trong sinh hoạt hằng ngày, hãy để mỗi sinh viên EPU trở thành một đại sứ tiết kiệm năng lượng, góp phần hiện thực hóa thông điệp “Tiết kiệm năng lượng - Thịnh vượng tương lai”.",
        ],
      },
      {
        type: "paragraph",
        runs: [{ text: "Tắt một công tắc hôm nay – Bật một tương lai xanh ngày mai!", strong: true }],
      },
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3563.jpg",
    author: AUTHOR,
    source: "Bộ phận Truyền thông - Trung tâm TT&QHDN",
    date: "2026-12-08",
    displayDate: "08/12/2026",
  },
  {
    id: "sv-12",
    slug: "lan-toa-gia-tri-tu-nhung-viec-lam-tinh-nguyen",
    title:
      "Sinh viên Điện lực: Lan tỏa giá trị từ những việc làm tình nguyện, hưởng ứng Ngày Quốc tế Tình nguyện 5/12/2026",
    excerpt:
      "Từ những buổi sáng sớm hỗ trợ thí sinh tại các điểm thi, những đêm thức canh nồi bánh chưng để chuẩn bị quà Tết đến những giờ miệt mài lắp ráp, kiểm tra từng bộ đèn trước khi đưa vào sử dụng, mỗi hoạt động đều ghi dấu sự nhiệt tình và trách nhiệm của sinh viên tình nguyện.",
    content: [
      "Từ những buổi sáng sớm hỗ trợ thí sinh tại các điểm thi, những đêm thức canh nồi bánh chưng để chuẩn bị quà Tết đến những giờ miệt mài lắp ráp, kiểm tra từng bộ đèn trước khi đưa vào sử dụng, mỗi hoạt động đều ghi dấu sự nhiệt tình và trách nhiệm của sinh viên tình nguyện.",
      "Hưởng ứng Ngày Quốc tế Tình nguyện 5/12, Đoàn Thanh niên – Hội Sinh viên Trường tiếp tục phát động các phong trào tình nguyện gắn với thế mạnh chuyên môn của sinh viên.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3561.jpg",
    author: AUTHOR,
    date: "2026-12-07",
    displayDate: "07/12/2026",
  },
  {
    id: "sv-13",
    slug: "mang-kien-thuc-vao-nhung-viec-co-ich-cho-cong-dong",
    title: "Sinh viên Điện lực - Mang kiến thức vào những việc có ích cho cộng đồng",
    excerpt:
      "Tình nguyện bằng tri thức là một hình thức cống hiến thiết thực, thể hiện sự gắn kết giữa học tập, rèn luyện và trách nhiệm đối với xã hội. Hưởng ứng Ngày Quốc tế Tình nguyện (05/12/2026), mỗi sinh viên Trường Đại học Điện lực hãy phát huy kiến thức chuyên môn, kỹ năng của mình.",
    content: [
      "Tình nguyện bằng tri thức là một hình thức cống hiến thiết thực, thể hiện sự gắn kết giữa học tập, rèn luyện và trách nhiệm đối với xã hội.",
      "Hưởng ứng Ngày Quốc tế Tình nguyện (05/12/2026), mỗi sinh viên Trường Đại học Điện lực hãy phát huy kiến thức chuyên môn, kỹ năng của mình để hỗ trợ cộng đồng: sửa chữa điện an toàn, hướng dẫn sử dụng công nghệ, kèm cặp học tập cho các em nhỏ.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3560.jpg",
    author: AUTHOR,
    date: "2026-12-04",
    displayDate: "04/12/2026",
  },
  {
    id: "sv-14",
    slug: "giup-ban-hoc-tot-hon",
    title: "Sinh viên Điện lực - Giúp bạn học tốt hơn",
    excerpt:
      "Có khi đọc lại bài giảng vài lần, bạn vẫn chưa hiểu vì sao mình sai ở một bước. Một buổi ngồi cùng bạn học, lần lượt xem lại cách làm và thử giải một bài tương tự có thể giúp bạn nhận ra chỗ mình còn vướng.",
    content: [
      "Có khi đọc lại bài giảng vài lần, bạn vẫn chưa hiểu vì sao mình sai ở một bước. Một buổi ngồi cùng bạn học, lần lượt xem lại cách làm và thử giải một bài tương tự có thể giúp bạn nhận ra chỗ mình còn vướng.",
      "Đôi khi, việc có ích nhất mà chúng ta có thể làm trong ngày chỉ là dành chút thời gian giúp một người bạn học tốt hơn: cùng ôn bài, hướng dẫn tìm tài liệu, chia sẻ kinh nghiệm học tập.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3559.jpg",
    author: AUTHOR,
    date: "2026-12-03",
    displayDate: "03/12/2026",
  },
  {
    id: "sv-15",
    slug: "lan-toa-tinh-than-tinh-nguyen-tu-nhung-viec-gan-gui",
    title: "Sinh viên Điện lực - Lan tỏa tinh thần tình nguyện từ những việc gần gũi",
    excerpt:
      "Sau buổi học, bạn có thể dành ít phút cùng một người bạn xem lại phần bài tập còn vướng. Ở khu trọ, bạn có thể làm một tờ hướng dẫn ngắn về cách sử dụng điện tiết kiệm để chia sẻ với những người sống cùng.",
    content: [
      "Sau buổi học, bạn có thể dành ít phút cùng một người bạn xem lại phần bài tập còn vướng. Ở khu trọ, bạn có thể làm một tờ hướng dẫn ngắn về cách sử dụng điện tiết kiệm để chia sẻ với những người sống cùng.",
      "Khi dành thời gian và vận dụng điều mình đã học để đáp ứng một nhu cầu cụ thể của người bên cạnh, đó cũng là tình nguyện.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3556.jpg",
    author: AUTHOR,
    date: "2026-12-03",
    displayDate: "03/12/2026",
  },
  {
    id: "sv-01",
    slug: "nhung-luu-y-khi-tham-gia-gala-chao-tan-sinh-vien-2026",
    title: "Những lưu ý khi tham gia Gala Chào tân sinh viên 2026 và Chung kết “TURN ON THE ENERGY”",
    excerpt:
      "Gala Chào tân sinh viên 2026 & Chung kết cuộc thi nhảy đối kháng “TURN ON THE ENERGY” là sự kiện được mong chờ dành cho sinh viên, đặc biệt là các tân sinh viên khóa D21.",
    content: [
      "Gala Chào tân sinh viên 2026 & Chung kết cuộc thi nhảy đối kháng “TURN ON THE ENERGY” là sự kiện được mong chờ dành cho sinh viên, đặc biệt là các tân sinh viên khóa D21.",
      "Chương trình không chỉ mang đến không gian âm nhạc, nghệ thuật sôi động mà còn là dịp để sinh viên gặp gỡ, giao lưu và cùng tạo nên những dấu ấn đáng nhớ trong những ngày đầu của hành trình đại học.",
      "Sinh viên tham dự mang theo thẻ sinh viên, có mặt trước giờ khai mạc 30 phút và tuân thủ hướng dẫn của Ban tổ chức về khu vực chỗ ngồi, gửi xe và an ninh trật tự.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/activity_3551.jpg",
    author: AUTHOR,
    date: "2026-10-09",
    displayDate: "09/10/2026",
  },
  {
    id: "sv-02",
    slug: "hoi-nghi-tap-huan-cong-tac-tuyen-truyen-mieng",
    title: "Hội nghị tập huấn công tác tuyên truyền miệng, hoạt động báo cáo viên, tuyên truyền viên",
    excerpt:
      "Chiều 02/10/2026, Ban Tuyên giáo Thành ủy Hà Nội tổ chức Hội nghị tập huấn công tác tuyên truyền miệng theo hình thức trực tiếp kết hợp trực tuyến.",
    content: [
      "Chiều 02/10/2026, Ban Tuyên giáo Thành ủy Hà Nội tổ chức Hội nghị tập huấn công tác tuyên truyền miệng, công tác dư luận xã hội kết hợp Hội nghị Báo cáo viên Thành phố tháng 10/2026.",
      "Hội nghị được tổ chức theo hình thức trực tiếp kết hợp trực tuyến từ điểm cầu Thành ủy đến các điểm cầu cơ sở, trong đó có điểm cầu Trường Đại học Điện lực.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/activity_3525.jpg",
    author: AUTHOR,
    date: "2026-10-03",
    displayDate: "03/10/2026",
  },
  {
    id: "sv-03",
    slug: "vui-hoi-don-trang-2026",
    title: "Vui hội đón trăng 2026 – Khi sân trường Đại học Điện lực rộn ràng tiếng trẻ thơ",
    excerpt:
      "Chương trình Vui hội đón trăng do Đoàn Thanh niên – Hội Sinh viên tổ chức mang đến đêm hội ấm áp cho con em cán bộ, giảng viên và các em nhỏ quanh khu vực trường.",
    content: [
      "Chương trình Vui hội đón trăng 2026 do Đoàn Thanh niên – Hội Sinh viên Trường tổ chức đã mang đến một đêm hội ấm áp cho con em cán bộ, giảng viên và các em nhỏ quanh khu vực trường.",
      "Các tình nguyện viên sinh viên đã chuẩn bị mâm cỗ trông trăng, đèn ông sao, trò chơi dân gian và những tiết mục văn nghệ đặc sắc.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/activity_3518.jpg",
    author: AUTHOR,
    date: "2026-10-01",
    displayDate: "01/10/2026",
  },
  {
    id: "sv-04",
    slug: "khoi-dau-hanh-trinh-moi-tai-khoa-quan-tri-kinh-doanh",
    title: "Khởi đầu hành trình mới tại Khoa Quản trị kinh doanh",
    excerpt:
      "Chiều 13/9/2026, Khoa Quản trị kinh doanh tổ chức chương trình “Hành trang Tân sinh viên D21” giúp tân sinh viên làm quen với ngành học và môi trường mới.",
    content: [
      "Chiều 13/9/2026, Khoa Quản trị kinh doanh tổ chức chương trình “Hành trang Tân sinh viên D21” nhằm giúp các tân sinh viên có thêm những thông tin cần thiết về ngành học, chương trình đào tạo và phương pháp học tập.",
      "Tại chương trình, tân sinh viên được giới thiệu về hoạt động sinh viên, định hướng nghề nghiệp và các nguồn lực hỗ trợ trong quá trình học tập tại Trường.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/activity_3483.jpg",
    author: AUTHOR,
    date: "2026-09-15",
    displayDate: "15/09/2026",
  },
  {
    id: "sv-05",
    slug: "le-khai-giang-nam-hoc-2026-2027",
    title: "Sinh viên khóa D21 hân hoan trong Lễ khai giảng năm học 2026 – 2027",
    excerpt:
      "Lễ khai giảng năm học mới diễn ra trang trọng tại Cơ sở 1, chào đón hơn 4.000 tân sinh viên khóa D21 chính thức gia nhập mái nhà EPU.",
    content: [
      "Lễ khai giảng năm học 2026 – 2027 diễn ra trang trọng tại Cơ sở 1, chào đón hơn 4.000 tân sinh viên khóa D21 chính thức gia nhập mái nhà Trường Đại học Điện lực.",
      "Tại buổi lễ, Nhà trường đã trao học bổng cho các tân sinh viên có kết quả tuyển sinh xuất sắc và phát động phong trào thi đua học tập năm học mới.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3563.jpg",
    author: AUTHOR,
    date: "2026-09-08",
    displayDate: "08/09/2026",
  },
  {
    id: "sv-06",
    slug: "chien-dich-tinh-nguyen-mua-he-xanh-2026",
    title: "Tổng kết Chiến dịch tình nguyện Mùa hè xanh 2026",
    excerpt:
      "Hơn 300 chiến sĩ tình nguyện đã tham gia sửa chữa điện dân dụng, xây dựng công trình thanh niên và dạy học cho trẻ em tại các địa phương.",
    content: [
      "Chiến dịch tình nguyện Mùa hè xanh 2026 đã khép lại với hơn 300 chiến sĩ tình nguyện tham gia tại 6 địa bàn trên cả nước.",
      "Các đội hình đã sửa chữa, lắp đặt điện an toàn cho hơn 500 hộ dân, xây dựng 3 công trình thanh niên và tổ chức lớp học hè cho trẻ em.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3561.jpg",
    author: AUTHOR,
    date: "2026-08-25",
    displayDate: "25/08/2026",
  },
  {
    id: "sv-07",
    slug: "cuoc-thi-y-tuong-khoi-nghiep-epu-startup-2026",
    title: "Chung kết cuộc thi Ý tưởng khởi nghiệp EPU Startup 2026",
    excerpt:
      "12 đội thi xuất sắc nhất đã trình bày ý tưởng về năng lượng tái tạo, chuyển đổi số và kinh tế xanh trước hội đồng giám khảo là các doanh nhân.",
    content: [
      "Vòng chung kết cuộc thi Ý tưởng khởi nghiệp EPU Startup 2026 quy tụ 12 đội thi xuất sắc nhất sau vòng sơ khảo.",
      "Các ý tưởng tập trung vào năng lượng tái tạo, chuyển đổi số và kinh tế xanh, được hội đồng giám khảo đánh giá cao về tính ứng dụng.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3560.jpg",
    author: AUTHOR,
    date: "2026-06-20",
    displayDate: "20/06/2026",
  },
  {
    id: "sv-08",
    slug: "giai-bong-da-sinh-vien-epu-cup-2026",
    title: "Khai mạc Giải bóng đá sinh viên EPU Cup 2026",
    excerpt:
      "24 đội bóng đến từ các khoa tranh tài trong hơn một tháng, hướng tới phong trào rèn luyện thể chất trong sinh viên.",
    content: [
      "Giải bóng đá sinh viên EPU Cup 2026 chính thức khai mạc với sự tham gia của 24 đội bóng đến từ các khoa trong Trường.",
      "Giải đấu kéo dài hơn một tháng, góp phần đẩy mạnh phong trào rèn luyện thể chất và tăng cường giao lưu giữa sinh viên các khoa.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3559.jpg",
    author: AUTHOR,
    date: "2026-05-12",
    displayDate: "12/05/2026",
  },
  {
    id: "sv-09",
    slug: "ngay-hoi-viec-lam-epu-2026",
    title: "Ngày hội việc làm EPU 2026 kết nối sinh viên với hơn 50 doanh nghiệp",
    excerpt:
      "Hàng nghìn vị trí thực tập và việc làm trong lĩnh vực điện lực, năng lượng, công nghệ thông tin được giới thiệu tới sinh viên năm cuối.",
    content: [
      "Ngày hội việc làm EPU 2026 thu hút hơn 50 doanh nghiệp trong lĩnh vực điện lực, năng lượng và công nghệ thông tin.",
      "Sinh viên được phỏng vấn trực tiếp, tư vấn hồ sơ xin việc và tìm hiểu cơ hội thực tập tại các đơn vị đối tác của Nhà trường.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3556.jpg",
    author: AUTHOR,
    date: "2026-04-18",
    displayDate: "18/04/2026",
  },
  {
    id: "sv-10",
    slug: "hien-mau-tinh-nguyen-giot-hong-epu-2026",
    title: "Ngày hội hiến máu tình nguyện “Giọt hồng EPU” 2026",
    excerpt:
      "Hơn 600 đơn vị máu đã được tiếp nhận trong ngày hội, lan tỏa tinh thần sẻ chia của sinh viên Trường Đại học Điện lực.",
    content: [
      "Ngày hội hiến máu tình nguyện “Giọt hồng EPU” 2026 đã tiếp nhận hơn 600 đơn vị máu từ sinh viên, giảng viên và cán bộ Nhà trường.",
      "Chương trình phối hợp cùng Viện Huyết học – Truyền máu Trung ương, góp phần bổ sung nguồn máu cho công tác cấp cứu và điều trị.",
    ],
    category: CATEGORY,
    categorySlug: "hoatdongsinhvien",
    image: "/news/spotlight_3553.jpg",
    author: AUTHOR,
    date: "2026-03-26",
    displayDate: "26/03/2026",
  },
];

export function getStudentPosts(tab: StudentPostTabId): StudentPost[] {
  const posts = tab === "all" ? STUDENT_POSTS : STUDENT_POSTS.filter((p) => p.categorySlug === tab);
  return [...posts].sort((a, b) => b.date.localeCompare(a.date));
}

export function getStudentPostBySlug(slug: string): StudentPost | undefined {
  return STUDENT_POSTS.find((post) => post.slug === slug || post.aliases?.includes(slug));
}
