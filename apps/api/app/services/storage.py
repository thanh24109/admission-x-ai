"""Supabase Storage for uploaded knowledge documents (docs/storage/01-supabase-storage.md).

The bucket is private: no storage.objects policy grants anon/authenticated anything, so only
the backend (with the secret / service-role key, which bypasses RLS) reads and writes files.
Browsers get short-lived signed URLs from the API instead of direct access.

Object keys are ASCII (Supabase rejects many non-ASCII keys):
`documents/<document uuid>/<slug of the file name>.<ext>`; the original file name is kept in
the database, not in the key.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import PurePosixPath
from typing import Any, Self
from urllib.parse import quote
from uuid import UUID

import httpx

from app.core.config import Settings
from app.core.slug import slugify

MAX_FILE_BYTES = 50 * 1024 * 1024

# Extension -> MIME type accepted by the bucket (matches the upload form in apps/web).
ALLOWED_FILE_TYPES: dict[str, str] = {
    "pdf": "application/pdf",
    "doc": "application/msword",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
}


@dataclass(frozen=True)
class BucketSpec:
    id: str
    public: bool
    file_size_limit: int
    allowed_mime_types: tuple[str, ...]

    def as_payload(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.id,
            "public": self.public,
            "file_size_limit": self.file_size_limit,
            "allowed_mime_types": list(self.allowed_mime_types),
        }

    def differences(self, current: dict[str, Any]) -> list[str]:
        """Fields of an existing bucket that do not match this spec."""
        diffs = []
        if bool(current.get("public")) != self.public:
            diffs.append(f"public: {current.get('public')} -> {self.public}")
        if current.get("file_size_limit") != self.file_size_limit:
            diffs.append(
                f"file_size_limit: {current.get('file_size_limit')} -> {self.file_size_limit}"
            )
        if sorted(current.get("allowed_mime_types") or []) != sorted(self.allowed_mime_types):
            diffs.append("allowed_mime_types")
        return diffs


def documents_bucket_spec(bucket_id: str) -> BucketSpec:
    return BucketSpec(
        id=bucket_id,
        public=False,
        file_size_limit=MAX_FILE_BYTES,
        allowed_mime_types=tuple(sorted(set(ALLOWED_FILE_TYPES.values()))),
    )


# Markdown produced by the pipeline (extracted / reviewed / curated) and its JSON sidecars.
MARKDOWN_CONTENT_TYPE = "text/markdown"  # always UTF-8; the bucket matches the bare type
MAX_MARKDOWN_BYTES = 10 * 1024 * 1024


def markdown_bucket_spec(bucket_id: str) -> BucketSpec:
    return BucketSpec(
        id=bucket_id,
        public=False,
        file_size_limit=MAX_MARKDOWN_BYTES,
        allowed_mime_types=("application/json", "text/markdown"),
    )


class StorageError(RuntimeError):
    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


class StorageNotConfigured(StorageError):
    pass


def file_extension(file_name: str) -> str:
    return PurePosixPath(file_name).suffix.lower().lstrip(".")


def content_type_for(file_name: str) -> str | None:
    """MIME type for an accepted file name; None when the type is not allowed."""
    return ALLOWED_FILE_TYPES.get(file_extension(file_name))


def document_object_key(document_id: UUID, file_name: str) -> str:
    ext = file_extension(file_name)
    if ext not in ALLOWED_FILE_TYPES:
        raise ValueError(f"Unsupported file type: {file_name!r}")
    stem = slugify(PurePosixPath(file_name).stem) or "tai-lieu"
    return f"documents/{document_id}/{stem}.{ext}"


# Support ticket attachments: proof photos, screenshots of errors, scanned papers.
MAX_TICKET_ATTACHMENT_BYTES = 10 * 1024 * 1024
TICKET_ATTACHMENT_TYPES: dict[str, str] = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
}


def ticket_bucket_spec(bucket_id: str) -> BucketSpec:
    return BucketSpec(
        id=bucket_id,
        public=False,
        file_size_limit=MAX_TICKET_ATTACHMENT_BYTES,
        allowed_mime_types=tuple(sorted(set(TICKET_ATTACHMENT_TYPES.values()))),
    )


def ticket_attachment_key(ticket_id: UUID, attachment_id: UUID, file_name: str) -> str:
    """tickets/<ticket uuid>/<attachment uuid>.<ext>: ASCII only, the name lives in the DB."""
    ext = file_extension(file_name)
    if ext not in TICKET_ATTACHMENT_TYPES:
        raise ValueError(f"Unsupported attachment type: {file_name!r}")
    return f"tickets/{ticket_id}/{attachment_id}.{ext}"


def markdown_object_key(document_id: UUID, version_no: int, name: str = "extracted.md") -> str:
    """Key in the Markdown bucket: documents/<document uuid>/v<version>/<name>."""
    return f"documents/{document_id}/v{version_no}/{name}"


class SupabaseStorage:
    """Minimal async client for the Supabase Storage REST API (/storage/v1)."""

    def __init__(
        self,
        base_url: str,
        secret_key: str,
        bucket: str,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = 60.0,
    ) -> None:
        self.bucket = bucket
        self._client = httpx.AsyncClient(
            base_url=base_url.rstrip("/") + "/storage/v1",
            headers={"apikey": secret_key, "Authorization": f"Bearer {secret_key}"},
            transport=transport,
            timeout=timeout,
        )

    @classmethod
    def from_settings(
        cls, settings: Settings, *, bucket: str | None = None, **kwargs: Any
    ) -> SupabaseStorage:
        """Client of the documents bucket, or of `bucket` (e.g. the Markdown bucket)."""
        key = settings.effective_secret_key
        if not settings.supabase_url or not key:
            raise StorageNotConfigured(
                "SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required."
            )
        return cls(settings.supabase_url, key, bucket or settings.storage_bucket, **kwargs)

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *exc: object) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        await self._client.aclose()

    async def _request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        try:
            response = await self._client.request(method, url, **kwargs)
        except httpx.HTTPError as exc:
            raise StorageError(f"Storage request failed: {exc}") from exc
        if response.is_error:
            raise StorageError(
                f"{method} {url} -> {response.status_code}: {_error_message(response)}",
                response.status_code,
            )
        return response

    def _object_url(self, key: str, prefix: str = "object") -> str:
        return f"/{prefix}/{quote(self.bucket)}/{quote(key)}"

    # Buckets

    async def get_bucket(self) -> dict[str, Any] | None:
        response = await self._client.get(f"/bucket/{quote(self.bucket)}")
        if response.status_code in (400, 404) and "not found" in _error_message(response).lower():
            return None
        if response.is_error:
            raise StorageError(
                f"GET bucket -> {response.status_code}: {_error_message(response)}",
                response.status_code,
            )
        return response.json()

    async def create_bucket(self, spec: BucketSpec) -> None:
        await self._request("POST", "/bucket", json=spec.as_payload())

    async def update_bucket(self, spec: BucketSpec) -> None:
        payload = spec.as_payload()
        payload.pop("name")
        await self._request("PUT", f"/bucket/{quote(spec.id)}", json=payload)

    # Objects

    async def upload(
        self, key: str, data: bytes, content_type: str, *, upsert: bool = False
    ) -> None:
        await self._request(
            "POST",
            self._object_url(key),
            content=data,
            headers={"Content-Type": content_type, "x-upsert": "true" if upsert else "false"},
        )

    async def download(self, key: str) -> bytes:
        response = await self._request("GET", self._object_url(key, "object/authenticated"))
        return response.content

    async def create_signed_url(
        self, key: str, expires_in: int, *, download_name: str | None = None
    ) -> str:
        """Absolute URL that lets anyone holding it read the object for `expires_in` seconds."""
        response = await self._request(
            "POST", self._object_url(key, "object/sign"), json={"expiresIn": expires_in}
        )
        signed = response.json().get("signedURL") or response.json().get("signedUrl")
        if not signed:
            raise StorageError("Storage did not return a signed URL.")
        url = str(self._client.base_url).rstrip("/") + signed
        if download_name:
            url += f"&download={quote(download_name)}"
        return url

    async def remove(self, keys: list[str]) -> None:
        if keys:
            await self._request("DELETE", f"/object/{quote(self.bucket)}", json={"prefixes": keys})


def _error_message(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        return response.text[:200]
    if isinstance(body, dict):
        return str(body.get("message") or body.get("error") or body)[:200]
    return str(body)[:200]
