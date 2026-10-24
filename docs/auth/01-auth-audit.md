# 01 — Audit hệ thống Authentication hiện tại

> **Phạm vi:** Chỉ audit, chưa triển khai JWT, chưa chỉnh sửa database.
> **Nhánh:** `feat/auth-jwt-rbac` (từ commit `0dd70a5`, đã chứa toàn bộ nội dung `origin/main` cùng UI quản lý người dùng).
> **Ngày audit:** 2026-10-24.
> **Phương pháp:** Đọc mã nguồn, migration và lockfile trong repo. Không kết nối tới database thật nên schema thực tế trên Supabase có thể khác migration.

---

## 1. Tóm tắt nhanh

| Hạng mục | Trạng thái |
| :--- | :--- |
| Backend auth (endpoint, JWT, băm mật khẩu, dependency) | **Không có**. Toàn bộ API đều public. |
| Bảng Users / Roles / Permissions / Sessions trong DB | **Không có**. Migration chỉ có bảng tài liệu, chunk, `candidate_profiles` và `handovers`. |
| Supabase Auth | **Không dùng**. Dự án chỉ dùng Supabase như một PostgreSQL (SQLAlchemy + asyncpg qua `DATABASE_URL`). |
| Frontend login/register/forgot/reset UI | **Đã có UI**. Gọi `/api/v1/auth/*` nhưng backend chưa có các endpoint này, nên luôn báo lỗi. |
| Mock auth (3 vai trò) | **Đã có**. Lưu trong localStorage, chỉ bật khi `NODE_ENV=development` và `NEXT_PUBLIC_ENABLE_MOCK_AUTH=true`. |
| Route guard | **Chỉ là mock**. Khi tắt mock, guard **cho qua mọi request**, nên `/admin` và `/staff` không được bảo vệ. |
| UI RBAC (vai trò, ma trận quyền, quản lý người dùng) | **Đã có**, dữ liệu mock in-memory. |

**Kết luận:** Phải xây mới gần như toàn bộ phía backend. Phía frontend có thể giữ phần lớn UI và interface của context auth, nhưng cần thay nguồn dữ liệu (mock sang API thật), thay route guard và thống nhất bộ mã vai trò.

---

## 2. Kiến trúc hiện tại

```text
Trình duyệt (Next.js :3000)
 ├─ RootLayout → MockAuthProvider (localStorage "epu_mock_auth_session")
 │    └─ AdminLayout / StaffLayout / CandidateLayout → MockRouteGuard(requiredRole)
 │         • Mock BẬT  → kiểm tra role, chuyển hướng nếu sai
 │         • Mock TẮT  → render children, KHÔNG kiểm tra gì
 ├─ LoginForm / RegisterForm / forgot / reset / verify-email
 │    └─ lib/auth.ts (AuthService) → fetch(NEXT_PUBLIC_API_URL + /api/v1/auth/*)  ──✗ 404
 └─ Chat workspace → POST /api/v1/chat { message, candidate_id = user.id (client tự gửi) }

FastAPI (:8000)
 ├─ CORS: allow_origins = API_CORS_ORIGINS, allow_credentials = True
 ├─ /health, /health/db
 └─ /api/v1/{chat, conversations, handovers, metrics}   ← không có Depends xác thực nào
      └─ handovers lưu trong list in-memory (_HANDOVERS)

PostgreSQL (Supabase) — supabase/migrations/0001_init.sql
 └─ admission_documents, admission_chunks, candidate_profiles, handovers  (không có bảng auth)
```

### 2.1. Backend

- **Endpoint:** chỉ có `chat`, `conversations` (trả về rỗng), `handovers` (in-memory), `metrics` (toàn `None`). Chưa có `/auth/*`.
- **User model:** chưa có. `ChatRequest.candidate_id: str | None` do client tự gửi lên, server không kiểm chứng.
- **Database:** `app/db/session.py` tạo async engine **chỉ khi** có `DATABASE_URL`. Nếu không có thì chạy ở "disconnected mode". `get_db()` là dependency có sẵn và chưa được route nào dùng.
- **Băm mật khẩu và JWT:** chưa có thư viện nào. `uv.lock` không có `pyjwt`, `python-jose`, `passlib`, `bcrypt`, `argon2-cffi`, `pwdlib` hay `supabase`. `cryptography` chỉ là dependency gián tiếp.
- **Config:** `core/config.py` đọc các key Supabase (`SUPABASE_URL`, publishable/secret/anon/service-role) nhưng chỉ dùng để báo cáo trong `db/supabase.py`. Chưa có `JWT_SECRET` hay cấu hình TTL.

### 2.2. Frontend

- **`lib/mockAuth.tsx`:** `MockAuthProvider` và `useMockAuth()` cung cấp `user, role, isAuthenticated, isMock, isLoading, isMockEnabled, loginAsAdmin/Candidate/Staff, logout`. Có hơn 10 component đang dùng (header, sidebar, chat workspace, dashboard welcome).
- **`components/auth/MockRouteGuard.tsx`:** guard phía client, chạy trong `useEffect`. Khi tắt mock thì `return children`.
- **`lib/auth.ts` (`AuthService`):** `login`, `register` (luôn gửi `role: "candidate"`), `requestPasswordReset` (luôn trả success để chống dò email). Token trong `AuthResponse.token?` chưa được lưu ở đâu. `currentUser` chỉ nằm trong bộ nhớ của instance.
- **Chuyển hướng sau đăng nhập:**
  - `getRedirectPathForRole`: `admin → /admin`, `staff → /staff`, `candidate → /candidate`.
  - `MockRouteGuard` và `mockAuth`: `ADMIN → /admin`, `ACADEMIC_STAFF → /staff/dashboard`, `CANDIDATE → /candidate`.
- **API client:** không có client dùng chung. Mỗi nơi tự `fetch`, không gửi `Authorization` và không gửi `credentials: "include"`. `documentDetailService.ts` gọi `/api/documents/...` tương đối (Next không có route `/api`).
- **State:** `store/useAppStore.ts` (zustand) không chứa state auth.
- **Next middleware:** chưa có `middleware.ts`.

---

## 3. File liên quan

### Backend
| File | Vai trò |
| :--- | :--- |
| `apps/api/app/main.py` | Đăng ký router, CORS (`allow_credentials=True`), lifespan DB |
| `apps/api/app/core/config.py` | Settings (Supabase keys, `DATABASE_URL`, pool). Cần thêm cấu hình JWT |
| `apps/api/app/db/session.py` | Async engine, `get_db()` có thể tái sử dụng |
| `apps/api/app/db/supabase.py` | Chỉ báo cáo cấu hình, không tạo client |
| `apps/api/app/api/routes/{chat,conversations,handovers,metrics}.py` | Route public, chưa có dependency xác thực |
| `apps/api/app/schemas/chat.py` | `candidate_id` do client gửi |
| `apps/api/pyproject.toml`, `uv.lock` | Chưa có thư viện auth |
| `supabase/migrations/0001_init.sql` | Migration duy nhất, không có bảng auth |
| `.env.example` | Có key Supabase và `NEXT_PUBLIC_ENABLE_MOCK_AUTH`, chưa có biến JWT |

### Frontend
| File | Vai trò |
| :--- | :--- |
| `apps/web/src/app/layout.tsx` | Bọc toàn app bằng `MockAuthProvider` |
| `apps/web/src/lib/mockAuth.tsx`, `src/types/mockAuth.ts` | Context mock, kiểu `MockRole`, 3 user mock |
| `apps/web/src/lib/auth.ts` | `AuthService`, kiểu `UserRole`, `getRedirectPathForRole` |
| `apps/web/src/components/auth/MockRouteGuard.tsx` | Guard theo vai trò (chỉ khi bật mock) |
| `apps/web/src/components/auth/{LoginForm,RegisterForm,DevelopmentQuickLogin}.tsx` | UI xác thực |
| `apps/web/src/app/{login,register,forgot-password,reset-password,verify-email}/page.tsx` | Các trang xác thực |
| `apps/web/src/components/{admin,staff,candidate}/layout/*Layout.tsx` | Gắn guard theo khu vực |
| `apps/web/src/types/{user,role,permission}.ts` | Kiểu dữ liệu của UI quản trị RBAC |
| `apps/web/src/data/{userMockData,roleMockData}.ts` | Mock users, 5 vai trò, 10 nhóm quyền, audit log |
| `apps/web/src/services/{userService,roleService}.ts` | Service in-memory |
| `apps/web/src/components/chat/{Candidate,Academic}ChatWorkspace.tsx` | Gửi `candidate_id = user.id` |
| `apps/web/next.config.ts` | Nạp `.env` gốc, inject `NEXT_PUBLIC_ENABLE_MOCK_AUTH`, `NEXT_PUBLIC_API_URL` |
| `apps/web/tests/{academicStaffAuth,adminUserManagement}.test.ts` | Test dựa trên `MockRole` và mock data |

### Tài liệu
- `docs/academic-staff/implementation-report.md`: đã ghi nhận `Backend Auth Middleware: MISSING` và `Bảng Users/Roles/Permissions: MISSING`. Tài liệu này từng gợi ý dùng Supabase Auth với claim `user_role`, khác với phương án JWT tự quản lý ở mục 5.

---

## 4. Chức năng đã có / còn thiếu

| Chức năng | Backend | Frontend |
| :--- | :--- | :--- |
| Đăng nhập email/mật khẩu | ❌ Thiếu | ✅ UI, ❌ chưa nối được |
| Đăng ký (sinh viên tự đăng ký) | ❌ | ✅ UI, ép `role=candidate` |
| Quên / đặt lại mật khẩu | ❌ | ✅ UI (`/forgot-password`, `/reset-password?token=`) |
| Xác minh email | ❌ | ⚠️ UI, nút "gửi lại" đang gọi nhầm `requestPasswordReset` |
| Access token / refresh token | ❌ | ❌ (không lưu token, không tự refresh) |
| Đăng xuất / thu hồi phiên | ❌ | ⚠️ Chỉ xóa localStorage mock |
| `/auth/me` khôi phục phiên khi tải lại trang | ❌ | ⚠️ Chỉ khôi phục mock từ localStorage |
| Guard route phía server | ❌ (không có `Depends`) | ❌ (không có middleware) |
| Guard route phía client | — | ⚠️ Chỉ khi bật mock |
| RBAC vai trò và ma trận quyền | ❌ | ✅ UI + mock (5 vai trò, 10 nhóm, khóa `${group}:${action}`) |
| Quản lý người dùng (CRUD, khóa, đổi vai trò) | ❌ | ✅ UI + mock |
| Audit log đăng nhập / quản trị | ❌ | ⚠️ Chỉ mock `MOCK_AUDIT_LOGS` cho vai trò |
| Rate limit / khóa tài khoản khi sai mật khẩu | ❌ | ❌ |

---

## 5. Phương án JWT: Access 15 phút + Refresh 7 ngày

### 5.1. Quyết định nền tảng

**Tự quản lý auth trong FastAPI** (không dùng Supabase Auth) vì:

- Dự án đang chỉ dùng Supabase như PostgreSQL. Không có SDK Supabase ở cả backend lẫn frontend.
- UI đã có mô hình vai trò và quyền riêng (ma trận 10 nhóm), quản lý trực tiếp trong DB của ứng dụng sẽ đơn giản hơn so với ánh xạ sang `auth.users` và custom claims.
- Có thể kiểm thử offline bằng pytest giống phần còn lại của backend.

*Phương án thay thế:* dùng Supabase Auth và chỉ xác minh JWT của Supabase ở backend. Phương án này tiết kiệm phần mật khẩu, email và reset, nhưng TTL refresh do Supabase cấu hình, khó đạt đúng yêu cầu "Refresh 7 ngày + rotation" theo thiết kế riêng, và cần đồng bộ `auth.users` với bảng `users`. Nhóm cần chốt trước khi triển khai.

### 5.2. Token

| | Access token | Refresh token |
| :--- | :--- | :--- |
| Dạng | JWT ký **HS256** (khóa `JWT_SECRET` ≥ 32 byte; có thể chuyển sang RS256 về sau) | Chuỗi ngẫu nhiên 256-bit (opaque), **không phải JWT** |
| TTL | **15 phút** | **7 ngày** (tuyệt đối, tính từ lúc đăng nhập; rotation không gia hạn quá mốc này) |
| Claims | `sub` (user id), `role`, `perms_ver`/`token_version`, `sid` (session id), `jti`, `iat`, `exp`, `iss`, `aud`, `typ="access"` | — |
| Lưu ở server | Không lưu (stateless) | Lưu **SHA-256 hash** trong `auth_sessions` |
| Lưu ở client | **Trong bộ nhớ** (React context), không lưu localStorage | Cookie `HttpOnly; Secure; SameSite=Lax` (hoặc `Strict`), `Path=/api/v1/auth` |
| Gửi kèm | `Authorization: Bearer <token>` | Trình duyệt tự gửi cookie khi gọi `/api/v1/auth/refresh` và `/logout` |

**Rotation và phát hiện tái sử dụng:** mỗi lần `/refresh` sẽ thu hồi token cũ, cấp token mới cùng `family_id` và ghi `replaced_by`. Nếu một refresh token đã bị thu hồi lại được dùng thì thu hồi **cả family** (có dấu hiệu bị đánh cắp) và ghi audit.

**Thu hồi tức thời:** khi khóa tài khoản, đổi mật khẩu hoặc đổi vai trò thì tăng `users.token_version` và thu hồi mọi session. Access token cũ hết hiệu lực trong tối đa 15 phút. Nếu cần chặn ngay, `get_current_user` có thể so `token_version` với DB (thêm 1 truy vấn mỗi request, có thể cache ngắn).

### 5.3. Endpoint đề xuất (`/api/v1/auth`)

| Method | Path | Mô tả |
| :--- | :--- | :--- |
| POST | `/auth/login` | Email + mật khẩu. Trả `{ access_token, expires_in, user }` và set cookie refresh |
| POST | `/auth/refresh` | Đọc cookie, xoay vòng token. Trả access token mới |
| POST | `/auth/logout` | Thu hồi session hiện tại, xóa cookie |
| POST | `/auth/logout-all` | Thu hồi mọi session của user |
| GET | `/auth/me` | Thông tin user, vai trò và danh sách quyền |
| POST | `/auth/register` | Chỉ tạo vai trò sinh viên; server **bỏ qua** trường `role` client gửi |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Giai đoạn sau (cần email và bảng token reset); luôn trả 200 để chống dò email |

Response JSON nên dùng các trường mà frontend đang mong đợi (`AuthResponse { user, token }`). Có thể đổi tên `token` thành `access_token` và cập nhật `lib/auth.ts` cùng lúc.

### 5.4. Dependency FastAPI

- `get_current_user` đọc Bearer token, xác minh chữ ký, `exp`, `iss`, `aud`, `typ`, rồi nạp user. Trả 401 nếu sai, 403 nếu tài khoản bị khóa.
- `get_optional_user` dùng cho `/chat` khi khách vẫn được hỏi.
- `require_roles(*codes)` và `require_permission("users.view_list")` dựa trên `role_permissions`.
- Áp dụng: `GET /handovers` cần `ACADEMIC_STAFF` hoặc `ADMIN`; `/metrics` cần `ADMIN`; `/chat` lấy `user_id` từ token thay vì `candidate_id` client gửi.

### 5.5. Mật khẩu và chống tấn công

- Băm bằng **Argon2id** (`pwdlib[argon2]` hoặc `argon2-cffi`), có rehash khi tham số thay đổi.
- Mật khẩu tối thiểu 8 ký tự ở server. Form login hiện đang cho phép 6 ký tự, cần thống nhất.
- Đếm số lần sai và khóa tạm thời (`failed_login_count`, `locked_until`); rate limit theo IP và email cho `/login`.
- Thông báo lỗi chung chung ("Email hoặc mật khẩu không đúng"). So sánh với một hash giả khi email không tồn tại để thời gian phản hồi không lộ thông tin.
- CSRF cho `/refresh` và `/logout`: cookie `SameSite` kết hợp kiểm tra `Origin` hoặc header `X-Requested-With`.

### 5.6. Frontend

- Thay `MockAuthProvider` bằng một `AuthProvider` **giữ nguyên interface** (`user, role, isAuthenticated, isLoading, logout`, …) để các component đang dùng `useMockAuth` không phải sửa nhiều. Mock trở thành một nguồn dữ liệu chỉ dùng trong dev, sau cùng một interface.
- Khi tải trang: gọi `/auth/refresh` rồi `/auth/me` để khôi phục phiên.
- Thêm API client dùng chung: tự gắn Bearer token; khi gặp 401 thì gọi refresh một lần (gộp các request đang chờ để chỉ refresh một lần) rồi thử lại; nếu refresh cũng thất bại thì đăng xuất.
- Route guard dùng role thật. Có thể thêm `middleware.ts` kiểm tra sự tồn tại của cookie phiên để chuyển hướng sớm, **chỉ phục vụ trải nghiệm**. Việc kiểm tra quyền thực sự luôn do backend đảm nhận.
- Dùng một bảng ánh xạ chuyển hướng thống nhất cho mọi vai trò.
- Khuyến nghị cấu hình `rewrites` trong Next để `/api/v1/*` trỏ sang FastAPI. Trình duyệt sẽ coi đó là cùng origin, nên cookie refresh và CORS đều đơn giản.

---

## 6. Đề xuất schema Users / Roles / Sessions

> Đây là **bản đề xuất**, chưa tạo migration. Khi triển khai sẽ đặt trong `supabase/migrations/0002_auth_rbac.sql`.

```sql
-- Nên đặt trong schema riêng (ví dụ app_auth) hoặc BẬT RLS để tránh lộ qua Supabase Data API
create extension if not exists citext;

create table roles (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,          -- ADMIN | ACADEMIC_STAFF | LECTURER | STUDENT | GUEST
  name        text not null,
  description text,
  is_system   boolean not null default false, -- vai trò hệ thống không được xóa
  status      text not null default 'active' check (status in ('active','inactive')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table permissions (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,          -- 'users.view_list', 'rag.upload', 'cms:edit', ...
  group_code  text not null,                 -- overview, chat, rag, cms, users, monitoring, ...
  action      text not null check (action in ('view','create','edit','delete')),
  name        text not null,
  description text
);

create table role_permissions (
  role_id       uuid not null references roles(id) on delete cascade,
  permission_id uuid not null references permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table users (
  id                  uuid primary key default gen_random_uuid(),
  email               citext not null unique,
  password_hash       text not null,
  full_name           text not null,
  code                text unique,           -- SV20230001 / CB0001 / ADMIN01
  phone               text,
  department          text,
  class_name          text,
  academic_year       text,
  status              text not null default 'active'
                      check (status in ('active','suspended','locked')),
  email_verified_at   timestamptz,
  failed_login_count  int not null default 0,
  locked_until        timestamptz,
  token_version       int not null default 0,
  password_changed_at timestamptz,
  last_login_at       timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  deleted_at          timestamptz
);

create table user_roles (                    -- M:N để mở rộng; MVP mỗi user 1 vai trò chính
  user_id     uuid not null references users(id) on delete cascade,
  role_id     uuid not null references roles(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references users(id),
  primary key (user_id, role_id)
);

create table auth_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references users(id) on delete cascade,
  family_id          uuid not null,
  refresh_token_hash text not null unique,   -- SHA-256, không lưu token gốc
  user_agent         text,
  ip_address         inet,
  created_at         timestamptz not null default now(),
  last_used_at       timestamptz,
  expires_at         timestamptz not null,   -- created_at + 7 ngày
  revoked_at         timestamptz,
  revoked_reason     text,                   -- logout | rotated | reuse_detected | admin | password_change
  replaced_by        uuid references auth_sessions(id)
);
create index on auth_sessions (user_id) where revoked_at is null;
create index on auth_sessions (family_id);

create table auth_audit_logs (
  id         bigserial primary key,
  user_id    uuid references users(id) on delete set null,
  actor_id   uuid references users(id) on delete set null,
  event      text not null,                  -- login_success | login_failed | refresh | logout | reuse_detected | role_changed ...
  ip_address inet,
  user_agent text,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
```

**Liên kết với bảng sẵn có:** cột `candidate_profiles.candidate_id uuid` hiện chưa có FK. Có thể trỏ sang `users.id` khi dữ liệu sạch. Bảng `handovers` nên thêm `requester_id` và `assignee_id` tham chiếu `users` (thuộc task khác).

**Seed:** 5 vai trò hệ thống và các quyền lấy từ `PERMISSION_GROUPS` (khóa `${group}:${action}` của UI tương ứng với `permissions.code`), cộng một tài khoản admin khởi tạo đọc từ biến môi trường, không hard-code mật khẩu.

---

## 7. Tái sử dụng / Bổ sung / Thay thế

| Thành phần | Quyết định | Ghi chú |
| :--- | :--- | :--- |
| `db/session.py` (`get_db`, engine) | **Tái sử dụng** | Dùng cho repository users/sessions |
| `core/config.py` | **Bổ sung** | `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, `ACCESS_TOKEN_TTL=900`, `REFRESH_TOKEN_TTL=604800`, cấu hình cookie |
| CORS trong `main.py` | **Tái sử dụng** | Đã có `allow_credentials=True` và danh sách origin cụ thể; cần thêm domain production |
| Router `/api/v1/auth`, security, dependencies, schemas, models | **Bổ sung mới** | Hiện chưa có |
| `routes/handovers.py`, `metrics.py`, `chat.py` | **Bổ sung dependency** | Thêm `require_roles` / `get_optional_user`; bỏ `candidate_id` do client gửi |
| Migration auth/RBAC | **Bổ sung mới** | `0002_auth_rbac.sql` |
| UI login/register/forgot/reset/verify | **Tái sử dụng** | Chỉ chỉnh payload, response và xử lý lỗi |
| `lib/auth.ts` | **Thay thế phần lõi** | Lưu access token trong bộ nhớ, refresh, `me`, logout; dùng bảng ánh xạ chuyển hướng thống nhất |
| `MockAuthProvider` / `useMockAuth` | **Thay thế bằng `AuthProvider`** (giữ interface) | Mock chỉ là adapter dùng trong dev; vẫn giữ điều kiện bật kép |
| `MockRouteGuard` | **Thay thế** | Guard dùng role thật; **không còn** tình trạng cho qua khi tắt mock |
| `DevelopmentQuickLogin` | **Giữ** | Chỉ hoạt động trong dev mode |
| `types/{user,role,permission}.ts`, UI RBAC | **Tái sử dụng** | Chuẩn hóa mã vai trò (mục 8.1), sau đó nối `userService` và `roleService` với API |
| API client dùng chung | **Bổ sung mới** | Bearer token, tự refresh khi 401, `credentials: "include"` cho các call auth |

---

## 8. Rủi ro tương thích

### 8.1. Bốn bộ mã vai trò không thống nhất (mức độ cao)

| Nơi | Giá trị |
| :--- | :--- |
| `lib/auth.ts` (`UserRole`) | `candidate`, `staff`, `admin` |
| `types/mockAuth.ts` (`MockRole`) | `ADMIN`, `CANDIDATE`, `ACADEMIC_STAFF` |
| `types/user.ts` (`UserRoleType`) | `student`, `officer`, `admin` |
| `types/role.ts` / `roleMockData` (`RoleCode`) | `admin`, `academic_officer`, `lecturer`, `student`, `guest` |

**Đề xuất:** chọn một bộ mã chuẩn ở backend (ví dụ `ADMIN`, `ACADEMIC_STAFF`, `LECTURER`, `STUDENT`, `GUEST`) và một hàm ánh xạ duy nhất ở frontend. `CANDIDATE` là tên cũ, tương ứng với `STUDENT`. Route `/candidate/*` được giữ nguyên theo quy ước của repo.

### 8.2. Guard cho qua khi tắt mock (mức độ cao, liên quan bảo mật)

`MockRouteGuard` trả `children` khi `isMockEnabled=false`, nên trên bản production ai cũng mở được `/admin` và `/staff`. Hiện các trang này chỉ hiển thị mock data nên thiệt hại thấp. Tuy nhiên, khi nối API thật mà chưa thay guard và chưa bảo vệ backend thì dữ liệu sẽ lộ. **Phải bảo vệ backend trước hoặc cùng lúc với việc nối UI.**

### 8.3. API backend đang public

`GET /api/v1/handovers` trả toàn bộ yêu cầu hỗ trợ cho bất kỳ ai. Thêm RBAC sẽ làm các client đang gọi không kèm token bị 401/403. Hiện chưa có trang staff nào gọi API thật, nên ảnh hưởng thấp.

### 8.4. `candidate_id` do client gửi trong `/chat`

Hai chat workspace đang gửi `user.id` của mock. Sau khi có JWT, server phải lấy danh tính từ token. Nếu bỏ trường này khỏi `ChatRequest` thì client cũ vẫn chạy được vì trường là optional, nhưng cần đảm bảo server bỏ qua giá trị client gửi. Cũng cần chốt `/chat` cho phép khách (guest) hay bắt buộc đăng nhập.

### 8.5. Chuyển hướng sau đăng nhập không thống nhất

Staff được chuyển tới `/staff` theo `getRedirectPathForRole` nhưng tới `/staff/dashboard` theo mock và guard. Cần gộp về một bảng ánh xạ.

### 8.6. Lộ bảng qua Supabase Data API (mức độ cao)

Nếu tạo `users` hoặc `auth_sessions` trong schema `public` mà không bật RLS, ai có anon/publishable key đều có thể đọc `password_hash` và token hash qua PostgREST. Cần **bật RLS và không tạo policy nào** (chỉ backend dùng kết nối trực tiếp), hoặc đặt các bảng này trong schema riêng không expose qua Data API.

### 8.7. Cookie refresh khác origin

Web chạy `:3000`, API chạy `:8000`. Ở local, cả hai cùng là localhost nên vẫn coi là same-site và cookie `SameSite=Lax` hoạt động. Trên production, nếu web và API khác tên miền gốc thì phải dùng `SameSite=None; Secure`, khi đó tăng rủi ro CSRF. **Khuyến nghị dùng rewrite qua Next** để hai bên cùng origin.

### 8.8. Backend chạy được khi không có DB

`init_db` bỏ qua khi thiếu `DATABASE_URL`, nhưng auth bắt buộc phải có DB. Cần quyết định trả 503 cho `/auth/*` khi chưa cấu hình DB, và test auth phải dùng repository giả hoặc DB test để không phá CI hiện tại (CI backend không có DB).

### 8.9. Test frontend phụ thuộc mock

`academicStaffAuth.test.ts` kiểm tra `MockRole` có `ACADEMIC_STAFF`, và `adminUserManagement.test.ts` dựa trên `userMockData`. Nếu đổi tên hoặc xóa các kiểu mock thì phải cập nhật test và danh sách file trong script `test` của `apps/web/package.json`.

### 8.10. Lỗi nhỏ trong luồng hiện tại

- Nút "gửi lại email xác nhận" ở `/verify-email` đang gọi `requestPasswordReset`, tức là gửi nhầm email đặt lại mật khẩu.
- Form login cho phép mật khẩu 6 ký tự, chưa khớp với chính sách đề xuất (≥ 8).
- `rememberMe` chưa được định nghĩa. Đề xuất: có tick thì cookie refresh tồn tại 7 ngày, không tick thì dùng session cookie (vẫn bị giới hạn bởi `expires_at` ở server).
- ID mock (`mock-admin-001`) không phải UUID, nên không thể dùng chung với dữ liệu DB.

### 8.11. Xung đột với hướng dùng Supabase Auth trước đây

`docs/academic-staff/implementation-report.md` từng đề xuất Supabase Auth. Nếu sau này chuyển sang Supabase Auth thì bảng `users` và `auth_sessions` sẽ trùng chức năng với `auth.users`. Cần ghi quyết định ở mục 5.1 vào tài liệu kiến trúc.

### 8.12. Dependency mới

Cần thêm `pyjwt` và `pwdlib[argon2]` (hoặc `argon2-cffi`) vào `apps/api/pyproject.toml`, chạy lại `uv lock`, và thêm `JWT_SECRET` vào `.env.example`. CI backend đang cài bằng `pip install -e "apps/api[dev,eval]"` nên sẽ tự nhận dependency mới.

---

## 9. Đề xuất các bước tiếp theo (chưa thực hiện)

1. Chốt quyết định: JWT tự quản lý hay Supabase Auth; bộ mã vai trò chuẩn; `/chat` cho phép khách hay không.
2. Viết migration `0002_auth_rbac.sql` (kèm RLS) và seed vai trò, quyền.
3. Backend: security (băm mật khẩu, JWT), repository, router `/auth`, các dependency RBAC, kèm test.
4. Bảo vệ `handovers`, `metrics`, `chat` bằng dependency.
5. Frontend: `AuthProvider`, API client tự refresh, guard thật, bảng ánh xạ chuyển hướng thống nhất, cập nhật test.
6. Nối UI quản lý người dùng và vai trò với API.
