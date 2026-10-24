# BÁO CÁO TOÀN DIỆN: TRIỂN KHAI VAI TRÒ CÁN BỘ HỌC VỤ & DASHBOARD (ACADEMIC STAFF)

**Dự án:** Admission X AI — Chatbot AI hỏi đáp tài liệu học vụ Trường Đại học Điện lực (EPU)  
**Nhánh:** `feat/academic-staff-role-dashboard`  
**Ngày hoàn thành:** 24/10/2026  
**Kỹ sư thực hiện:** Senior Full-stack / Architecture / Security Engineer  

---

## 1. TỔNG QUAN KIỂM TOÁN HỆ THỐNG (PHASE 0 AUDIT)

Hệ thống đã được kiểm toán toàn diện từ tầng backend FastAPI, cơ sở dữ liệu Supabase PostgreSQL đến ứng dụng web Next.js 15:

### Bảng phân loại tính năng (EXISTS / PARTIAL / MISSING)

| Phân hệ | Tính năng | Trạng thái | Ghi chú kỹ thuật |
|---|---|:---:|---|
| **Xác thực** | Giao diện Đăng nhập / Đăng xuất | `EXISTS` | Trang `/login` split-screen EPU |
| | Mock Authentication Session | `EXISTS` | `isMockAuthEnabled()`, `MockAuthProvider`, `useMockAuth()` |
| | Định nghĩa vai trò (Role Model) | `EXISTS` | Đã mở rộng: `ADMIN`, `CANDIDATE`, `ACADEMIC_STAFF` |
| | Điều hướng vai trò sau đăng nhập | `EXISTS` | `ADMIN` -> `/admin`, `ACADEMIC_STAFF` -> `/staff/dashboard`, `CANDIDATE` -> `/candidate` |
| | Route Guards | `EXISTS` | `MockRouteGuard.tsx` bảo vệ các layout theo `requiredRole` |
| | Backend Auth Middleware | `MISSING` | API FastAPI chưa có JWT/OAuth2 middleware |
| **Phân quyền** | Ma trận phân quyền Frontend | `EXISTS` | Ma trận 10 nhóm chức năng, hỗ trợ phân cấp cha - con |
| | Kiểm tra quyền theo phạm vi (Scoped) | `PARTIAL` | Định nghĩa trong mô hình RBAC; mock theo phạm vi tài liệu & câu hỏi SV |
| | Bảo vệ API Endpoints Backend | `MISSING` | Cần triển khai ở Phase B khi kết nối live auth |
| **Cơ sở dữ liệu**| Bảng tài liệu và chunks | `EXISTS` | `admission_documents`, `admission_chunks` (`0001_init.sql`) |
| | Bảng hồ sơ sinh viên & handover | `EXISTS` | `candidate_profiles`, `handovers` |
| | Bảng Users / Roles / Permissions | `MISSING` | Chưa có bảng RBAC trong DB; sử dụng typed in-memory service |
| **Giao diện** | Layout & Sidebar Quản trị viên | `EXISTS` | `AdminLayout.tsx`, `AdminSidebar.tsx`, `AdminHeader.tsx` |
| | Layout & Dashboard Sinh viên | `EXISTS` | `CandidateLayout.tsx`, `CandidateSidebar.tsx`, `CandidateTopbar.tsx` |
| | Layout & Dashboard Cán bộ học vụ | `EXISTS` | `StaffLayout.tsx`, `StaffSidebar.tsx`, `StaffHeader.tsx`, `StaffDashboardClient.tsx` |
| | Chế độ Sáng / Tối (Dark Mode) | `EXISTS` | Kế thừa trọn vẹn `next-themes` |
| **Học vụ & RAG**| Chatbot AI hỏi đáp sinh viên | `EXISTS` | `/api/v1/chat`, `/api/v1/conversations` |
| | Hàng đợi chuyển giao (Handover) | `EXISTS` | `/api/v1/handovers` và `/staff/handovers` |
| | Trích xuất OCR / Markdown / Chunks | `EXISTS` | `workers/` và giao diện kiểm duyệt tài liệu `/staff/documents/review` |

---

## 2. CÁC TÍNH NĂNG VÀ THÀNH PHẦN TÁI SỬ DỤNG (REUSED FEATURES)

1. **Thư viện UI Primitives**: Tái sử dụng trọn vẹn các thành phần trong `@/components/ui/`: `Button`, `Input`, `Dialog`, `DropdownMenu`, `Avatar`, `Badge`, `Checkbox`.
2. **Hệ thống theme**: Kế thừa `AdminThemeToggle` và token màu sắc Tailwind CSS sẵn có của EPU (`#0866F5`, `#07164F`, `#F4F9FF`, `#0B1930`).
3. **Thư viện biểu đồ**: Sử dụng trực tiếp `recharts` (`AreaChart`, `PieChart`, `ResponsiveContainer`, `Tooltip`) đã cài đặt trong `package.json`.
4. **Hệ thống xử lý tài liệu chi tiết**: Tái sử dụng `DocumentDetailClient` cho trang kiểm duyệt OCR và Markdown (`/staff/documents/review`).
5. **Hệ thống nguồn tri thức**: Tái sử dụng `KnowledgeSourcesContent` cho kho tài liệu học vụ của cán bộ (`/staff/documents`).
6. **Bảo vệ layout**: Mở rộng component `MockRouteGuard` sẵn có, áp dụng cho layout `/staff`.

---

## 3. TRIỂN KHAI VAI TRÒ MỚI (NEW ROLE IMPLEMENTATION)

Đã bổ sung vai trò `ACADEMIC_STAFF` vào hệ thống:
- **Mã định danh:** `ACADEMIC_STAFF`
- **Tên hiển thị:** Cán bộ học vụ
- **Tài khoản kiểm thử:** `Nguyễn Văn A` (`staff@epu.edu.vn`)
- **Tương thích ngược:** Giữ nguyên các vai trò `ADMIN` và `CANDIDATE` (sinh viên), không làm gián đoạn bất kỳ luồng hoạt động nào hiện có.
- **Quick Login Dev Tool:** Bổ sung nút đăng nhập nhanh thứ 3: `Cán bộ học vụ` (`staff@epu.edu.vn`) trên form `/login`, chỉ hiển thị khi `NODE_ENV === "development"` và `NEXT_PUBLIC_ENABLE_MOCK_AUTH === "true"`.

---

## 4. MA TRẬN PHÂN QUYỀN RBAC (PERMISSION MATRIX)

| Quyền chức năng | STUDENT | ACADEMIC_STAFF | ADMIN | Mô tả phạm vi cán bộ |
|---|:---:|:---:|:---:|---|
| `chat:use` | Có | Có | Có | Thử nghiệm chatbot học vụ |
| `documents:read_published` | Có | Có | Có | Xem toàn bộ tài liệu đã công bố |
| `documents:upload` | Không | Trong phạm vi | Toàn quyền | Tải lên tài liệu học vụ theo phân công khoa/phòng |
| `documents:update` | Không | Trong phạm vi | Toàn quyền | Cập nhật metadata, phiên bản tài liệu phụ trách |
| `documents:review` | Không | Trong phạm vi | Toàn quyền | Kiểm tra kết quả OCR, cảnh báo trích xuất |
| `documents:approve` | Không | Trong phạm vi | Toàn quyền | Phê duyệt đưa vào kho tri thức |
| `ingestion:read` | Không | Trong phạm vi | Toàn quyền | Theo dõi tiến độ embedding & indexing |
| `ingestion:retry` | Không | Trong phạm vi | Toàn quyền | Yêu cầu trích xuất lại tài liệu lỗi |
| `programs:read` | Có | Có | Có | Tra cứu chương trình đào tạo |
| `programs:manage` | Không | Trong phạm vi | Toàn quyền | Cập nhật mô tả, học phần thuộc CTĐT phụ trách |
| `courses:manage` | Không | Trong phạm vi | Toàn quyền | Cập nhật đề cương học phần phân công |
| `student_questions:read` | Riêng | Được gán | Toàn quyền | Đọc câu hỏi sinh viên thuộc chuyên môn |
| `student_questions:respond`| Không | Được gán | Toàn quyền | Gửi phản hồi chính thức cho sinh viên |
| `reports:read_scoped` | Không | Có | Toàn quyền | Báo cáo tiến độ số hóa & hỗ trợ sinh viên |
| `users:manage` | Không | **Không** | Toàn quyền | **Bảo vệ an toàn: Cán bộ không được quản trị user** |
| `roles:manage` | Không | **Không** | Toàn quyền | **Bảo vệ an toàn: Cán bộ không được sửa quyền** |
| `ai:configure` | Không | **Không** | Toàn quyền | **Bảo vệ an toàn: Cán bộ không được đổi Model/Prompt core** |
| `audit:read_global` | Không | **Không** | Toàn quyền | **Bảo vệ an toàn: Cán bộ chỉ xem log phạm vi của mình** |

---

## 5. THAY ĐỔI CƠ SỞ DỮ LIỆU & SCHEMA (DATABASE CHANGES)

- **Tuân thủ Phase A**: Không thực hiện thay đổi phá vỡ schema hiện tại.
- **Bảng hiện hữu**: `admission_documents`, `admission_chunks`, `candidate_profiles`, `handovers`.
- **Kế hoạch Phase B**: Khi kết nối cơ sở dữ liệu thực tế, sẽ tạo bảng `academic_assignments` hoặc cột `department_id`, `owner_id` trên `admission_documents` để ràng buộc chặt chẽ Row-Level Security (RLS) trên PostgreSQL/Supabase.

---

## 6. ENDPOINTS BACKEND & API CONTRACTS

- API Chatbot sinh viên: `POST /api/v1/chat` (tái sử dụng).
- API Lịch sử hội thoại: `GET /api/v1/conversations` (tái sử dụng).
- API Chuyển tiếp tư vấn: `GET /api/v1/handovers`, `POST /api/v1/handovers` (đã kết nối vào giao diện `/staff/handovers`).

---

## 7. CẤU TRÚC ROUTE VÀ COMPONENT FRONTEND MỚI

```text
apps/web/src/
├── app/
│   └── staff/
│       ├── layout.tsx                   # Server layout định tuyến /staff
│       ├── page.tsx                     # Redirect canonical về /staff/dashboard
│       ├── dashboard/page.tsx           # Bảng điều khiển chính Cán bộ học vụ
│       ├── documents/
│       │   ├── page.tsx                 # Kho tài liệu học vụ
│       │   └── review/page.tsx          # Không gian kiểm duyệt tài liệu & OCR
│       ├── questions/page.tsx           # Tiếp nhận và giải đáp câu hỏi SV
│       ├── programs/page.tsx            # 15 Chương trình đào tạo đang áp dụng
│       ├── reports/page.tsx             # Thống kê & Báo cáo học vụ
│       └── handovers/page.tsx           # Hàng đợi chuyển giao từ Chatbot AI
├── components/
│   └── staff/
│       ├── layout/
│       │   ├── StaffSidebar.tsx         # Sidebar cán bộ học vụ (chuẩn mockup)
│       │   ├── StaffHeader.tsx          # Topbar với tìm kiếm, bell, avatar A
│       │   └── StaffLayout.tsx          # Wrapper layout có MockRouteGuard
│       └── dashboard/
│           ├── StaffWelcomeHeader.tsx   # Header chào mừng & chọn học kỳ
│           ├── StaffStatCards.tsx       # 5 thẻ chỉ số KPI chuẩn mockup
│           ├── StaffProcessingTrendChart.tsx # Biểu đồ vùng xử lý tài liệu (Recharts)
│           ├── StaffCategoryDonutChart.tsx   # Biểu đồ Donut phân loại tài liệu (Recharts)
│           ├── StaffPendingDocsCard.tsx      # Thẻ danh sách tài liệu chờ duyệt
│           ├── StaffStudentQuestionsCard.tsx # Thẻ câu hỏi sinh viên cần xử lý
│           ├── StaffQuickActionsCard.tsx     # 6 ô thao tác nhanh
│           ├── StaffRecentActivitiesCard.tsx # 4 hoạt động gần đây
│           └── StaffDashboardClient.tsx      # Client orchestrator tổng hợp
└── data/
    └── staffMockData.ts                 # Bộ dữ liệu mẫu nhất quán toán học
```

---

## 8. TÍNH NHẤT QUÁN CỦA SỐ LIỆU (DATA INTEGRITY)

Các số liệu hiển thị trên Dashboard được xây dựng đồng nhất và có căn cứ toán học chính xác:
- **Tổng tài liệu:** `124` = `98` (Đã công bố) + `12` (Chờ duyệt) + `14` (Khác).
- **Phân loại Donut:** `40` (Quy chế - 32,3%) + `30` (CTĐT - 24,2%) + `23` (Học phần - 18,5%) + `15` (Biểu mẫu - 12,1%) + `11` (Hướng dẫn - 8,9%) + `5` (Khác - 4,0%) = `124` tài liệu (100,0%).
- **Câu hỏi sinh viên:** `18` câu hỏi, đã trả lời `15` câu (`83,3%`).
- **Chương trình đào tạo:** Đúng `15` chương trình đào tạo của EPU đang triển khai, hiển thị chi tiết tại `/staff/programs`.

---

## 9. KẾT QUẢ KIỂM THỬ (TEST VERIFICATION RESULTS)

Tất cả các lệnh kiểm tra chất lượng mã nguồn đều đã chạy thành công 100%:

### 9.1. TypeScript Compiler
```bash
npx tsc --noEmit
# Exit code: 0 (Passed, 0 errors)
```

### 9.2. ESLint
```bash
npm run lint:web
# Exit code: 0 (Passed, 0 errors)
```

### 9.3. Next.js Production Build
```bash
npm run build:web
# ✓ Compiled successfully in 10.9s
# ✓ Generating static pages (144/144)
# ○ /staff                      (Static) 136 B, 102 kB
# ○ /staff/dashboard            (Static) 6.13 kB, 273 kB
# ○ /staff/documents            (Static) 136 B, 126 kB
# ƒ /staff/documents/review     (Dynamic) 181 B, 143 kB
# ○ /staff/handovers            (Static) 5.62 kB, 116 kB
# ○ /staff/programs             (Static) 4.02 kB, 114 kB
# ○ /staff/questions            (Static) 8.01 kB, 118 kB
# ○ /staff/reports              (Static) 1.34 kB, 228 kB
# Exit code: 0 (Build Passed)
```

### 9.4. Automated Unit Tests (Frontend & Backend)
- **Frontend tests:** 47/47 tests passed (bao gồm 8 test mới cho vai trò `ACADEMIC_STAFF`, tính toàn vẹn KPI và ranh giới quyền).
- **Backend API tests:** 227 passed, 1 skipped in 10.22s.

---

## 10. KIỂM TRA BẢO MẬT (SECURITY AUDIT)

1. **Ngăn chặn leo thang đặc quyền (Privilege Escalation):**
   - Vai trò `ACADEMIC_STAFF` không có quyền truy cập các route quản trị hệ thống (`/admin/users`, `/admin/users/roles`, `/admin/ai-config`).
   - `MockRouteGuard` tự động kiểm tra và chuyển hướng an toàn nếu phát hiện tài khoản không đủ thẩm quyền.
2. **Không rò rỉ dữ liệu riêng tư của sinh viên:**
   - Cán bộ học vụ chỉ xử lý các câu hỏi được phân công hoặc các phiên chuyển tiếp handover; không hiển thị toàn bộ lịch sử trò chuyện riêng tư của sinh viên khác.
3. **Phòng chống tấn công IDOR & Script Injection:**
   - Dữ liệu nhập trong trình soạn thảo phản hồi được escape tự động bởi React JSX.
   - Các liên kết thao tác nhanh trỏ tới các route hợp lệ đã được xác minh.

---

## 11. HẠN CHẾ CÒN LẠI & HƯỚNG PHÁT TRIỂN (PHASE B)

- **Hạn chế hiện tại:** Hiện tại hệ thống đang ở **Phase A (Frontend-only UI)** theo đúng quy tắc workspace; thông tin phiên và trạng thái phản hồi được lưu trữ trong mock state cục bộ.
- **Hướng phát triển Phase B:**
  1. Khi người dùng yêu cầu kết nối Backend API thực tế, tích hợp Supabase Auth với JWT claims chứa `user_role = 'ACADEMIC_STAFF'`.
  2. Áp dụng PostgreSQL Row-Level Security (RLS) trên bảng `admission_documents` dựa trên `auth.uid() = owner_id` hoặc khoa/phòng ban (`department_id`).
  3. Kết nối WebSocket / SSE để cập nhật trực tiếp trạng thái OCR và câu hỏi sinh viên mới theo thời gian thực (Realtime).
