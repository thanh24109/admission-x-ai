# Supabase Storage for uploaded documents

Files uploaded at `/admin/documents` (and later by academic staff) are stored in Supabase
Storage. The `knowledge_documents` rows in Postgres keep the metadata. This page describes the
bucket set up for that work. The upload API itself is not built yet.

## Bucket

| Setting | Value |
| --- | --- |
| Name | `knowledge-documents` (`STORAGE_BUCKET`) |
| Public | no (private) |
| Max file size | 50 MB (`MAX_FILE_BYTES`) |
| Allowed MIME types | PDF, DOC, DOCX, PPTX, XLSX, JPEG, PNG |

These settings are defined in `apps/api/app/services/storage.py`
(`documents_bucket_spec`, `ALLOWED_FILE_TYPES`). They match what the upload form in
`apps/web` accepts. Storage itself rejects any other MIME type, and any file over 50 MB, with
a 400 error.

Create the bucket, or bring an existing one back to the spec:

```bash
npm run storage:setup                          # dry run: shows what would change
npm run storage:setup -- --apply               # create / update
npm run storage:setup -- --apply --verify      # + round-trip a probe file
```

The script is idempotent. `--verify` does the following with a small PDF under
`_healthcheck/`:

1. Uploads it.
2. Checks that the backend can read it back.
3. Checks that a signed URL works.
4. Checks that neither the public URL nor the publishable key can read it.
5. Deletes it.

The bucket was created and verified on the test project (`nzfkbyveirvjwcxwtpvg`) on
2026-10-25.

## Access model

- **Backend only.** The API talks to Storage with `SUPABASE_SECRET_KEY` (or
  `SUPABASE_SERVICE_ROLE_KEY`), which bypasses RLS.
- **No policies for other roles.** No `storage.objects` policy is created for `anon` or
  `authenticated`, so the publishable key and Supabase Auth users cannot list, read or write
  anything. This app has its own auth and does not use Supabase Auth.
- **Signed URLs for browsers.** Browsers never receive the secret key. To preview or download
  a file, the API checks the user's role and returns a signed URL that is valid for
  `STORAGE_SIGNED_URL_TTL_SECONDS` (default 300 s).
- **Downloads keep the original name.** Pass `download_name` to
  `create_signed_url(..., download_name=...)` so the file is saved under its original
  (Vietnamese) name.

## Object keys

```
documents/<document uuid>/<slug of the file name>.<ext>
e.g. documents/8f14e45f-…/quy-che-dao-tao-2026.pdf
```

Keys are ASCII, because Supabase rejects many non-ASCII characters. The slug comes from
`core/slug.py`. The original file name, the title typed in the form, the size and the MIME type
belong in `knowledge_documents`. They are not stored in the key. Using the document id as the
folder keeps names from colliding, and lets a delete remove the whole prefix.

## Client

`SupabaseStorage` in `app/services/storage.py` is a small async httpx client for the Storage
REST API (`/storage/v1`). It has these methods:

- `get_bucket` / `create_bucket` / `update_bucket`
- `upload(key, data, content_type, upsert=False)`
- `download(key)`
- `create_signed_url(key, expires_in, download_name=None)`
- `remove(keys)`

Errors raise `StorageError` (with `status_code`). Missing configuration raises
`StorageNotConfigured`. `SupabaseStorage.from_settings(settings)` reads `SUPABASE_URL`, the
secret key and `STORAGE_BUCKET`. Unit tests are in `apps/api/tests/test_storage_unit.py` and
use `httpx.MockTransport`, so they make no network calls.

## Next steps (upload API)

1. **Migration.** Add the file columns to `knowledge_documents`: `title`, `original_filename`,
   `storage_key` (unique), `mime_type`, `size_bytes`, `sha256` and `uploaded_by`.
2. **Upload endpoint.** `POST /api/v1/documents` (multipart: file, title, category_id), for
   ADMIN, and later ACADEMIC_STAFF. It does the following:
   1. Validates the extension and MIME type with `content_type_for`, and also checks the magic
      bytes.
   2. Enforces the size limit.
   3. Inserts the row, then uploads to `document_object_key(id, filename)`.
   4. If the upload fails, deletes the row. If the commit fails, removes the object.
3. **Download endpoint.** `GET /api/v1/documents/{id}/download` returns a signed URL.
4. **Delete.** `DELETE` removes the row and the object.
5. **Frontend.** Replace the mock `handleFilesSubmitted` in
   `components/admin/knowledge/KnowledgeSourcesContent.tsx`.
