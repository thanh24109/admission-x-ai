# 01 — Audit trang Quản lý người dùng (`/admin/users`)

> **Nhánh:** `feat/admin-user-management` · **Ngày:** 2026-10-25
> **Phạm vi:** hiện trạng giao diện `/admin/users`, những gì backend đang thiếu, và thiết kế API/DB dùng cho các task tiếp theo.

## 1. Hiện trạng frontend

Trang `apps/web/src/app/admin/users/page.tsx` → `components/admin/users/UserManagementClient.tsx`. Giao diện đã đầy đủ nhưng **chạy hoàn toàn bằng mock**:

| Thành phần | File | Nguồn dữ liệu hiện tại | Vấn đề |
| :--- | :--- | :--- | :--- |
| Thẻ thống kê | `UserStatsCards.tsx` | `MOCK_USER_STATS` | Số liệu và dòng phụ (`Sinh viên: 1.112 • …`, `89,1%…`) bị **hard-code** trong JSX |
| Bộ lọc | `UserFiltersToolbar.tsx` | `MOCK_DEPARTMENTS` | Bộ lọc "Thời gian tạo" chỉ đổi nhãn, không lọc; nút "Bộ lọc nâng cao" không có chức năng |
| Bảng + phân trang | `UserTable*.tsx`, `UserPagination.tsx` | `services/userService.ts` (mảng trong bộ nhớ) | Tổng số bị ép thành `1248` khi không lọc; sắp xếp ngày theo chuỗi `dd/mm/yyyy` (sai thứ tự) |
| Drawer chi tiết | `UserDetailSheet.tsx` | Đối tượng user trong bảng | Thiếu dữ liệu thì hiện **giá trị giả** (`0987 654 321`, `12/05/2003`, `Nam`, `DCTT16A`); số quyền `x / 36` là con số bịa |
| Form tạo/sửa | `UserFormDialog.tsx` | `userService.createUser/updateUser` | Không có mật khẩu, không gọi API, kiểm tra email lỏng (`includes("@")`) |
| Khóa / mở khóa | `UserStatusDialog.tsx` | `userService.toggleLock` | Chỉ đổi trạng thái trong bộ nhớ; tài khoản bị khóa vẫn đăng nhập được |
| Nhật ký hoạt động | tab trong drawer | `activities` trong mock | Không có nguồn thật |

Không có lời gọi API nào; dữ liệu mất khi tải lại trang.

## 2. Hiện trạng backend & database

Đã có từ nhánh `feat/auth-jwt-rbac` (revision Alembic `0001_auth`):

- Bảng `roles` (3 vai trò hệ thống `STUDENT`, `ACADEMIC_STAFF`, `ADMIN`), `users`, `auth_sessions`.
- `users` đã có: `email`, `password_hash`, `full_name`, `role_id`, `code`, `phone`, `department`, `class_name`, `academic_year`, `status` (`active | suspended | locked`), `token_version`, `last_login_at`, `created_at`, `deleted_at`.
- RBAC: `require_roles(RoleCode.ADMIN)` trong `app/api/deps.py`; `load_principal` kiểm tra lại trạng thái user và phiên ở **mỗi request**.

Còn thiếu:

| Thiếu | Ảnh hưởng |
| :--- | :--- |
| Toàn bộ API quản trị người dùng | Không có list, stats, CRUD, đổi vai trò, khóa/mở khóa |
| Cột `date_of_birth`, `gender` | Drawer và form có trường ngày sinh và giới tính |
| Cờ `must_change_password` | Không phân biệt được mật khẩu tạm do admin cấp |
| `created_by` | Không biết ai tạo tài khoản |
| Bảng nhật ký hoạt động | Tab "Nhật ký hoạt động" không có dữ liệu |
| API đổi mật khẩu cho người dùng | Người dùng không tự thay được mật khẩu tạm |

## 3. Thiết kế

### 3.1. Database — revision `0002_user_admin`

Chỉ thêm, không xóa; idempotent như `0001_auth`.

- `users`: thêm `date_of_birth date`, `gender text` (`male | female | other`, CHECK NOT VALID), `must_change_password boolean not null default false`, `created_by uuid → users(id) on delete set null`.
- Bảng mới `user_activity_logs(id, user_id → users on delete cascade, actor_id → users on delete set null, action, details jsonb, ip_address inet, created_at)` với index `(user_id, created_at desc)`. `action` thuộc danh sách cố định (CHECK). Bật RLS, thu hồi quyền `anon`/`authenticated` như các bảng auth.

### 3.2. API (`/api/v1/admin/*`, chỉ `ADMIN`)

| Method | Path | Mô tả |
| :--- | :--- | :--- |
| GET | `/admin/users` | Danh sách; `q`, `role`, `status`, `department`, `created_from`, `created_to`, `page`, `page_size`, `sort_by` (`created_at`, `full_name`, `email`), `sort_order` |
| GET | `/admin/users/stats` | Tổng số, theo vai trò, theo trạng thái, tăng trưởng 30 ngày |
| GET | `/admin/users/departments` | Các đơn vị đang có trong DB (bổ sung cho danh sách cố định ở UI) |
| GET | `/admin/users/{id}` | Chi tiết |
| POST | `/admin/users` | Tạo tài khoản; backend đặt **mật khẩu tạm `123456789`** (`ADMIN_TEMP_PASSWORD`), `must_change_password = true`, trả về mật khẩu tạm để admin bàn giao |
| PATCH | `/admin/users/{id}` | Sửa hồ sơ (không gồm vai trò, trạng thái, mật khẩu) |
| DELETE | `/admin/users/{id}` | Xóa mềm (`deleted_at`) và thu hồi mọi phiên |
| PATCH | `/admin/users/{id}/role` | Đổi vai trò; thu hồi phiên vì token chứa vai trò cũ |
| POST | `/admin/users/{id}/lock` | Khóa (có lý do); thu hồi phiên ngay |
| POST | `/admin/users/{id}/unlock` | Mở khóa; xóa bộ đếm đăng nhập sai |
| POST | `/admin/users/{id}/reset-password` | Đặt lại mật khẩu tạm và bắt buộc đổi mật khẩu |
| GET | `/admin/users/{id}/activities` | Nhật ký của người dùng |
| GET | `/admin/roles` | Vai trò, số người dùng, danh sách quyền (chỉ đọc) |

Bổ sung cho người dùng: `POST /api/v1/auth/change-password` (mật khẩu hiện tại + mật khẩu mới) tắt `must_change_password` và đăng xuất các phiên khác. `UserPublic` trả thêm `must_change_password`.

**Luồng tạo tài khoản:** Admin nhập thông tin và chọn vai trò → backend băm mật khẩu tạm `123456789` bằng Argon2id → Admin bàn giao email và mật khẩu tạm → người dùng đăng nhập (`/auth/login`, JWT) → đổi mật khẩu (`/auth/change-password`).

### 3.3. Quy tắc an toàn

- Admin không thể tự khóa, tự xóa hay tự hạ vai trò của chính mình (`409 cannot_modify_self`).
- Không thể khóa, xóa hay hạ vai trò **quản trị viên đang hoạt động cuối cùng** (`409 last_admin`).
- Email (không phân biệt hoa thường) và mã định danh là duy nhất (`409 email_taken` / `code_taken`).
- Khóa, xóa, đổi vai trò hoặc đặt lại mật khẩu đều thu hồi phiên. `load_principal` từ chối access token đang dùng ngay ở request kế tiếp.
- Mọi thay đổi ghi vào `user_activity_logs` cùng transaction với thay đổi đó.
- Lỗi theo định dạng auth hiện có: `{"detail": {"code", "message"}}`, thông báo tiếng Việt.

### 3.4. Ánh xạ frontend

| UI (`types/user.ts`) | API |
| :--- | :--- |
| `student` / `officer` / `admin` | `STUDENT` / `ACADEMIC_STAFF` / `ADMIN` |
| `name` | `full_name` |
| `className`, `academicYear`, `dob` | `class_name`, `academic_year`, `date_of_birth` (ISO) |
| `gender` `Nam` / `Nữ` / `Khác` | `male` / `female` / `other` |
| `createdAt` / `createdTime` | định dạng từ `created_at` (ISO, múi giờ trình duyệt) |

Lớp gọi API mới là `services/adminUserService.ts` (dùng `authFetch`). Mock `userService.ts` và `userMockData.ts` sẽ bị loại bỏ; danh sách đơn vị cố định được giữ lại trong `data/departments.ts`.

### 3.5. Ngoài phạm vi

- Trang ma trận phân quyền `/admin/users/roles` vẫn chạy bằng mock: DB chỉ có 3 vai trò hệ thống và chưa có bảng quyền. Drawer chỉ hiển thị danh sách quyền đọc từ `GET /admin/roles`.
- Chưa có màn hình buộc đổi mật khẩu ở frontend. Backend đã trả cờ `must_change_password` và có endpoint đổi mật khẩu.
- Xuất CSV, thao tác hàng loạt, gửi email bàn giao.
