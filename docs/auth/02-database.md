# 02 — Auth Database & Migration

> **Nhánh:** `feat/auth-jwt-rbac` · **Ngày:** 2026-10-24
> **Phạm vi:** schema, migration, seed vai trò, seed tài khoản dev và test. **Chưa** có JWT API.
> **Cập nhật:** đã được phép migrate và seed lên Supabase test. Revision `0001_auth` đã được áp, và 30 test live chạy trên Supabase đều qua. Bổ sung so với bản đầu: cột `auth_sessions.is_persistent`, và sửa CHECK `auth_sessions_revoked_chk` (trước đó để lọt NULL). Chi tiết ở `03-auth-implementation.md`.

## 1. Thành phần đã thêm

| File | Nội dung |
| :--- | :--- |
| `apps/api/alembic.ini`, `apps/api/migrations/env.py`, `script.py.mako` | Cấu hình Alembic: chạy async qua asyncpg, URL lấy từ `DATABASE_URL`, chỉ quản lý các bảng có trong ORM metadata, chặn production |
| `apps/api/migrations/versions/0001_auth_users_roles_sessions.py` | Revision `0001_auth`: chạy file SQL bên dưới. Downgrade cần xác nhận rõ ràng |
| `apps/api/migrations/sql/0001_auth_users_roles_sessions.sql` | SQL của 3 bảng `roles`, `users`, `auth_sessions`, trigger `updated_at`, RLS và seed vai trò |
| `apps/api/app/db/sql_script.py` | Tách file SQL thành từng câu lệnh và giữ nguyên các khối `$$ … $$`, vì asyncpg không chạy nhiều lệnh trong một prepared statement |
| `apps/api/app/db/base.py`, `app/db/models/auth.py` | ORM SQLAlchemy 2.x `Role`, `User`, `AuthSession` (gồm cả index), enum `UserStatus`, `SessionRevokeReason`, hàm `hash_refresh_token()` |
| `apps/api/app/core/roles.py` | `RoleCode` (`STUDENT`, `ACADEMIC_STAFF`, `ADMIN`), `SYSTEM_ROLES`, `normalize_role_code()` để ánh xạ mã cũ |
| `apps/api/app/core/passwords.py` | Băm mật khẩu bằng Argon2id (`argon2-cffi`), độ dài tối thiểu 8 ký tự |
| `scripts/seed_dev_accounts.py` (`npm run seed:dev`) | Seed tài khoản demo cho môi trường dev, dùng ORM (`AsyncSession`) |
| `apps/api/tests/test_alembic_setup.py`, `test_auth_*.py`, `test_seed_dev_accounts.py` | Các test (mục 5) |
| `apps/api/pyproject.toml`, `uv.lock` | Thêm `alembic>=1.13,<2` (đang cài 1.20.1) và `argon2-cffi>=23.1,<26`. SQLAlchemy đã có sẵn từ trước (`sqlalchemy[asyncio]>=2.0`, đang cài 2.1.4) |
| `.env.example`, `package.json`, `CLAUDE.md` | Biến `DEV_*`; các script `db:migrate`, `db:migrate:sql`, `db:current`, `db:revision`, `seed:dev`; hướng dẫn migration |

**Công cụ migration: Alembic.**
- `supabase/migrations/0001_init.sql` vẫn là bản khởi tạo cũ (bảng tài liệu, chunk, handovers) và **không** do Alembic quản lý. `env.py` bỏ qua các bảng không có trong ORM metadata, nên autogenerate sẽ không đề xuất xóa chúng.
- Mọi thay đổi schema từ nay đi qua Alembic.
- Revision `0001_auth` dùng SQL thô thay cho `op.create_table`, vì các cơ chế tương thích dữ liệu cũ (`ADD COLUMN IF NOT EXISTS`, CHECK `NOT VALID`, kiểm tra `pg_constraint`) không có lệnh `op.*` tương đương.
- Model ORM khai báo cùng tập cột và index với SQL, nên `alembic revision --autogenerate` không sinh ra thay đổi thừa (có test kiểm tra). CHECK constraint, trigger và RLS chỉ nằm trong migration.

## 2. Schema

So với đề xuất ở `01-auth-audit.md` §6, task này **chỉ tạo 3 bảng** theo yêu cầu: không có `permissions`, `role_permissions`, `user_roles` và `auth_audit_logs`. Repo cũng chưa có bảng tương đương nào để tái sử dụng. Bảng `candidate_profiles` và `handovers` được giữ nguyên.

**`roles`**: `id uuid`, `code` (unique, định dạng `^[A-Z][A-Z0-9_]*$`), `name`, `description`, `is_system`, `created_at`, `updated_at`.

**`users`**
- Định danh và hồ sơ: `id uuid`, `email` (unique **không phân biệt hoa thường** qua index `lower(email)`), `full_name`, `code` (mã SV/CB, unique nếu khác null), `phone`, `department`, `class_name`, `academic_year`.
- Mật khẩu: `password_hash` (nullable; null nghĩa là chưa đặt mật khẩu và không đăng nhập được).
- Vai trò: `role_id` là FK tới `roles`, `ON DELETE RESTRICT`, mỗi user một vai trò.
- Trạng thái: `status` ∈ `active | suspended | locked`, khớp với `UserStatusType` ở frontend.
- Bảo mật đăng nhập: `email_verified_at`, `failed_login_count`, `locked_until`, `token_version` (tăng lên để vô hiệu hóa token cũ), `password_changed_at`, `last_login_at`.
- Thời gian: `created_at`, `updated_at`, `deleted_at` (xóa mềm).
- Không lưu `dob` và `gender` như UI mock, theo nguyên tắc Minimal PII.

**`auth_sessions`** (mỗi refresh token đã cấp là một dòng):
- `refresh_token_hash`: SHA-256 hex, unique, có CHECK `^[0-9a-f]{64}$` nên không thể lưu token gốc.
- `expires_at`: CHECK `> created_at`.
- `revoked_at` và `revoked_reason`: được set cùng nhau. `revoked_reason` ∈ `logout`, `logout_all`, `rotated`, `reuse_detected`, `password_changed`, `account_locked`, `admin`.
- **Rotation:**
  - `family_id`: các token cùng một lần đăng nhập dùng chung giá trị này.
  - `replaced_by_id`: dòng cũ trỏ sang dòng mới khi token được xoay vòng.
  - `last_used_at`.
  - Dòng mới **sao chép `expires_at`** của dòng cũ, nên rotation không kéo dài quá mốc 7 ngày kể từ lúc đăng nhập.
- Thông tin thiết bị: `user_agent`, `ip_address inet`.
- Index: `user_id` (chỉ các session chưa thu hồi), `family_id`, `expires_at` (để dọn dẹp).

**Bảo vệ khỏi Supabase Data API:** bật RLS trên cả 3 bảng và không tạo policy nào. Đồng thời `REVOKE ALL` khỏi `anon` và `authenticated` nếu các role này tồn tại. Backend kết nối bằng `DATABASE_URL` với tư cách owner nên không bị ảnh hưởng.

## 3. Migration an toàn và tương thích dữ liệu cũ

- **Idempotent:** dùng `create … if not exists`, `add column if not exists`, `create or replace function`, và `drop trigger if exists` trước khi tạo lại trigger. Mỗi constraint được thêm trong khối `DO` có kiểm tra `pg_constraint` trước. Seed vai trò dùng `on conflict (code) do update set is_system = true`, nên chạy lại không ghi đè tên hay mô tả mà admin đã sửa.
- **Không có lệnh phá dữ liệu:** không `drop table`, `truncate`, `delete` hay `drop column`; test có kiểm tra điều này.
- **Nếu database thật đã có `roles` hoặc `users`** (repo không có, nhưng audit chưa kiểm tra được DB thật):
  - Các cột còn thiếu được thêm vào dưới dạng nullable hoặc có default, và dữ liệu cũ giữ nguyên.
  - Các CHECK mới (`roles_code_format_chk`, `users_status_chk`, `users_failed_login_count_chk`) được tạo `NOT VALID`, nên không chặn dòng cũ mà chỉ áp dụng cho dữ liệu mới. Có thể `VALIDATE CONSTRAINT` sau khi làm sạch dữ liệu.
  - Nếu `id` của bảng cũ không phải `uuid`, migration **dừng hẳn** và báo lỗi thay vì tự đoán cách chuyển đổi.
  - `users.role_id` của dòng cũ để `NULL` và cần backfill thủ công. Nếu có email trùng nhau khi không phân biệt hoa thường, việc tạo unique index sẽ thất bại và toàn bộ migration rollback.
- **Mã vai trò cũ:** DB chỉ seed 3 mã chuẩn. Các mã cũ ở frontend được `normalize_role_code()` ánh xạ:

  | Mã cũ | Vai trò chuẩn |
  | :--- | :--- |
  | `CANDIDATE`, `candidate`, `student` | `STUDENT` |
  | `staff`, `officer`, `academic_officer` | `ACADEMIC_STAFF` |
  | `admin` | `ADMIN` |

  `lecturer` và `guest` chưa có vai trò tương ứng nên trả về `None`. Frontend chưa bị sửa.

**Cách chạy** (chỉ trên DB dev/local, sau khi được cho phép):

```bash
npm run db:migrate:sql   # chỉ in SQL ra màn hình, KHÔNG kết nối DB — dùng để review
npm run db:migrate       # alembic upgrade head lên DATABASE_URL (một transaction, lỗi thì rollback)
npm run db:current       # xem revision hiện tại của DB
npm run db:revision -- "mô tả"   # tạo revision mới bằng autogenerate từ ORM models
```

**Cơ chế an toàn:**
- `env.py` từ chối chạy khi `APP_ENV=production`, trừ khi truyền `-x allow_production=true` sau khi thay đổi đã được duyệt.
- Downgrade `0001_auth` sẽ **xóa** `roles`, `users` và `auth_sessions`, kể cả khi đó là bảng cũ có từ trước. Vì vậy downgrade cần đặt biến `ALEMBIC_ALLOW_DESTRUCTIVE_DOWNGRADE=1` và chỉ nên dùng ở môi trường dev.
- Nếu DB đã có sẵn các bảng auth (ví dụ từng chạy file SQL thủ công), chỉ cần `upgrade head`: SQL idempotent nên chạy lại vẫn an toàn.

## 4. Seed

- **Vai trò:** nằm sẵn trong migration, vì đây là dữ liệu tham chiếu cần có ở mọi môi trường. Script seed cũng đảm bảo đủ 3 vai trò bằng ORM theo cùng quy tắc: tạo nếu thiếu, không ghi đè tên đã sửa.
- **Tài khoản dev** (`npm run seed:dev`):
  - Chạy sau `npm run db:migrate`. Ghi dữ liệu qua ORM (`AsyncSession`, `select`, `update`) trong một transaction.
  - Mặc định chỉ dry-run: kiểm tra cấu hình và **không kết nối DB**. Thêm `npm run seed:dev -- --apply` để ghi.
  - Từ chối chạy nếu `APP_ENV` không được đặt rõ là `development`. Script không dùng giá trị mặc định `"development"` của app.
  - Mật khẩu chỉ lấy từ `DEV_ADMIN_PASSWORD`, `DEV_STAFF_PASSWORD`, `DEV_STUDENT_PASSWORD` (tối thiểu 8 ký tự). Thiếu biến nào thì bỏ qua tài khoản đó. Email lấy từ `DEV_*_EMAIL`, mặc định thuộc miền `@dev.epu.local`.
  - Chạy lại sẽ cập nhật đúng tài khoản cũ (khớp email không phân biệt hoa thường): băm lại mật khẩu, tăng `token_version`, thu hồi các session đang mở và mở khóa tài khoản.

## 5. Test

| Test | Chạy khi | Nội dung |
| :--- | :--- | :--- |
| `test_alembic_setup.py` | Luôn chạy (offline) | Có một head duy nhất `0001_auth`; `upgrade --sql` sinh đủ DDL và version stamp, không bị nhân đôi `%`; downgrade bị chặn khi chưa xác nhận; metadata chỉ gồm 3 bảng auth; tên và tính unique của index trong model khớp SQL; không có token dạng `:name`; hàm tách câu lệnh SQL |
| `test_auth_roles_passwords.py` | Luôn chạy | 3 vai trò, ánh xạ mã cũ, Argon2id, mật khẩu yếu |
| `test_auth_schema.py` | Luôn chạy | Model và migration cùng tập cột; bảng cũ được bổ sung đủ cột; migration idempotent; không có lệnh phá dữ liệu; CHECK `NOT VALID`; RLS và revoke; seed khớp `SYSTEM_ROLES`; `revoked_reason` khớp enum; DDL compile được; helper của session và user |
| `test_seed_dev_accounts.py` | Luôn chạy | Chặn khi không phải dev, bỏ qua tài khoản thiếu mật khẩu, mật khẩu không lộ ra output, dry-run không chạm DB |
| `test_auth_migration_live.py` | Chỉ khi có `AUTH_TEST_DATABASE_URL` | `alembic upgrade head` trong schema tạm, rồi `stamp base` và upgrade lại; **autogenerate không thấy khác biệt** giữa model và DB; kiểm tra constraint; bảng cũ được mở rộng; PK không phải uuid thì dừng và rollback; downgrade cần xác nhận; seed dev bằng ORM idempotent và thu hồi session |

Test live **cố ý không dùng `DATABASE_URL`**, mỗi lần chạy tạo một schema tạm rồi `DROP` sau đó. Biến môi trường phải được đặt trong shell (pytest không đọc `.env`):

```bash
AUTH_TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres \
  uv run pytest apps/api/tests/test_auth_migration_live.py -q
```

**Kết quả hiện tại:** `ruff check` sạch. Test live (gồm cả migration và luồng auth) **đã chạy trên Supabase test** và đều qua. Xem `03-auth-implementation.md` §1 cho số liệu đầy đủ.

## 6. Việc tiếp theo

1. Chạy test live trên một Postgres tạm (Docker `postgres:16`), rồi `npm run db:migrate` lên DB dev khi được cho phép.
2. Nếu DB thật đã có bảng từ `0001_init.sql`, có thể cân nhắc tạo revision baseline cho các bảng đó để Alembic quản lý toàn bộ schema.
3. Task JWT: các endpoint `/auth/*` dùng `hash_password`, `verify_password`, `hash_refresh_token`, `get_db` và các model ở trên.
4. Nếu cần quyền chi tiết như ma trận UI, bổ sung `permissions` và `role_permissions` bằng một revision Alembic mới.
