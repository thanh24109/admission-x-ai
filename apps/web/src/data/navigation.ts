export interface NavSubItem {
  id?: string;
  name: string;
  nameEn?: string;
  href?: string;
  slug?: string;
  type?: string;
  children?: NavSubItem[];
}

export interface NavItem {
  id?: string;
  name: string;
  nameEn?: string;
  href?: string;
  slug?: string;
  icon?: string;
  type?: string;
  children?: NavSubItem[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    name: "Trang chủ",
    nameEn: "Home",
    href: "/",
    icon: "home"
  },
  {
    id: "about",
    name: "Giới thiệu",
    nameEn: "About",
    slug: "/gioithieu",
    type: "page",
    children: [
      {
        id: "overview",
        name: "Tổng quan",
        nameEn: "Overview",
        type: "page",
        slug: "/tongquan",
        children: [
          {
            id: "history-tradition",
            name: "Lịch sử - Truyền thống",
            nameEn: "History & Tradition",
            type: "page",
            slug: "/lich-su-truyen-thong",
            href: "/page/lich-su-truyen-thong"
          },
          {
            id: "vision-mission",
            name: "Tầm nhìn - Sứ mệnh",
            nameEn: "Vision & Mission",
            type: "page",
            slug: "/tam-nhin-su-menh",
            href: "/page/tam-nhin-su-menh"
          },
          {
            id: "educational-philosophy",
            name: "Triết lý giáo dục",
            nameEn: "Educational Philosophy",
            type: "page",
            slug: "/triet-ly-giao-duc",
            href: "/page/triet-ly-giao-duc"
          },
          {
            id: "development-strategy",
            name: "Chiến lược phát triển",
            nameEn: "Development Strategy",
            type: "page",
            slug: "/chien-luoc-phat-trien",
            href: "/page/chien-luoc-phat-trien"
          },
          {
            id: "degree-samples",
            name: "Mẫu bằng cấp, chứng chỉ",
            nameEn: "Degree & Certificate Samples",
            type: "page",
            slug: "/mau-bang-cap-chung-chi",
            href: "/page/mau-bang-cap-chung-chi"
          },
          {
            id: "brand-identity",
            name: "Bộ nhận diện thương hiệu",
            nameEn: "Brand Identity",
            type: "page",
            slug: "/bo-nhan-dien-thuong-hieu",
            href: "/page/bo-nhan-dien-thuong-hieu"
          }
        ],
        href: "/page/tongquan"
      },
      {
        id: "organization-structure",
        name: "Cơ cấu tổ chức",
        nameEn: "Organizational Structure",
        type: "page",
        slug: "/cocautochuc",
        children: [
          {
            id: "party-committee",
            name: "BCH Đảng bộ",
            nameEn: "Party Executive Committee",
            type: "page",
            slug: "/bch-dang-bo",
            href: "/page/bch-dang-bo"
          },
          {
            id: "board-of-management",
            name: "Ban giám hiệu",
            nameEn: "Board of Management",
            type: "page",
            slug: "/ban-giam-hieu",
            href: "/page/ban-giam-hieu"
          },
          {
            id: "academic-council",
            name: "Hội đồng Khoa học Đào tạo",
            nameEn: "Academic & Training Council",
            type: "page",
            slug: "/hoi-dong-khoa-hoc-dao-tao",
            href: "/page/hoi-dong-khoa-hoc-dao-tao"
          },
          {
            id: "departments-units",
            name: "Các đơn vị",
            nameEn: "Departments & Divisions",
            type: "page",
            slug: "/cac-don-vi",
            href: "/page/cac-don-vi"
          }
        ],
        href: "/page/cocautochuc"
      },
      {
        id: "public-information",
        name: "Thông tin công khai",
        nameEn: "Public Information",
        type: "post-list",
        slug: "/thongtincongkhai",
        children: [
          {
            id: "annual-report",
            name: "Báo cáo thường niên",
            nameEn: "Annual Report",
            type: "post-list",
            slug: "/thongtincongkhai/baocaothuongnien",
            href: "/thongtincongkhai/baocaothuongnien"
          },
          {
            id: "budget-public",
            name: "Công khai ngân sách",
            nameEn: "Budget Transparency",
            type: "post-list",
            slug: "/thongtincongkhai/congkhaingansach",
            href: "/thongtincongkhai/congkhaingansach"
          }
        ],
        href: "/thongtincongkhai"
      }
    ],
    href: "/page/gioithieu"
  },
  {
    id: "news",
    name: "Tin tức",
    nameEn: "News",
    href: "/tintuc/all",
    type: "post-list",
    children: [
      {
        id: "news-list",
        name: "Tin tức",
        nameEn: "News",
        type: "post-list",
        slug: "/tintuc",
        href: "/tintuc"
      },
      {
        id: "announcements",
        name: "Thông báo",
        nameEn: "Announcements",
        type: "post-list",
        slug: "/tintuc/thongbao",
        href: "/tintuc/thongbao"
      },
      {
        id: "internal-newsletter",
        name: "Bản tin nội bộ",
        nameEn: "Internal Newsletter",
        type: "post-list",
        slug: "/tintuc/bantinnoibo",
        href: "/tintuc/bantinnoibo"
      },
      {
        id: "internal-documents",
        name: "Văn bản nội bộ",
        nameEn: "Internal Documents",
        type: "page",
        slug: "/van-ban-noi-bo",
        href: "/page/van-ban-noi-bo"
      }
    ]
  },
  {
    id: "admissions",
    name: "Tuyển sinh",
    nameEn: "Admissions",
    slug: "/tuyensinh",
    type: "post-list",
    children: [
      {
        id: "admissions-undergraduate",
        name: "Đại học",
        nameEn: "Undergraduate",
        type: "post-list",
        slug: "/tuyensinh/daihoc",
        href: "/tuyensinh/daihoc"
      },
      {
        id: "admissions-postgraduate",
        name: "Cao học",
        nameEn: "Master's Programs",
        type: "post-list",
        slug: "/tuyensinh/caohoc",
        href: "/tuyensinh/caohoc"
      },
      {
        id: "admissions-doctoral",
        name: "Nghiên cứu sinh",
        nameEn: "Doctoral Programs",
        type: "post-list",
        slug: "/tuyensinh/nghiencuusinh",
        href: "/tuyensinh/nghiencuusinh"
      },
      {
        id: "admissions-continuing",
        name: "Đào tạo thường xuyên",
        nameEn: "Continuing Education",
        type: "post-list",
        slug: "/tuyensinh/daotaothuongxuyen",
        href: "/tuyensinh/daotaothuongxuyen"
      },
      {
        id: "admissions-portal",
        name: "Cổng thông tin tuyển sinh",
        nameEn: "Admissions Portal",
        href: "https://xettuyen.epu.edu.vn/"
      }
    ],
    href: "/tuyensinh"
  },
  {
    id: "training",
    name: "Đào tạo",
    nameEn: "Education",
    type: "page",
    slug: "/daotao",
    children: [
      {
        id: "training-undergraduate",
        name: "Đại học",
        nameEn: "Undergraduate",
        type: "page",
        slug: "/dai-hoc",
        href: "/page/dai-hoc"
      },
      {
        id: "training-master",
        name: "Thạc sĩ",
        nameEn: "Master's Programs",
        type: "page",
        slug: "/thac-si",
        href: "/page/thac-si"
      },
      {
        id: "training-phd",
        name: "Tiến sĩ",
        nameEn: "Doctoral Programs",
        type: "page",
        slug: "/tien-si",
        href: "/page/tien-si"
      },
      {
        id: "training-continuing",
        name: "Đào tạo thường xuyên",
        nameEn: "Continuing Education",
        href: "https://ctc.epu.edu.vn/"
      },
      {
        id: "certificate-lookup",
        name: "Tra cứu văn bằng",
        nameEn: "Diploma Lookup",
        type: "",
        slug: "/tra-cuu-van-bang",
        href: "/tra-cuu-van-bang"
      }
    ],
    href: "/page/daotao"
  },
  {
    id: "examination",
    name: "Khảo thí & ĐBCL",
    nameEn: "Testing & QA",
    type: "page",
    slug: "/khaothi",
    children: [
      {
        id: "program-accreditation",
        name: "Kiểm định chương trình",
        nameEn: "Program Accreditation",
        type: "page",
        slug: "/kiem-dinh-chuong-trinh",
        href: "/page/kiem-dinh-chuong-trinh"
      },
      {
        id: "iso-process",
        name: "Quy trình ISO",
        nameEn: "ISO Processes",
        type: "page",
        slug: "/quy-trinh-iso",
        href: "/page/quy-trinh-iso"
      },
      {
        id: "exam-portal",
        name: "Cổng Khảo thí",
        nameEn: "Testing Portal",
        href: "https://ktdbcl.epu.edu.vn/"
      }
    ],
    href: "/page/khaothi"
  },
  {
    id: "students",
    name: "Sinh viên",
    nameEn: "Students",
    type: "post-list",
    slug: "/sinhvien",
    children: [
      {
        id: "student-activities",
        name: "Hoạt động sinh viên",
        nameEn: "Student Activities",
        type: "post-list",
        slug: "/sinhvien/hoatdongsinhvien",
        href: "/sinhvien/hoatdongsinhvien"
      },
      {
        id: "scholarships",
        name: "Học bổng",
        nameEn: "Scholarships",
        type: "page",
        slug: "/hocbong",
        href: "/page/hocbong"
      },
      {
        id: "student-support",
        name: "Hỗ trợ sinh viên",
        nameEn: "Student Support",
        type: "page",
        slug: "/hotrosinhvien",
        href: "/page/hotrosinhvien"
      },
      {
        id: "student-services",
        name: "Dịch vụ cho sinh viên",
        nameEn: "Student Services",
        type: "page",
        slug: "/dichvuchosinhvien",
        href: "/page/dichvuchosinhvien"
      },
      {
        id: "career-guidance",
        name: "Hướng nghiệp - Việc làm",
        nameEn: "Career Orientation & Jobs",
        type: "page",
        slug: "/huongnghiepvieclam",
        href: "/page/huongnghiepvieclam"
      },
      {
        id: "youth-union",
        name: "Đoàn thanh niên - Hội sinh viên",
        nameEn: "Youth Union & Student Association",
        type: "page",
        slug: "/doanthannienhoisinhvien",
        href: "/page/doanthannienhoisinhvien"
      },
      {
        id: "student-clubs",
        name: "Câu lạc bộ sinh viên",
        nameEn: "Student Clubs",
        type: "page",
        slug: "/caulacbosinhvien",
        href: "/page/caulacbosinhvien"
      },
      {
        id: "faq",
        name: "Câu hỏi thường gặp",
        nameEn: "Frequently Asked Questions",
        type: "page",
        slug: "/cauhoithuonggap",
        href: "/page/cauhoithuonggap"
      }
    ],
    href: "/sinhvien"
  },
  {
    id: "science-tech",
    name: "KHCN&ĐMST",
    nameEn: "R&D & Innovation",
    href: "/khcn-dmst",
    type: "page",
    children: [
      {
        id: "science-tech-info",
        name: "Thông tin khoa học công nghệ",
        nameEn: "Science & Tech Info",
        type: "page",
        slug: "/thong-tin-khoa-hoc-cong-nghe",
        href: "/page/thong-tin-khoa-hoc-cong-nghe"
      },
      {
        id: "development-partners",
        name: "Đối tác phát triển",
        nameEn: "Development Partners",
        type: "page",
        slug: "/doi-tac-phat-trien",
        href: "/page/doi-tac-phat-trien"
      },
      {
        id: "science-tech-products",
        name: "Sản phẩm KHCN",
        nameEn: "S&T Products",
        type: "page",
        slug: "/san-pham-khcn",
        href: "/page/san-pham-khcn"
      },
      {
        id: "intellectual-property",
        name: "Sở hữu trí tuệ",
        nameEn: "Intellectual Property",
        type: "page",
        slug: "/van-bang-so-huu-tri-tue",
        href: "/page/van-bang-so-huu-tri-tue"
      },
      {
        id: "science-tech-activities",
        name: "Hoạt động KHCN & ĐMST",
        nameEn: "S&T & Innovation Activities",
        type: "page",
        slug: "/hoat-dong-khcn-dmst",
        children: [
          {
            id: "research-projects",
            name: "Đề tài - Dự án",
            nameEn: "Research Projects",
            type: "page",
            slug: "/de-tai-nghien-cuu-khoa-hoc",
            href: "/page/de-tai-nghien-cuu-khoa-hoc"
          },
          {
            id: "scientific-publications",
            name: "Công bố khoa học",
            nameEn: "Scientific Publications",
            type: "page",
            slug: "/cong-bo-khoa-hoc",
            href: "/page/cong-bo-khoa-hoc"
          },
          {
            id: "research-orientation",
            name: "Định hướng nghiên cứu",
            nameEn: "Research Orientation",
            type: "page",
            slug: "/dinh-huong-nghien-cuu",
            href: "/page/dinh-huong-nghien-cuu"
          },
          {
            id: "scientific-forms",
            name: "Các biểu mẫu khoa học",
            nameEn: "Scientific Forms",
            type: "page",
            slug: "/cac-bieu-mau-khoa-hoc",
            href: "/page/cac-bieu-mau-khoa-hoc"
          }
        ],
        href: "/page/hoat-dong-khcn-dmst"
      },
      {
        id: "research-groups",
        name: "Các nhóm nghiên cứu",
        nameEn: "Research Groups",
        type: "page",
        slug: "/cac-nhom-nghien-cuu",
        href: "/page/cac-nhom-nghien-cuu"
      },
      {
        id: "scientific-journal",
        name: "Tạp chí khoa học",
        nameEn: "Scientific Journal",
        type: "page",
        slug: "/tap-chi-khoa-hoc",
        href: "/page/tap-chi-khoa-hoc"
      }
    ]
  }
];

export interface TopbarLink {
  id?: string;
  name: string;
  nameEn?: string;
  href: string;
}

export const TOPBAR_LINKS: TopbarLink[] = [
  { id: 'staff-portal', name: 'Cổng cán bộ', nameEn: 'Staff Portal', href: 'https://eoffice.epu.edu.vn/' },
  { id: 'student-portal', name: 'Cổng sinh viên', nameEn: 'Student Portal', href: 'https://sv.epu.edu.vn/' },
  { id: 'library', name: 'Thư viện', nameEn: 'Library', href: 'https://thuvien.epu.edu.vn/' },
];

/**
 * Returns localized navigation items while strictly preserving hrefs, slugs,
 * structure, and existing item order.
 */
export function getLocalizedNavItems(locale: string): NavItem[] {
  if (locale !== 'en') {
    return NAV_ITEMS;
  }

  function localizeSubItem(sub: NavSubItem): NavSubItem {
    return {
      ...sub,
      name: sub.nameEn || sub.name,
      children: sub.children ? sub.children.map(localizeSubItem) : undefined,
    };
  }

  return NAV_ITEMS.map((item) => ({
    ...item,
    name: item.nameEn || item.name,
    children: item.children ? item.children.map(localizeSubItem) : undefined,
  }));
}

/**
 * Returns localized topbar links.
 */
export function getLocalizedTopbarLinks(locale: string): TopbarLink[] {
  if (locale !== 'en') {
    return TOPBAR_LINKS;
  }
  return TOPBAR_LINKS.map((link) => ({
    ...link,
    name: link.nameEn || link.name,
  }));
}
