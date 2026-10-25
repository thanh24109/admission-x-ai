# 01 — Audit Danh mục tài liệu (`/admin/documents/categories`)

> **Nhánh:** `feat/document-category-management` · **Ngày:** 2026-10-25
> **Phạm vi:** hiện trạng trang danh mục, khoảng trống phía backend, và thiết kế DB/API cho các task tiếp theo.

## 1. Hiện trạng frontend

Trang `app/admin/documents/categories/page.tsx` → `components/admin/documents/categories/CategoriesContent.tsx`. Giao diện đã đủ, nhưng **toàn bộ chạy bằng mock** `data/documentCategoriesMock.ts`.

| Thành phần | Hiện trạng | Vấn đề |
| :--- | :--- | :--- |
| Danh sách | `useState(INITIAL_DOCUMENT_CATEGORIES)` | Mất dữ liệu khi tải lại; `documentCount` (12, 8, 6…) là số bịa |
| Tìm kiếm | Lọc trên client, không dấu, theo tên/slug/mô tả | Đúng ý đồ, nhưng chỉ lọc trên mock |
| Form tạo/sửa (`CategoryFormDialog`) | Slug tự sinh từ tên khi tạo, **sửa tay được**, kiểm tra trùng trên client | Slug do người dùng quyết định; trùng chỉ được phát hiện trong danh sách cục bộ |
| Xóa (`CategoryDeleteDialog`) | Chặn khi `documentCount > 0` | Chỉ là kiểm tra trên UI; không có cơ chế chuyển tài liệu |
| `id` | `cat-01`, `cat-${Date.now()}` | Không phải định danh bền vững |

Các nơi khác dùng chung helper `removeVietnameseAccents` của file mock: `components/admin/knowledge/KnowledgeSourcesContent.tsx` (có danh mục mock riêng `KNOWLEDGE_CATEGORIES`, nằm ngoài phạm vi task này).

## 2. Hiện trạng backend & database

- Không có API danh mục.
- Database Supabase test chỉ có `roles`, `users`, `auth_sessions`, `user_activity_logs`, `alembic_version` (revision `0002_user_admin`).
- **Chưa có bảng tài liệu học vụ nào.** `supabase/migrations/0001_init.sql` (bảng `admission_documents`) chưa được áp dụng, và là dữ liệu tuyển sinh, không phải học vụ.

Hệ quả: muốn quy tắc "không xóa danh mục đang được tài liệu tham chiếu" có hiệu lực thật thì phải có một bảng tài liệu tham chiếu danh mục bằng `id`.

## 3. Thiết kế

### 3.1. Quy tắc

1. **`id` (uuid) là khóa ổn định.** Tài liệu tham chiếu danh mục qua `category_id → document_categories(id)`.
2. **Slug không phải khóa ngoại.**
   - Slug là duy nhất, và do **backend tự sinh** từ tên (bỏ dấu, chuyển `đ → d`, viết thường, nối bằng `-`).
   - Client không gửi slug. Nếu slug sinh ra bị trùng, backend thêm hậu tố `-2`, `-3`…
   - Đổi tên thì slug được sinh lại. Việc này an toàn cho dữ liệu, vì không có bảng nào lưu slug.
3. **Không xóa danh mục đang được tham chiếu.**
   - `DELETE` trả `409 category_in_use` kèm số tài liệu.
   - Muốn xóa, phải chỉ định danh mục đích (`move_to`). Khi đó việc chuyển tài liệu và xóa danh mục diễn ra trong **cùng một transaction**.
   - Ở tầng DB, khóa ngoại `ON DELETE RESTRICT` là chốt chặn cuối.
4. Tên danh mục là duy nhất, không phân biệt hoa thường (`409 name_taken`), để tránh hai danh mục trông giống nhau.

### 3.2. Database — revision `0003_document_categories`

| Bảng | Cột chính | Ghi chú |
| :--- | :--- | :--- |
| `document_categories` | `id uuid pk`, `name`, `slug`, `description`, `created_at`, `updated_at` | Unique `lower(name)` và `slug`. CHECK định dạng slug `^[a-z0-9]+(-[a-z0-9]+)*$`. Seed 7 danh mục mặc định đang có trên UI (idempotent theo slug) |
| `knowledge_documents` | `id uuid pk`, `title`, `category_id uuid not null → document_categories(id) on delete restrict`, `status`, `created_at`, `updated_at` | Bảng tài liệu tối thiểu, làm điểm neo cho tham chiếu và số đếm tài liệu. Tính năng Kho tri thức sau này sẽ mở rộng bảng này |

Cả hai bảng đều bật RLS và thu hồi quyền `anon` / `authenticated`, giống các bảng auth.

### 3.3. API

| Method | Path | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/document-categories?q=` | Mọi người dùng đã đăng nhập | Danh sách kèm `document_count`, sắp theo tên. `q` tìm không phân biệt dấu trên tên, slug và mô tả |
| GET | `/api/v1/document-categories/{id}` | Đã đăng nhập | Chi tiết |
| POST | `/api/v1/document-categories` | `ADMIN` | `{name, description}`; slug do backend sinh |
| PATCH | `/api/v1/document-categories/{id}` | `ADMIN` | Sửa tên và/hoặc mô tả; đổi tên thì slug được sinh lại |
| DELETE | `/api/v1/document-categories/{id}?move_to={id}` | `ADMIN` | Không có tài liệu: xóa (204). Có tài liệu mà không có `move_to`: `409 category_in_use`. Có `move_to` hợp lệ: chuyển tài liệu rồi xóa |

Lỗi theo định dạng chung `{"detail": {"code", "message"}}`, thông báo tiếng Việt.

Tìm kiếm thực hiện trong Python trên danh sách danh mục. Số danh mục nhỏ (vài chục), nên không cần extension `unaccent` của Postgres.

### 3.4. Frontend

- `services/documentCategoryService.ts` gọi API qua `authFetch`; bỏ `INITIAL_DOCUMENT_CATEGORIES`.
- Form: bỏ ô nhập slug, thay bằng **xem trước slug** (chỉ đọc). Lỗi trùng tên hiển thị ngay tại trường.
- Xóa: nếu danh mục có tài liệu, hộp thoại cho chọn danh mục đích để chuyển rồi xóa; nếu không có danh mục khác thì giải thích vì sao chưa xóa được.
- Tìm kiếm: gửi `q` lên server (debounce).
- Helper `removeVietnameseAccents` và `slugifyVietnamese` chuyển sang `lib/vietnameseText.ts` để `KnowledgeSourcesContent` vẫn dùng được.

### 3.5. Ngoài phạm vi

- Quản lý tài liệu (tải lên, sửa, đổi danh mục từng tài liệu): `knowledge_documents` mới chỉ là bảng tối thiểu.
- Icon và màu danh mục (`icon`, `color` trong type) không được form chỉnh và không hiển thị, nên chưa lưu.
- Lịch sử đổi slug và chuyển hướng slug cũ.
