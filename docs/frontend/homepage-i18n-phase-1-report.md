# BÁO CÁO KIỂM THỬ VÀ TRIỂN KHAI ĐA NGÔN NGỮ TRANG CHỦ (PHASE 1)
## Admission X AI — Cổng thông tin Trường Đại học Điện lực (EPU)

---

### 1. Thông tin nhánh Git và Base Commit
- **Nhánh tính năng (Feature Branch):** `feat/homepage-i18n-en`
- **Nhánh gốc (Base Branch):** `main`
- **Base Commit:** `6b890dcab680026f1efa270ef3e95cca0f7471c7` (`feat(admin): add academic AI chat testing workspace with quick knowledge source navigation`)
- **Phạm vi triển khai:** Duy nhất trang chủ `/` (`apps/web`). Tuyệt đối không thay đổi backend FastAPI, cơ sở dữ liệu, RAG hay các trang dashboard khác.

---

### 2. Kết quả rà soát (Audit) hiện trạng mã nguồn
1. **Next.js & React:**
   - Next.js: `15.5.4` (App Router).
   - React: `19.1.1` (React 19).
   - UI Library: Tailwind CSS `3.4.19`, Radix UI Primitives, Lucide React `^1.55.0`, Motion `^14.1.0`, Zustand `^5.0.15`.
2. **Cấu trúc chia sẻ Component:**
   - `Header`, `Footer`, `SearchModal` được tái sử dụng trong `PublicLayout.tsx` cho các route tĩnh/bài viết như `/tuyensinh`, `/post/[slug]`, `/page/dai-hoc`.
   - Do đó, giải pháp i18n phải đảm bảo các component dùng chung này khi render ở các trang ngoài trang chủ không bị lỗi runtime và luôn giữ giao diện tiếng Việt mặc định.
3. **Nút chọn ngôn ngữ trước đó:**
   - Header có nút tĩnh hiển thị `VI` (ngôi sao cờ đỏ + nhãn VI + mũi tên), chưa có dropdown hoạt động.
4. **Dữ liệu điều hướng:**
   - `apps/web/src/data/navigation.ts` sử dụng `item.name` làm key trạng thái dropdown, gây rủi ro mất trạng thái khi đổi nhãn hiển thị nếu không có `id` ổn định.

---

### 3. Chiến lược tích hợp i18n được lựa chọn
- **Thư viện tích hợp:** `next-intl` (phiên bản tương thích Next.js 15 và React 19: `^4.14.9`).
- **Mô hình không thay đổi URL (Non-routing integration):**
  - Giữ nguyên tuyệt đối URL trang chủ là `/`.
  - Không thêm tiền tố `/vi`, `/en`, không di chuyển cấu trúc thư mục App Router sang `[locale]`.
  - Không sử dụng middleware chuyển hướng locale gây vòng lặp tải lại.
- **Cô lập phạm vi bằng Scoped Provider:**
  - Tạo `apps/web/src/i18n/HomepageI18nProvider.tsx` bao bọc riêng cây DOM của trang chủ tại `apps/web/src/app/page.tsx`.
  - Hook an toàn `useHomeI18n()`: Khi được gọi bên ngoài `HomepageI18nProvider` (ở các trang `/candidate`, `/admin`, `/login`, `/tuyensinh`), hook tự động trả về `isHome: false` và từ điển tiếng Việt mặc định, không bao giờ ném lỗi (crash-free fallback).

---

### 4. Lý do giải pháp không ảnh hưởng đến các trang khác
1. **Ranh giới Provider:** `HomepageI18nProvider` chỉ được mount tại `apps/web/src/app/page.tsx`. Các trang `/admin/*`, `/candidate/*`, `/staff/*`, `/login`, `/register`, `/post/[slug]` không có provider này.
2. **Fallback an toàn:** Component dùng chung (`Header`, `Footer`, `SearchModal`) khi được mount ở các trang khác thông qua `PublicLayout` sẽ tự nhận diện `isHome = false` và hiển thị 100% tiếng Việt.
3. **Trạng thái ngôn ngữ:** Selector ngôn ngữ trên Header khi ở ngoài trang chủ hiển thị nhãn chỉ báo tiếng Việt cố định, không kích hoạt đổi ngôn ngữ cho các trang dashboard.
4. **Không can thiệp Auth/State:** Không làm thay đổi phiên xác thực, token, role RBAC hay store Zustand của hệ thống.

---

### 5. Danh sách các tệp tin đã thay đổi và tạo mới

#### Tệp tạo mới:
1. `apps/web/messages/vi.json`: Từ điển tiếng Việt tập trung theo 15 namespace chuẩn.
2. `apps/web/messages/en.json`: Từ điển tiếng Anh tập trung chuẩn thuật ngữ học thuật EPU.
3. `apps/web/src/i18n/config.ts`: Cấu hình danh sách locale (`vi`, `en`), tên cookie (`epu_home_locale`), hàm kiểm tra và fallback.
4. `apps/web/src/i18n/HomepageI18nProvider.tsx`: Context & NextIntlClientProvider scoped cho trang chủ, đồng bộ document `lang` và cookie.
5. `apps/web/src/components/HomepageLanguageSwitcher.tsx`: Component dropdown chuyển đổi ngôn ngữ chuẩn giao diện EPU (desktop & mobile).
6. `apps/web/src/components/HomePageContent.tsx`: Component client render nội dung trang chủ được bọc trong Provider.
7. `apps/web/tests/homepageI18n.test.ts`: Bộ kiểm thử tự động 10 test cases kiểm tra i18n, tính toàn vẹn và cô lập.

#### Tệp sửa đổi:
1. `apps/web/package.json` & `package-lock.json`: Thêm dependency `next-intl` và cập nhật lệnh `test`.
2. `apps/web/src/app/page.tsx`: Chuyển đổi thành Server Component đọc cookie SSR `epu_home_locale`, tạo metadata song ngữ và render `HomepageI18nProvider`.
3. `apps/web/src/data/navigation.ts`: Bổ sung `id` ổn định, trường `nameEn` và helper `getLocalizedNavItems(locale)`, `getLocalizedTopbarLinks(locale)`.
4. `apps/web/src/components/Header.tsx`: Tích hợp `HomepageLanguageSwitcher`, dịch nhãn điều hướng, topbar, thanh tìm kiếm nhanh, nút Home và menu mobile.
5. `apps/web/src/components/HeroSlider.tsx`: Bản địa hóa alt text banner khuôn viên chính EPU.
6. `apps/web/src/components/NewsSection.tsx`: Bản địa hóa tiêu đề mục, badge "NEWS & EVENTS", nút "View All".
7. `apps/web/src/components/AnnouncementSection.tsx`: Bản địa hóa tiêu đề mục, badge bảng tin, các tab Radix ("All", "General Notices", "Admissions") và tiêu đề cột.
8. `apps/web/src/components/AdmissionSection.tsx`: Bản địa hóa tiêu đề, khẩu hiệu, 4 bậc đào tạo và nhãn nút CTA.
9. `apps/web/src/components/TrainingSection.tsx`: Bản địa hóa tiêu đề "Education" và nhãn 4 bậc đào tạo.
10. `apps/web/src/components/FacultiesSection.tsx`: Bản địa hóa tiêu đề "Academic Faculties", nhãn điều hướng carousel và nút "Explore Faculty".
11. `apps/web/src/components/LecturersSection.tsx`: Bản địa hóa tiêu đề "Featured Lecturers", placeholder tìm kiếm, nút xóa lọc và thông báo rỗng.
12. `apps/web/src/components/StudentActivities.tsx`: Bản địa hóa tiêu đề "Student Activities", badge "CAMPUS LIFE", nút "View All".
13. `apps/web/src/components/MediaSection.tsx`: Bản địa hóa tiêu đề "Media & EPU Overview", badge video, nhãn nút phát.
14. `apps/web/src/components/Footer.tsx`: Bản địa hóa đoạn văn giới thiệu EPU, tiêu đề cơ sở, tiêu đề liên hệ, nhãn hotline/fax/email, 3 khối thống kê và liên kết bản quyền.
15. `apps/web/src/components/SearchModal.tsx`: Bản địa hóa tiêu đề modal "Search the EPU Portal", placeholder, gợi ý ban đầu, nhãn phân loại kết quả và ghi chú nội dung nguồn tiếng Việt.

---

### 6. Thư viện phụ thuộc mới (Dependencies)
- `next-intl`: Phiên bản `^4.14.9`.
- **Lý do lựa chọn:** Thư viện chuẩn được yêu cầu, tương thích hoàn toàn với Next.js 15 và React 19, hỗ trợ cơ chế `NextIntlClientProvider` độc lập không bắt buộc phải sửa đổi routing middleware.

---

### 7. Cấu trúc Namespace bản dịch
Bản dịch được tổ chức đồng bộ trong `apps/web/messages/vi.json` và `en.json` bao gồm 15 namespace:
```text
├── Common              (Các nhãn dùng chung: Xem tất cả, Đóng, Ngôn ngữ, Giao diện...)
├── Header              (Nhãn topbar, thanh tiện ích, logo, menu điều hướng)
├── Navigation          (Nhãn menu chính và tất cả submenu đa cấp)
├── Hero                (Alt text banner chính khuôn viên trường)
├── News                (Tiêu đề Tin nổi bật, Tin tức sự kiện, Xem tất cả)
├── Announcements       (Bảng tin EPU, Thông báo chính thức, Tabs, Tiêu đề cột)
├── Admissions          (Thông tin tuyển sinh, khẩu hiệu, các bậc đào tạo, CTA)
├── Training            (Đào tạo: Đại học, Thạc sĩ, Tiến sĩ, Đào tạo thường xuyên)
├── Faculties           (Các khoa đào tạo, nhãn nút trước/sau, Khám phá khoa)
├── Lecturers           (Đội ngũ EPU, Giảng viên xuất sắc, Placeholder tìm kiếm)
├── StudentActivities   (Đời sống học đường, Hoạt động sinh viên, Xem tất cả)
├── Media               (Video nổi bật, Media & Giới thiệu EPU, Phát video)
├── Footer              (Giới thiệu trường, Thông tin cơ sở, Thông tin liên hệ, Bản quyền)
├── Search              (Tìm kiếm cổng thông tin EPU, Live Search, Placeholder, Gợi ý)
└── Home                (SEO Title & Meta Description của trang chủ)
```

---

### 8. Hoạt động của Language Switcher
- **Vị trí Desktop:** Nằm trên topbar Header, thay thế cho nút tĩnh `VI`.
  - Hiển thị cờ quốc gia + mã ngôn ngữ (`🇻🇳 VI` hoặc `🇬🇧 EN`) cùng mũi tên mở rộng.
  - Sử dụng Radix DropdownMenu hỗ trợ đầy đủ phím điều hướng bàn phím (Enter, Space, Arrow keys, Escape).
  - Có dấu tích xanh (`Check`) chỉ rõ ngôn ngữ đang hoạt động.
- **Vị trí Mobile:** Nằm bên trong drawer menu di động (`Header`), có grid 2 nút lựa chọn trực quan, bấm chuyển đổi tức thì.
- **Hành vi:**
  - Chuyển đổi ngôn ngữ cập nhật giao diện ngay lập tức mà không làm tải lại trang (no reload).
  - Không làm thay đổi URL (`/`).
  - Không làm đăng xuất tài khoản người dùng hoặc ảnh hưởng đến Zustand store.

---

### 9. Cơ chế lưu trữ Cookie (Persistence)
- **Tên Cookie:** `epu_home_locale`
- **Giá trị hợp lệ:** `vi` hoặc `en` (mọi giá trị khác đều tự động fallback về `vi`).
- **Thuộc tính:** `path=/; max-age=31536000; SameSite=Lax`.
- **Thời hạn lưu:** 1 năm (365 ngày).
- **Tránh Hydration Mismatch:** Server Component tại `page.tsx` đọc cookie `epu_home_locale` trực tiếp từ HTTP Request Headers (`await cookies()`), truyền `initialLocale` tương ứng vào Provider để Server HTML và Client Hydration khớp nhau 100%.

---

### 10. Đồng bộ thuộc tính HTML `lang` và SEO Metadata
- **Thuộc tính `lang`:**
  - Khi tải trang tiếng Anh: SSR và effect đồng bộ `document.documentElement.lang = "en"`.
  - Khi người dùng điều hướng rời khỏi trang chủ: Cleanup effect tự động hoàn trả `document.documentElement.lang = "vi"`.
- **SEO Metadata:**
  - Hàm `generateMetadata()` trong `apps/web/src/app/page.tsx` tự động xuất thẻ `<title>` và `<meta name="description">` tiếng Anh khi cookie là `en`, tiếng Việt khi là `vi`.

---

### 11. Phạm vi nội dung đã dịch sang tiếng Anh (UI Vocabulary)
- Toàn bộ tiêu đề phần (section headings), huy hiệu (badges), nút bấm (buttons, view-all).
- Toàn bộ nhãn danh mục điều hướng đa cấp (Header navigation dropdowns và mobile drawer).
- Các tab chuyển đổi thông báo, bộ lọc giảng viên, thanh tìm kiếm nhanh.
- Nhãn thông tin liên hệ footer (Campus Locations, Contact Information, Admissions Hotline, Administration Office, Fax, Email, All rights reserved).

---

### 12. Nội dung chủ động giữ nguyên tiếng Việt (Editorial Content)
Theo đúng yêu cầu Phase 1, các nội dung biên tập và thực thể pháp lý được giữ nguyên tiếng Việt:
- Tiêu đề và trích đoạn bài báo tin tức (`src/data/news.ts`).
- Tiêu đề các thông báo tuyển sinh và thông báo chung (`src/data/announcements.ts`).
- Tên chính thức của 13 khoa đào tạo (`src/data/faculties.ts`).
- Họ và tên, học vị, chức vụ của giảng viên EPU (`src/data/lecturers.ts`).
- Địa chỉ thực tế của 4 cơ sở trường (235 Hoàng Quốc Việt, Sóc Sơn, 126 Phố Xốm, Hòa Lạc).
- Số điện thoại đường dây nóng, fax, email chính thức của trường.
- Tiêu đề các video truyền thông giới thiệu trường.

---

### 13. Lệnh kiểm thử và kết quả thực tế

#### Lệnh 1: Kiểm tra kiểu TypeScript (Strict Typecheck)
```bash
node apps/web/node_modules/typescript/bin/tsc --noEmit -p apps/web/tsconfig.json
```
- **Kết quả:** `Exit code: 0` (0 lỗi, 0 cảnh báo).

#### Lệnh 2: Chạy bộ kiểm thử tự động (Unit & Integration Tests)
```bash
npm --prefix apps/web test
```
- **Kết quả:** `Exit code: 0`.
- **Tổng số test:** 39 tests (29 tests API/chatClient + 10 tests đa ngôn ngữ trang chủ).
- **Tình trạng:** **39/39 tests PASS**.

#### Lệnh 3: Biên dịch sản xuất Next.js (Production Build)
```bash
npm --prefix apps/web run build
```
- **Kết quả:** `Exit code: 0`.
- **Thời gian biên dịch:** 6.6s.
- **Static Pages:** 135/135 pages generated successfully.
- **Route `/`:** Đạt kích thước tối ưu 11.5 kB (First Load JS 232 kB).

#### Lệnh 4: Kiểm tra phản hồi HTTP SSR trên Server thực tế
- Gọi `GET /` (mặc định): Trả về `Status: 200`, nội dung tiếng Việt (`Tin nổi bật: true`, `Các khoa đào tạo: true`).
- Gọi `GET /` kèm cookie `epu_home_locale=en`: Trả về `Status: 200`, nội dung tiếng Anh (`Featured News: true`, `Academic Faculties: true`, `Official Announcements: true`).
- Gọi `GET /login` kèm cookie `epu_home_locale=en`: Trả về `Status: 200`, nội dung giữ nguyên tiếng Việt (`Đăng nhập: true`).

---

### 14. Kiểm tra Desktop & Mobile
- **Desktop:** Đã kiểm tra layout thanh topbar, dropdown chọn ngôn ngữ Radix, menu điều hướng đa cấp tiếng Anh không bị tràn dòng (no horizontal overflow), thẻ card tin tức, tab thông báo và modal tìm kiếm.
- **Mobile:** Menu drawer mở mượt mà với AnimatePresence, mục chọn ngôn ngữ hiển thị rõ ràng 2 nút `🇻🇳 Tiếng Việt` và `🇬🇧 English`, chuyển đổi nhạy bén, các nhãn điều hướng hiển thị đúng.

---

### 15. Các vấn đề chưa giải quyết (Unresolved Issues)
- **Không có tồn đọng kỹ thuật trong phạm vi Phase 1.** Tất cả tiêu chí nghiệm thu (Acceptance Criteria) đã hoàn thành xuất sắc, không phát sinh lỗi hydration mismatch hay regression.

---

### 16. Hướng mở rộng cho các giai đoạn tiếp theo (Phase 2+)
1. **Trang chi tiết đào tạo & tin tức:** Khi nhà trường cung cấp bản dịch chính thức cho đề án tuyển sinh và chương trình đào tạo, có thể áp dụng kiến trúc từ điển này cho `/dao-tao` và `/tuyensinh`.
2. **Cổng thí sinh (Candidate Portal):** Cân nhắc hỗ trợ tiếng Anh cho thí sinh quốc tế nộp hồ sơ trực tuyến tại `/candidate`.
3. **Trợ lý AI học vụ (Chatbot):** Tích hợp dịch câu hỏi/câu trả lời qua prompt hoặc mô hình song ngữ khi bước vào giai đoạn nâng cấp RAG đa ngôn ngữ.

---
*Báo cáo được lập ngày 23/10/2026 bởi Frontend Architect & Senior Next.js Engineer.*
