# 02 — Triển khai Quản lý người dùng (`/admin/users`)

> **Nhánh:** `feat/admin-user-management` · **Ngày:** 2026-10-25
> **Phạm vi:** Audit → API danh sách & thống kê → API CRUD → API vai trò, khóa/mở khóa, nhật ký → nối thống kê → bảng & bộ lọc → drawer chi tiết & form → vai trò & phân quyền → khóa/mở khóa → nhật ký hoạt động → kiểm thử tích hợp & rà soát cuối.
> **Thiết kế ban đầu:** [01-audit.md](01-audit.md).

## 1. Kết quả

| Hạng mục | Trạng thái | Bằng chứng |
| :--- | :--- | :--- |
| Migration `0002_user_admin` lên Supabase test | ✅ `0001_auth → 0002_user_admin (head)` | `npm run db:current` |
| API quản trị người dùng (13 endpoint) và `POST /auth/change-password` | ✅ | Test live trên schema tạm, E2E qua HTTP |
| Trang `/admin/users` dùng API thật, không còn mock | ✅ | `userService.ts` và `userMockData.ts` đã xóa |
| Luồng bàn giao: tạo tài khoản → mật khẩu tạm `123456789` → đăng nhập JWT → bắt buộc đổi mật khẩu | ✅ | E2E 30/30 |
| Kiểm thử tương đương CI (Python 3.11, không có `.env`) | ✅ ruff sạch, 421 passed / 48 skipped, 2 eval harness đạt | |
| Test live (Supabase, schema tạm mỗi test) | ✅ 44 passed trong lần chạy gộp cuối; 2 test của `test_admin_users_actions_live.py` lỗi kết nối (DNS, `getaddrinfo failed`) ở lần đó, nhưng đã pass trong lần chạy riêng file (6/6) | `AUTH_TEST_DATABASE_URL` |
| Frontend | ✅ 84/84 test Node, `next build` thành công, `next lint` chỉ còn 1 cảnh báo có từ trước (`AcademicChatWorkspace.tsx:254`) | |
| Thao tác trên giao diện bằng trình duyệt thật | ⚠️ Chưa thực hiện | Mới kiểm chứng ở tầng HTTP, typecheck, build và unit test |

## 2. Luồng tạo và bàn giao tài khoản

```text
Admin (/admin/users)                     API                                   Người dùng
 "Thêm người dùng": thông tin + vai trò
   ── POST /api/v1/admin/users ──────────▶ băm ADMIN_TEMP_PASSWORD (Argon2id)
                                           must_change_password = true
                                           ghi user_created vào nhật ký
   ◀── 201 {user, temporary_password} ──
 Hộp thoại "Tài khoản đã được tạo":
 email + mật khẩu tạm (nút sao chép) ───────── bàn giao ───────────────────────▶
                                                                POST /auth/login (JWT)
                                           ◀───────────────────────────────────
                                           user.must_change_password = true
                                                                PasswordChangeGate chặn app
                                                                POST /auth/change-password
                                           cờ bị tắt, đăng xuất các phiên khác
```

Khi admin đặt lại mật khẩu (`POST …/reset-password`), hệ thống làm lại đúng luồng trên: mật khẩu tạm, cờ bắt buộc đổi mật khẩu, thu hồi mọi phiên.

## 3. Backend

### 3.1. Database (Alembic `0002_user_admin`)

- `users`: thêm `date_of_birth`, `gender` (`male | female | other`), `must_change_password`, `created_by`, cùng index `users_created_at_idx`.
- Bảng mới `user_activity_logs(user_id, actor_id, action, details jsonb, ip_address, created_at)`.
  - Bật RLS và thu hồi quyền `anon` / `authenticated`.
  - Các giá trị `action`: `user_created`, `user_updated`, `role_changed`, `user_locked`, `user_unlocked`, `user_deleted`, `password_reset`, `password_changed`, `login`.
- Migration chỉ thêm, idempotent; downgrade cần `ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1`.

### 3.2. Endpoint (đều yêu cầu vai trò `ADMIN`)

| Method | Path | Ghi chú |
| :--- | :--- | :--- |
| GET | `/api/v1/admin/users` | `q` (tên, email, mã, đơn vị, SĐT; ký tự `%` `_` được hiểu đúng nghĩa đen), `role`, `status`, `department`, `created_from`, `created_to`, `page`, `page_size` ≤ 100, `sort_by` (`created_at`, `full_name`, `email`), `sort_order` |
| GET | `/api/v1/admin/users/stats` | Số lượng theo vai trò và trạng thái, tăng trưởng 30 ngày (`null` khi không có mốc so sánh), số lần khóa trong kỳ |
| GET | `/api/v1/admin/users/departments` | Các đơn vị đang có trong DB |
| POST | `/api/v1/admin/users` | 201 `{user, temporary_password}`; trùng email hoặc mã trả 409 `email_taken` / `code_taken` |
| GET / PATCH / DELETE | `/api/v1/admin/users/{id}` | PATCH chỉ sửa trường được gửi (không gồm vai trò, trạng thái, mật khẩu); DELETE là xóa mềm và thu hồi mọi phiên |
| PATCH | `/api/v1/admin/users/{id}/role` | Thu hồi phiên vì access token mang vai trò cũ |
| POST | `/api/v1/admin/users/{id}/lock` · `/unlock` | Khóa (lý do tùy chọn, tối đa 500 ký tự) thì thu hồi phiên ngay. Mở khóa áp dụng cho `locked` và `suspended`, đồng thời xóa bộ đếm đăng nhập sai |
| POST | `/api/v1/admin/users/{id}/reset-password` | Cấp lại mật khẩu tạm và thu hồi phiên |
| GET | `/api/v1/admin/users/{id}/activities` | Mới nhất trước, kèm tên người thực hiện; vẫn xem được sau khi tài khoản bị xóa mềm |
| GET | `/api/v1/admin/roles` | Vai trò, số tài khoản, danh sách quyền (`core/permissions.py`, chỉ mô tả RBAC đang áp dụng) |
| POST | `/api/v1/auth/change-password` | Cho mọi người dùng đã đăng nhập; mật khẩu mới không được trùng mật khẩu hiện tại hay mật khẩu tạm |

### 3.3. Quy tắc an toàn

- Admin không thể tự đổi vai trò, tự khóa, tự đặt lại mật khẩu hay tự xóa chính mình (`409 cannot_modify_self`).
- Có thêm chốt chặn `409 last_admin` khi thao tác sẽ loại bỏ quản trị viên đang hoạt động cuối cùng. Qua API hiện tại thì trường hợp này đã bị chặn sẵn bởi quy tắc trên; chốt chặn được giữ lại để bảo vệ các đường gọi khác sau này.
- Mọi thay đổi và mỗi lần đăng nhập đều được ghi `user_activity_logs` trong cùng transaction.
- Sau khi bị khóa, đổi vai trò, đặt lại mật khẩu hoặc xóa, token cũ bị từ chối ngay ở request kế tiếp (`load_principal` kiểm tra phiên và `token_version`).

## 4. Frontend

| Thành phần | Thay đổi |
| :--- | :--- |
| `lib/adminUsers.ts`, `services/adminUserService.ts` | Ánh xạ API ↔ UI, gọi API qua `authFetch`, lỗi dạng `ApiError` kèm thông báo tiếng Việt từ backend |
| `UserStatsCards` | Số liệu thật; tăng trưởng 30 ngày; tỷ lệ tính từ dữ liệu |
| `UserFiltersToolbar`, `UserTable`, `UserPagination` | Lọc, sắp xếp và phân trang phía server. Tìm kiếm có debounce 300 ms. Bộ lọc thời gian tạo hoạt động thật. Có trạng thái lỗi kèm "Thử lại". Nút "Bộ lọc nâng cao" (không có chức năng) đã bị gỡ |
| `UserFormDialog` | Bỏ trường trạng thái khi tạo; chọn ngày sinh; lỗi trùng email hoặc mã hiện ngay tại trường; khi sửa chỉ gửi trường thay đổi |
| `UserCredentialsDialog` | Bàn giao email và mật khẩu tạm sau khi tạo tài khoản hoặc đặt lại mật khẩu |
| `UserDetailSheet` | Không còn giá trị giả (`0987 654 321`, `12/05/2003`, …). Tab vai trò đọc từ API. Thêm đổi vai trò, đặt lại mật khẩu, khóa, xóa. Ẩn các thao tác này trên chính tài khoản của admin |
| `UserActivityTimeline` | Nhật ký từ API; tự tải lại khi `updated_at` của tài khoản thay đổi |
| `PasswordChangeGate` | Chặn ứng dụng cho tới khi người dùng đổi mật khẩu tạm |

## 5. Kiểm thử

| Bộ test | Nội dung |
| :--- | :--- |
| `test_user_admin_schema.py` | Model ORM khớp SQL `0002`; CHECK constraint khớp enum; migration chỉ thêm, idempotent, có RLS |
| `test_admin_users_unit.py` | 401 khi không có token cho cả 14 endpoint; validate đầu vào (email, vai trò, ngày sinh, cấm gửi `password` / `status` / `role` sai chỗ) |
| `test_admin_users_live.py` | Phân quyền 403; lọc, tìm kiếm, sắp xếp, phân trang; thống kê; ẩn tài khoản đã xóa mềm |
| `test_admin_users_crud_live.py` | Tạo tài khoản → đăng nhập bằng mật khẩu tạm; trùng email/mã; sửa (ghi log thay đổi); xóa mềm đăng xuất người dùng |
| `test_admin_users_actions_live.py` | Đổi vai trò, khóa/mở khóa (token, refresh, login), đổi mật khẩu và đặt lại, nhật ký, danh sách vai trò, ghi log đăng nhập |
| `tests/adminUserManagement.test.ts`, `tests/authClient.test.ts` | Ánh xạ, query, payload, service (fake fetch), `changePassword` |
| E2E HTTP (uvicorn + Supabase `public`, Origin `localhost:3000`) | 30 kiểm tra trên toàn bộ luồng; tài khoản thử được xóa hẳn sau khi chạy |

Chạy test live: đặt `AUTH_TEST_DATABASE_URL` (URL pooler IPv4 của Supabase, vì host trực tiếp chỉ có IPv6) rồi chạy `uv run pytest apps/api/tests -q`.

## 6. Lưu ý và việc còn lại

- **Mật khẩu tạm cố định `123456789`** được dùng theo yêu cầu. Mọi tài khoản vừa tạo hoặc vừa đặt lại đều đăng nhập được bằng mật khẩu này cho tới khi người dùng đổi. `PasswordChangeGate` buộc phải đổi ngay sau lần đăng nhập đầu, nhưng trong khoảng thời gian trước đó tài khoản vẫn dễ bị đoán. Môi trường thật nên đặt `ADMIN_TEMP_PASSWORD` khác, hoặc chuyển sang mật khẩu ngẫu nhiên cho từng tài khoản.
- Xóa mềm giữ lại email và mã định danh (index unique bao trùm cả bản ghi đã xóa), nên không tạo lại được tài khoản cùng email hay cùng mã.
- Trang ma trận phân quyền `/admin/users/roles` vẫn chạy bằng mock; DB chỉ có 3 vai trò hệ thống và chưa có bảng quyền.
- Chưa giới hạn tần suất cho `/auth/change-password` theo IP hay tài khoản. Endpoint này đòi access token hợp lệ.
- Thao tác hàng loạt (checkbox nhiều dòng) mới chỉ hiển thị số dòng đã chọn.
