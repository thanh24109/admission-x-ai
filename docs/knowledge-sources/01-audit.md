# Knowledge source management: audit

Scope: the page `/admin/documents` ("Nguồn tri thức"). It covers the document list, the
statistics cards, the filters, the upload modal and the row and bulk actions. The aim is to back
the page with real APIs, Postgres and Supabase Storage. The academic staff page will reuse
these APIs later.

## 1. Current state (before this branch)

### Frontend (`apps/web/src/components/admin/knowledge/`)

| Part | Component | Data |
| --- | --- | --- |
| Statistics (4 cards) | `KnowledgeStatistics` | Computed from the mock array plus hard-coded bases (248 / 236 / 8 / 4) and fake trends ("+12,5%"). |
| Filters | `KnowledgeFilters` | Search, category, file type, status, sort. Done client side on the mock array. Categories come from `KNOWLEDGE_CATEGORIES` (mock ids such as `cat-1`). |
| Table + pagination | `KnowledgeDocumentsTable`, `KnowledgeDocumentRow`, `KnowledgePagination` | Mock array, 5 rows per page, paged in memory. |
| Upload | `UploadDocumentDialog`, `SelectedFilesQueue` | Validates extension and size (50 MB). Every file needs a title and a category. The "upload" is a `setTimeout` that adds a fake row. |
| Row actions | edit (`EditDocumentDialog`: title, category, description, keywords), change category, delete, download, preview | All in local state. Download only shows a toast. |
| Bulk actions | `BulkCategoryDialog`, `BulkDeleteDialog` | Local state. |
| Detail `/admin/documents/[id]` | `DocumentDetailClient` and the processing, chunk and citation tabs | `documentDetailService` mock (it fabricates any id). Out of scope here. |

Shapes used in the UI: `KnowledgeDocument` (`types/knowledgeDocument.ts`), with `status` in
`indexed | processing | pending | failed` and `fileType` in
`pdf | doc | docx | pptx | xlsx | jpg | png`.

### Backend

- **`knowledge_documents` (Alembic 0003)** is minimal: `id`, `title`, `category_id` (uuid, FK,
  ON DELETE RESTRICT), `status` (`draft | published | archived`) and timestamps. It has no file
  columns. It has RLS enabled, and `anon`/`authenticated` are revoked.
- **No document API exists.** Only `/api/v1/document-categories`, which counts documents per
  category.
- **The Storage bucket `knowledge-documents` already exists** (private, 50 MB, PDF / DOC /
  DOCX / PPTX / XLSX / JPEG / PNG). `services/storage.py` has a client for it (upload, download,
  signed URL, remove) and `document_object_key(id, name)` builds the object key
  (docs/storage/01-supabase-storage.md).
- **No multipart support.** `python-multipart` is not installed, and FastAPI needs it for
  `UploadFile` / `Form`.
- **Legacy table, not ours.** `supabase/migrations/0001_init.sql` has an older `documents` table
  (RAG chunks) that Alembic does not manage. It is not touched here.

## 2. Gaps and risks

1. **Statistics are fabricated.** The cards show hard-coded numbers and fake trends.
2. **Search and filters run in the browser** over every row. They must run on the server and be
   paginated. Search must ignore accents, and Postgres has no `unaccent` extension here. The fix
   is a normalized `search_text` column that the API keeps up to date (via `core/slug.py`
   `remove_accents`).
3. **Category ids differ.** The mock ids (`cat-1`…) are not the real category uuids. Every
   category select (filter, upload, edit, bulk) must use `/api/v1/document-categories`.
4. **Upload trust.** The browser's MIME type and extension cannot be trusted. The server has to
   check:
   - the extension against the allow-list;
   - the magic bytes against the extension;
   - the size (50 MB, and not empty);
   - the title (required) and the category (must exist);
   - duplicates, by the SHA-256 of the content.
5. **Consistency between Storage and Postgres.** Upload the object first and insert the row
   after. If the insert fails, remove the object. When a document is deleted, delete the row
   first, then remove the object (best effort, and logged if it fails). The row is the source of
   truth.
6. **Status mismatch.** The UI status is the indexing state (`pending → processing →
   indexed | failed`). The existing `status` column means publication (draft / published /
   archived). Add a separate `processing_status` column and leave `status` alone. Nothing indexes
   documents yet, so uploads stay `pending` until the indexing pipeline exists. A "reprocess"
   action puts a document back to `pending`.
7. **Downloads.** The bucket is private, so the API returns a signed URL valid for 5 minutes,
   with the original Vietnamese file name as the download name.
8. **Permissions.** Today only ADMIN uses this page. The academic staff page will reuse the API,
   so read, upload and edit allow ADMIN and ACADEMIC_STAFF, and delete (single and bulk) is
   ADMIN only. Students have no access. The student library will get its own read-only endpoint
   later.

## 3. Design

### 3.1 Database (Alembic `0004_knowledge_documents_files`, additive, idempotent)

New columns on `knowledge_documents`:

| Column | Type | Notes |
| --- | --- | --- |
| `description` | text not null default `''` | |
| `keywords` | text[] not null default `'{}'` | |
| `original_filename` | text | name shown and used for downloads |
| `file_type` | text | `pdf doc docx pptx xlsx jpg png` (check) |
| `mime_type` | text | |
| `size_bytes` | bigint | check `> 0` |
| `sha256` | text | index; used to reject duplicates |
| `storage_key` | text | unique; `documents/<id>/<slug>.<ext>` |
| `processing_status` | text not null default `'pending'` | check `pending processing indexed failed` |
| `processing_error` | text | |
| `uploaded_by` | uuid | FK `users(id)` ON DELETE SET NULL |
| `search_text` | text not null default `''` | accent-free, lowercase: title, file name, description, keywords |
| `title_key` | text not null default `''` | accent-free title, used for name sorting |

New indexes: `created_at`, `processing_status`, `sha256`, and `storage_key` (unique). The file
columns are nullable because rows created before this revision (in tests) have no file. Every
upload sets all of them.

### 3.2 API: `/api/v1/knowledge-documents`

| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| GET | `` | ADMIN, STAFF | Paged list: `q`, `category_id`, `file_type`, `status`, `sort` (`newest oldest name_asc name_desc size_asc size_desc`), `page`, `page_size` (≤ 100) |
| GET | `/stats` | ADMIN, STAFF | total, indexed, processing, pending, failed, added in the last 7 days |
| GET | `/{id}` | ADMIN, STAFF | One document |
| POST | `` | ADMIN, STAFF | multipart: `file`, `title`, `category_id`, optional `description`, `keywords` |
| PATCH | `/{id}` | ADMIN, STAFF | title, description, keywords, category_id |
| POST | `/bulk/category` | ADMIN, STAFF | `{ids, category_id}` |
| POST | `/{id}/reprocess` | ADMIN, STAFF | back to `pending` |
| GET | `/{id}/download` | ADMIN, STAFF | `{url, expires_in}` signed URL; `?inline=true` returns a URL for previewing in place of downloading |
| DELETE | `/{id}` | ADMIN | Row first, then the object |
| POST | `/bulk/delete` | ADMIN | `{ids}` |

Errors follow `{"detail": {"code", "message"}}`, with Vietnamese messages:

- 404: `document_not_found`
- 409: `duplicate_file` (with `document_id`)
- 413: `file_too_large`
- 415: `unsupported_file_type`, `file_content_mismatch`
- 422: `invalid_category`, `empty_file`
- 503: `storage_unavailable`

### 3.3 Frontend

- `lib/knowledgeDocuments.ts` maps API ↔ UI: statuses, file types, Vietnam-time dates, and the
  query string built from the filters.
- `services/knowledgeDocumentService.ts` calls the API through `authFetch`. Its methods are
  `list`, `stats`, `upload` (FormData), `update`, `bulkCategory`, `reprocess`, `downloadUrl`,
  `remove` and `bulkRemove`.
- `KnowledgeSourcesContent` stops using the mock array:
  - the list is reloaded from the server whenever the filters or the page change, and search is
    debounced;
  - the statistics come from `/stats`;
  - the categories come from the categories API.
- The upload modal sends the files one by one. Files that fail stay in the modal with the
  server's message, and the files that succeeded are removed from it.

## 4. Task plan (one commit each, on `feat/knowledge-source-management`)

1. Audit (this document).
2. Database: migration 0004, ORM, `python-multipart`, and schema tests.
3. Document list and statistics APIs.
4. Document upload API.
5. Document action APIs: update, bulk category, reprocess, download, delete, bulk delete.
6. Map the list and statistics into the frontend.
7. Map upload and the document actions into the frontend.
8. E2E run and report.
