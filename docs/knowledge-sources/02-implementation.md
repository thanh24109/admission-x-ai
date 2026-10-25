# Knowledge source management: implementation and E2E report

This branch is `feat/knowledge-source-management`. The design and the reasons behind it are in
[01-audit.md](01-audit.md).

## What was built

| Task | Commit | Content |
| --- | --- | --- |
| Audit | `36003dd` | `01-audit.md` |
| Database | `307b519` | Alembic `0004_knowledge_documents_files`, ORM, `python-multipart`, schema tests |
| List and statistics APIs | `c9c0065` | `GET /knowledge-documents`, `/stats`, `/{id}` |
| Upload API | `87df51c` | `POST /knowledge-documents` (multipart) to Supabase Storage |
| Action APIs | `c1c826c` | `PATCH`, `bulk/category`, `reprocess`, `download`, `DELETE`, `bulk/delete` |
| Frontend: list and statistics | `8c762f1` | Table, filters, pagination and cards backed by the API |
| Frontend: upload and actions | `6984c2c` | Upload modal, edit, change category, reprocess, view, download, delete |

### Backend

- **Routes**: `app/api/routes/knowledge_documents.py`.
- **Logic**: `app/services/knowledge_document_service.py`.
- **Schemas**: `app/schemas/knowledge_documents.py`.
- **Storage dependency**: `get_storage` in `app/api/deps.py`, which uses the private bucket
  (docs/storage).
- **Search ignores accents.** It runs on the `search_text` column (title, file name, description
  and keywords, accent-free and lowercase). The service rewrites that column on every write. Name
  sorting uses `title_key`.
- **Upload checks**:
  - extension allow-list;
  - magic bytes, including the OOXML folder, so a `.docx` renamed to `.xlsx` is refused;
  - 50 MB limit and empty file;
  - title and category;
  - duplicate content by SHA-256 (409, with the id and title of the existing document).
- **Upload order.** The object is stored first, then the row is inserted. If the insert fails,
  the object is removed.
- **Delete order.** The row is deleted first, then the object. If removing the object fails,
  the failure is logged and the delete still succeeds: the database is the source of truth.
- **Permissions**:
  - ADMIN and ACADEMIC_STAFF can list, read, upload, edit, reprocess and download.
  - Only ADMIN can delete.
  - Students get 403.

### Frontend

- **Mapping**: `src/lib/knowledgeDocuments.ts`, between API and UI (statuses, Vietnam-time
  dates, list query, PATCH with only the changed fields, upload FormData).
- **API client**: `src/services/knowledgeDocumentService.ts`.
- **`KnowledgeSourcesContent`** loads the list on the server side:
  - search waits 300 ms after typing;
  - a late response for an old query is dropped;
  - when a page becomes empty, the last page is shown instead.
- **Statistics cards** show real numbers:
  - documents added in the last 7 days;
  - the share of indexed documents;
  - waiting and processing documents;
  - failed documents.
- **Upload modal.** Files are sent one by one. Files the server refuses stay in the modal with a
  "Bị từ chối" badge and the server's message. The other files leave the modal, and the list and
  cards reload.
- **Row actions**:
  - The eye icon opens the original file in a new tab, through a signed URL in inline mode.
  - Download saves the file under its original name.
  - "Xử lý lại" appears for indexed and failed documents.
  - "Xóa" is only shown to ADMIN.

## Tests

| Suite | Result |
| --- | --- |
| Backend unit tests and evals (`npm test`) | 421 passed, 77 skipped (live tests skipped without a DB) |
| Live API tests on PostgreSQL (`AUTH_TEST_DATABASE_URL`, throwaway schema; Storage replaced by `tests/fake_storage.py`), run per feature | list and stats 5, upload 11, actions 6, categories and migration 15: all pass |
| Frontend (`npm --prefix apps/web test`) | 112 passed |
| `tsc --noEmit`, `next lint`, `next build` | pass (one existing lint warning in `AcademicChatWorkspace.tsx`, not related) |

## E2E (2026-10-25)

### Setup

- Real Chromium (Playwright) → Next dev (`:3001`) → API (`:8001`) → Supabase test PostgreSQL
  (migrated to `0004`) and the real `knowledge-documents` bucket.
- Sign-in through demo login (ADMIN). Sample files are real files from `data/crawled/sv_epu`.
- Every document created by the run is deleted at the end. Afterwards the bucket has no object
  under `documents/`, and the statistics are back to where they started.

### Results: 18/18 steps pass

1. **Open the page.** Admin signs in and opens `/admin/documents`. Statistics and list return 200.
2. **Cards.** The statistics cards show the numbers returned by the API.
3. **Categories.** The category filter lists the categories from the API (the test DB's own 4).
4. **Upload a real PDF.** The PDF (431 KB) is uploaded with a title and a category. The API
   returns 201, the document is `pending`, and it appears in the list.
5. **Title required.** Without a title the modal blocks the upload. After typing one, the PNG
   uploads.
6. **Duplicate.** The same PDF again gets 409 `duplicate_file`. The modal shows "Tệp này đã có
   trong kho tri thức với tiêu đề …" and a "Bị từ chối" badge.
7. **Fake PDF.** A `.pdf` file that is not a PDF gets 415 `file_content_mismatch`, and the modal
   shows the error.
8. **Unsupported type.** A `.txt` file is stopped in the browser: one badge, and the submit button
   is disabled.
9. **Cards after upload.** Total goes from 0 to 2, pending is +2, and the 7-day count is 2.
10. **Search.** Searching without accents finds the right document.
11. **Filters.** Filtering by PNG and by category each show the right document.
12. **Download.** The signed URL is valid for 300 s, the file keeps its original name, and the
    downloaded bytes match the source file.
13. **View.** The PNG opens in a new tab through a signed inline URL (200 `image/png`).
14. **Edit.** Changing the title, category and keywords sends a PATCH that returns 200, and the
    row updates.
15. **Bulk change category.** Two documents are moved (`affected: 2`) and the selection is
    cleared.
16. **Permissions** (checked through the API):

    | Who | Request | Result |
    | --- | --- | --- |
    | Academic staff | list | 200 |
    | Academic staff | download | 200 |
    | Academic staff | delete | 403 |
    | Academic staff | bulk delete | 403 |
    | No token | list | 401 |
    | Student | list | 403 |

    The `/admin/*` UI only allows ADMIN (`RouteGuard`). The staff page will come later and reuse
    this API.
17. **Delete.** Admin deletes one document (204) and bulk-deletes another (`affected: 1`).
18. **Cards after delete.** The statistics are back to where they started.

### Bugs the E2E run found and fixed

- An invalid file in the upload modal showed its status badge twice (on the file line and on the
  error line).
- A file the server refused still showed the green "Hợp lệ" badge. It now shows "Bị từ chối".

## Known limits

- **Nothing indexes the documents yet.** Uploads stay `pending`, and "Xử lý lại" only puts a
  document back to `pending`. The indexing pipeline will move documents to
  `processing → indexed | failed`.
- **The detail page is still mock data.** `/admin/documents/[id]` and its processing, chunk and
  citation tabs still use `documentDetailService` (mock). The links from the table therefore open
  mock data for real documents.
- **The upload API reads the whole file into memory** (at most 50 MB + 1 byte) before checking it.
- **Duplicate check under concurrency.** Duplicates are checked by SHA-256 before the insert, and
  there is no unique index on it. Two identical uploads at the same moment can both succeed.
- **No activity log.** Document changes are not yet written to an activity log, as
  `user_activity_logs` does for user accounts.
