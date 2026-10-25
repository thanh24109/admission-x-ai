# 02 — Triển khai Danh mục tài liệu (`/admin/documents/categories`)

> **Nhánh:** `feat/document-category-management` · **Ngày:** 2026-10-25
> **Thiết kế:** [01-audit.md](01-audit.md).

## 1. Quy tắc đã áp dụng

| Quy tắc | Cách thực hiện |
| :--- | :--- |
| Danh mục có `id` ổn định để liên kết tài liệu | `document_categories.id uuid`; `knowledge_documents.category_id` tham chiếu `id` |
| Slug là duy nhất, tự sinh từ tên, không làm khóa ngoại | Backend sinh slug (`core/slug.py`) và thêm hậu tố `-2`, `-3`… khi trùng. Gửi `slug` từ client bị từ chối (422). Không bảng nào tham chiếu slug; test kiểm tra điều này |
| Không xóa danh mục đang được tài liệu tham chiếu nếu chưa chuyển tài liệu | API trả `409 category_in_use` (kèm `document_count`). Chỉ xóa được khi có `move_to`: chuyển tài liệu và xóa danh mục trong một transaction, có khóa dòng. Khóa ngoại `ON DELETE RESTRICT` chặn ở tầng DB |

## 2. Database (Alembic `0003_document_categories`)

- **`document_categories`:** `id`, `name`, `slug`, `description`, `created_at`, `updated_at`.
  - Unique trên `slug` và trên `lower(name)`.
  - CHECK định dạng slug và CHECK tên không rỗng.
  - Seed 7 danh mục mặc định, idempotent.
- **`knowledge_documents`** (tối thiểu): `id`, `title`, `category_id → document_categories(id) ON DELETE RESTRICT`, `status` (`draft | published | archived`), `created_at`, `updated_at`.
- Cả hai bảng bật RLS và thu hồi quyền `anon` / `authenticated`. Đã áp lên Supabase test (`0003_document_categories (head)`).

## 3. API

| Method | Path | Quyền | Kết quả |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/document-categories?q=` | Đã đăng nhập | Danh sách kèm `document_count`, sắp theo tên không dấu. `q` tìm không phân biệt dấu và hoa thường trên tên, slug, mô tả |
| GET | `/api/v1/document-categories/{id}` | Đã đăng nhập | Chi tiết, hoặc 404 `category_not_found` |
| GET | `/api/v1/document-categories/slug-preview?name=&exclude=` | `ADMIN` | Slug mà server sẽ gán |
| POST | `/api/v1/document-categories` | `ADMIN` | 201. Lỗi: `409 name_taken`, `422 invalid_name` (tên không có chữ hoặc số) |
| PATCH | `/api/v1/document-categories/{id}` | `ADMIN` | Sửa tên và/hoặc mô tả; đổi tên thì sinh lại slug |
| DELETE | `/api/v1/document-categories/{id}?move_to=` | `ADMIN` | 204. Lỗi: `409 category_in_use`, `422 invalid_move_target`, `404` |

## 4. Frontend

- `services/documentCategoryService.ts` và `lib/documentCategories.ts` gọi API qua `authFetch`. Mock `data/documentCategoriesMock.ts` đã xóa; helper tiếng Việt chuyển sang `lib/vietnameseText.ts`.
- **Danh sách:** tìm kiếm trên server (debounce 300 ms, bỏ qua phản hồi đến muộn), có skeleton khi tải, trạng thái lỗi kèm "Thử lại", số tài liệu là số thật.
- **Form:** slug là ô **chỉ đọc**, hiện bản xem trước (tính trên client ngay, sau đó lấy từ server để biết hậu tố). Lỗi trùng tên hiện tại trường. Khi đổi tên làm đổi slug, form cảnh báo rằng đường dẫn lọc theo slug cũ sẽ hết hiệu lực.
- **Xóa:** danh mục có tài liệu thì chọn danh mục đích rồi bấm "Chuyển tài liệu và xóa". Nếu không có danh mục khác, hộp thoại giải thích lý do.

## 5. Kiểm thử

| Bộ test | Kết quả |
| :--- | :--- |
| `test_document_category_schema.py`: model khớp SQL `0003`, khóa ngoại theo `id` với `RESTRICT`, slug không làm khóa ngoại, seed khớp `slugify` | ✅ |
| `test_document_categories_unit.py`: `slugify` (đ, đầu vào NFD, giới hạn độ dài), tìm kiếm và sắp xếp không dấu, validate (cấm gửi `slug`), 401 khi không có token | ✅ 27 passed |
| `test_document_categories_live.py`: phân quyền, sinh slug, hậu tố `-2`/`-3`, endpoint xem trước slug, trùng tên, đổi tên giữ liên kết tài liệu, chặn xóa (API và DB), xóa kèm `move_to`, tìm kiếm, số tài liệu, thứ tự sắp xếp | ✅ 8 passed (Supabase, schema tạm) |
| Toàn bộ backend (không có DB) | ✅ 394 passed |
| `tests/documentCategories.test.ts`: slug khớp backend, payload, service với fake fetch | ✅ Frontend 100/100, typecheck và lint sạch |
| Thao tác trên giao diện | ✅ Người dùng đã tự kiểm thử |

`next build` và kiểm thử đầu-cuối qua HTTP chưa được chạy trong đợt này.

## 6. Lưu ý

- Đổi tên sẽ đổi slug. Tài liệu không bị ảnh hưởng vì liên kết theo `id`, nhưng URL lọc `?category=<slug>` cũ sẽ không còn dùng được. Hiện trang thư viện của sinh viên vẫn lọc trên dữ liệu mock.
- `knowledge_documents` mới là bảng tối thiểu: chưa có API tài liệu, nên số tài liệu hiện là 0 cho tới khi tính năng Kho tri thức ghi dữ liệu vào bảng này.
- Trang Nguồn tri thức (`KnowledgeSourcesContent`) vẫn dùng danh mục mock riêng (`KNOWLEDGE_CATEGORIES`).
