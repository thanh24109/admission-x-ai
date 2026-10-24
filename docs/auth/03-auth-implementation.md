# 03 — Triển khai Auth: JWT, Refresh Rotation, RBAC, Frontend

> **Nhánh:** `feat/auth-jwt-rbac` · **Ngày:** 2026-10-24
> **Phạm vi:** Database & Migration → JWT Login & Access Token → Refresh Token Rotation & Logout → RBAC Backend → Login Frontend → Protected Routes → Refresh & Logout Frontend → Integration Test & Final Review.
> **Môi trường:** Supabase test (PostgreSQL 17, `db.nzfkbyveirvjwcxwtpvg.supabase.co`), đã được phép migrate và seed trực tiếp.

## 1. Kết quả

| Hạng mục | Trạng thái | Bằng chứng |
| :--- | :--- | :--- |
| Migration lên Supabase | ✅ `alembic upgrade head` → `0001_auth` | `npm run db:current` ra `0001_auth (head)` |
| Seed | ✅ 3 vai trò + 3 tài khoản dev (`admin@`, `staff@`, `student@dev.epu.local`) | `seed_dev_accounts --apply` |
| Backend (JWT, refresh, logout, RBAC) | ✅ | 30 test live trên Supabase, 33 unit test |
| Frontend (login, guard, refresh, logout) | ✅ | 70 test Node, `next build` thành công |
| Kiểm thử HTTP đầu-cuối (uvicorn + Supabase, giả lập trình duyệt `localhost:3000`) | ✅ 34/34 | CORS, cookie, RBAC theo cả 3 vai trò, rotation, logout |
| Lint | ✅ `ruff check` sạch; `next lint` chỉ còn 1 cảnh báo có từ trước (`AcademicChatWorkspace.tsx:254`) | |
| Thao tác trên giao diện bằng trình duyệt thật | ⚠️ Chưa thực hiện | Mới kiểm chứng ở tầng HTTP và unit test |

**Tổng số test backend:** 345 passed khi chạy cùng Supabase (1 test skip vì cần biến môi trường riêng). Trong CI không có DB thì các test live tự skip; còn lại 384 passed, 24 skipped.

## 2. Kiến trúc

```text
Trình duyệt (Next.js :3000)
  AuthProvider (lib/authContext.tsx)  ── access token chỉ trong bộ nhớ (lib/apiClient.ts)
    │  silent refresh khi tải trang, refresh chủ động trước khi hết hạn 60 s
    │  authFetch: gắn "Authorization: Bearer", gặp 401 thì refresh một lần rồi gửi lại
    ▼  credentials: "include"  (cookie epu_refresh_token: HttpOnly, SameSite=Lax, Path=/api/v1/auth)
FastAPI (:8000)  /api/v1/auth/*  →  services/auth_service.py  →  ORM  →  Supabase (public)
                 api/deps.py: get_current_user / get_optional_user / require_roles
```

## 3. Backend

### 3.1. Endpoint

| Method | Path | Xác thực | Kết quả |
| :--- | :--- | :--- | :--- |
| POST | `/api/v1/auth/login` | email + mật khẩu (`rememberMe`) | 200 `{access_token, token_type, expires_in: 900, user}` và set cookie refresh |
| POST | `/api/v1/auth/refresh` | cookie | 200 cấp token mới, xoay vòng cookie · 401 token không hợp lệ hoặc bị dùng lại · 409 `refresh_race` |
| POST | `/api/v1/auth/logout` | cookie (không bắt buộc) | 204, thu hồi cả lần đăng nhập (family), xóa cookie; gọi nhiều lần vẫn an toàn |
| POST | `/api/v1/auth/logout-all` | Bearer | 204, thu hồi mọi session, tăng `token_version` |
| GET | `/api/v1/auth/me` | Bearer | thông tin user |

Lỗi luôn có dạng `{"detail": {"code": "...", "message": "<tiếng Việt>"}}`. Các mã lỗi: `not_authenticated`, `invalid_token`, `invalid_credentials`, `account_locked` (423, kèm `Retry-After`), `account_disabled` (403), `invalid_refresh_token`, `refresh_token_reuse`, `refresh_race` (409), `forbidden`, `bad_origin`, `auth_unavailable` (503).

### 3.2. Token

- **Access token:** JWT HS256, sống 15 phút.
  - Claims: `sub`, `sid` (id của session), `role`, `ver` (= `users.token_version`), `typ=access`, `jti`, `iat`, `nbf`, `exp`, `iss`, `aud`.
  - Chỉ chấp nhận đúng thuật toán đã cấu hình. Token dùng `alg=none`, sai `iss`/`aud`/`typ`, hoặc bị sửa nội dung đều bị từ chối (có test).
  - `JWT_SECRET` phải dài ít nhất 32 ký tự. Nếu thiếu, `/login` và `/refresh` trả 503 **trước khi** ghi bất cứ gì vào DB.
- **Refresh token:** chuỗi ngẫu nhiên 256-bit, sống 7 ngày, không phải JWT. DB chỉ lưu SHA-256 của nó (có ràng buộc CHECK).
- **Kiểm tra mỗi request** (`load_principal`): user còn hoạt động và chưa bị xóa; `token_version` khớp; vai trò khớp claim; session tồn tại và chưa hết hạn. Session đã bị thu hồi vì `rotated` vẫn được chấp nhận nếu lần đăng nhập đó (family) còn sống. Nhờ vậy:
  - đổi vai trò, khóa tài khoản hay logout-all có hiệu lực ngay lập tức;
  - logout cũng vô hiệu hóa ngay access token của lần đăng nhập đó.

### 3.3. Refresh rotation

1. Mỗi lần refresh: dòng session cũ được đánh dấu `revoked_reason='rotated'` và `replaced_by_id` trỏ sang dòng mới. Hai dòng dùng chung `family_id` và **cùng `expires_at`**, nên rotation không kéo dài phiên quá 7 ngày kể từ lúc đăng nhập.
2. **Token cũ bị dùng lại sau 20 giây:** coi là bị đánh cắp. Toàn bộ family bị thu hồi (`reuse_detected`), kể cả token mới nhất và access token tương ứng.
3. **Token cũ bị dùng lại trong vòng 20 giây** (ví dụ hai tab refresh cùng lúc): trả 409 `refresh_race` và **giữ nguyên** cookie, vì tab kia đã nhận cookie mới. Frontend chờ 300 ms rồi thử lại một lần.
4. Dòng session được khóa bằng `SELECT … FOR UPDATE`, nên hai request song song không thể cùng xoay vòng một token.
5. Lựa chọn "ghi nhớ đăng nhập" lưu ở `auth_sessions.is_persistent`. Có tick thì cookie có `Max-Age` (thời gian còn lại của phiên); không tick thì là cookie theo phiên trình duyệt. Thuộc tính này được giữ nguyên qua các lần xoay vòng.

### 3.4. Đăng nhập an toàn

- Email không phân biệt hoa thường. Sai email hay sai mật khẩu đều trả cùng một câu trả lời; khi email không tồn tại, server vẫn verify với một hash giả để thời gian phản hồi không lộ thông tin.
- Sai 5 lần thì khóa 15 phút (`failed_login_count`, `locked_until`). Mật khẩu được băm lại nếu tham số Argon2 thay đổi.
- Các endpoint dùng cookie (`login`, `refresh`, `logout`, `logout-all`) từ chối header `Origin` không nằm trong `API_CORS_ORIGINS`, bổ sung cho `SameSite=Lax`.
- Cookie có cờ `Secure` ở mọi môi trường trừ `APP_ENV=development`. Có thể ghi đè bằng `REFRESH_COOKIE_SECURE`.

### 3.5. RBAC

| Endpoint | STUDENT | ACADEMIC_STAFF | ADMIN | Khách |
| :--- | :---: | :---: | :---: | :---: |
| `POST /chat` | ✅ | ✅ | ✅ | ✅ (identity lấy từ token; `candidate_id` client gửi bị bỏ qua) |
| `GET /conversations` | ✅ | ✅ | ✅ | 401 |
| `POST /handovers` | ✅ | ✅ | ✅ | 401 |
| `GET /handovers` | 403 | ✅ | ✅ | 401 |
| `GET /metrics` | 403 | 403 | ✅ | 401 |

`require_roles(RoleCode.X, ...)` là dependency dùng chung. Các dependency kiểm tra token **trước** rồi mới mở session DB, nên request thiếu token luôn nhận 401 kể cả khi DB chưa được cấu hình.

## 4. Frontend

| File | Vai trò |
| :--- | :--- |
| `src/lib/apiClient.ts` | `createAuthClient`: login, refresh (gộp các lần gọi đồng thời thành một, tự retry khi gặp 409), logout, logoutAll, `fetchWithAuth`. TypeScript thuần nên test được bằng Node |
| `src/lib/authRoles.ts` | Ánh xạ `STUDENT → CANDIDATE` (tên cũ của khu vực sinh viên), trang chính theo vai trò, `safeNextPath` (chặn open redirect) |
| `src/lib/auth.ts` | Instance `authClient` dùng chung; giữ nguyên `register` và `requestPasswordReset` |
| `src/lib/authContext.tsx`, `src/types/auth.ts` | `AuthProvider`/`useAuth`. **Đã xóa hoàn toàn mock auth** (`NEXT_PUBLIC_ENABLE_MOCK_AUTH`, user giả lưu trong localStorage, `MockRouteGuard`); key localStorage cũ được tự xóa khi tải trang. Header, sidebar và chat hiển thị user thật, và nút Đăng xuất luôn gọi logout thật (trước đây chỉ hoạt động với phiên mock) |
| `src/components/auth/RouteGuard.tsx` | Guard thật cho `/admin`, `/staff`, `/candidate` (sửa rủi ro §8.2 của audit) |
| `LoginForm.tsx` | Gọi `login()`, hiển thị thông báo lỗi của backend, chuyển hướng theo `?next=` nếu an toàn, nếu không thì về trang chính của vai trò |
| Chat workspaces | Dùng `authFetch`; không còn gửi `candidate_id` |

**Không làm `middleware.ts` phía Next:** cookie refresh có `Path=/api/v1/auth`, nên các trang `/admin` của Next không đọc được nó. Việc bảo vệ thực sự nằm ở API; `RouteGuard` chỉ phục vụ trải nghiệm người dùng.

## 4b. Demo Quick Login (tài khoản đã seed)

Dùng để demo nhanh: trên `/login` có khung **"Demo Quick Login"** với 3 nút Admin / Cán bộ học vụ / Sinh viên. Bấm vào là **đăng nhập thật** vào các tài khoản đã seed, kèm access token và refresh cookie như đăng nhập bằng mật khẩu.

| | |
| :--- | :--- |
| Bật | `APP_ENV=development` **và** `DEMO_LOGIN_ENABLED=true` (chỉ cấu hình ở backend, không cần biến `NEXT_PUBLIC_*`) |
| Endpoint | `GET /api/v1/auth/demo-accounts` → danh sách vai trò và email · `POST /api/v1/auth/demo-login {role, rememberMe}` |
| Khi tắt | Cả 2 endpoint trả 404 như thể không tồn tại, kể cả khi DB chưa cấu hình; khung đăng nhập nhanh tự ẩn |
| An toàn | Mật khẩu không bao giờ xuống trình duyệt. Server chỉ đăng nhập vào đúng email trong `DEV_*_EMAIL`, và chỉ khi tài khoản đó thật sự có vai trò được yêu cầu và đang hoạt động; nếu không thì trả 404 `demo_account_unavailable`. Vẫn kiểm tra `Origin` như các endpoint dùng cookie khác |
| Component | `src/components/auth/DemoQuickLogin.tsx` (thay cho `DevelopmentQuickLogin` dùng mock trước đây) |

## 5. Vận hành

```bash
npm run db:migrate:sql        # xem SQL, không kết nối DB
npm run db:migrate            # upgrade head lên DATABASE_URL
npm run seed:dev -- --apply   # cần APP_ENV=development và DEV_*_PASSWORD
npm run dev                   # API :8000 + web :3000; mở http://localhost:3000/login (không dùng 127.0.0.1)
```

- `.env` local đã được thêm `JWT_SECRET` và `DEV_*_PASSWORD`, sinh ngẫu nhiên; file này đã gitignore. **Mật khẩu tài khoản dev nằm trong `.env`.**
- Môi trường khác cần sinh `JWT_SECRET` riêng. Đổi `JWT_SECRET` sẽ làm mọi access token hiện có hết hiệu lực; refresh token vẫn dùng được.
- Nếu web và API chạy trên hai domain khác nhau ở production, phải dùng HTTPS kèm `REFRESH_COOKIE_SAMESITE=none`. Tốt hơn là dùng rewrite trong Next để `/api/v1/*` cùng origin với web.

## 6. Sự cố phát hiện trong quá trình làm

1. **CHECK `auth_sessions_revoked_chk` để lọt NULL.** Khi `revoked_at` có giá trị nhưng `revoked_reason` là NULL, `NULL IN (...)` cho kết quả NULL, và CHECK coi là hợp lệ. Test live phát hiện lỗi này trước khi migrate `public`; đã thêm `revoked_reason is not null`.
2. **Test ghi nhầm vào `public`.** Schema tạm có `search_path` chứa `public`, nên Alembic thấy `public.alembic_version` đã ở head và bỏ qua upgrade, rồi ORM ghi vào `public.users`.
   - Dữ liệu bị lọt: 3 user `@test.epu.local` và 5 session. Đã xóa (session tự xóa theo cascade) và kiểm tra lại: `public` chỉ còn 3 tài khoản dev.
   - Đã sửa: `search_path` của test chỉ gồm schema tạm, fixture kiểm tra `current_schema()`, và flow test kiểm tra bảng nằm đúng schema trước khi chạy.
3. **Engine bị gắn với event loop đã đóng.** Dependency `get_session_factory` ban đầu viết sync nên chạy trong threadpool, khiến `init_db()` không ghi nhận được event loop. Đã chuyển sang `async def`.

## 7. Còn lại / rủi ro

- Chưa có endpoint đăng ký, quên mật khẩu, đặt lại mật khẩu và xác minh email; các trang UI tương ứng vẫn báo "đang bảo trì".
- Chưa có rate limit theo IP; hiện mới có khóa theo tài khoản. Thông báo khóa (423) cho biết tài khoản tồn tại; đây là đánh đổi để người dùng thật hiểu vì sao không đăng nhập được.
- Mỗi request có token tốn 2–3 truy vấn để nạp user và session. Có thể cache nếu tải lớn.
- Các trang dữ liệu (quản lý user, vai trò, handover của staff) vẫn đọc mock data. Cần nối API ở các task sau.
- Khách vẫn gọi `/chat` được (theo yêu cầu cũ). Nếu muốn bắt buộc đăng nhập, chỉ cần đổi `get_optional_user` thành `get_current_user`.
- Mỗi lần tải trang, khách vãng lai gọi `/auth/refresh` một lần và nhận 401. Lỗi này vô hại nhưng có thể thấy trong log.
