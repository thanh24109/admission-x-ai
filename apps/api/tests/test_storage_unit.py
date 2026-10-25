"""Supabase Storage client (app/services/storage.py) against a mocked HTTP transport."""

from __future__ import annotations

import asyncio
import json
from uuid import UUID

import httpx
import pytest

from app.core.config import Settings
from app.services.storage import (
    ALLOWED_FILE_TYPES,
    MAX_FILE_BYTES,
    StorageError,
    StorageNotConfigured,
    SupabaseStorage,
    content_type_for,
    document_object_key,
    documents_bucket_spec,
)

DOC_ID = UUID("8f14e45f-ceea-467a-9f05-4e2b1f0d3c11")


def make_storage(handler) -> tuple[SupabaseStorage, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request)

    storage = SupabaseStorage(
        "https://proj.supabase.co/",
        "sb_secret_test",
        "knowledge-documents",
        transport=httpx.MockTransport(record),
    )
    return storage, seen


def run(coro):
    return asyncio.run(coro)


def test_object_key_is_ascii_and_scoped_to_the_document() -> None:
    key = document_object_key(DOC_ID, "Quy chế đào tạo 2026 (bản cuối).PDF")
    assert key == f"documents/{DOC_ID}/quy-che-dao-tao-2026-ban-cuoi.pdf"
    assert document_object_key(DOC_ID, "ảnh.png").endswith("/anh.png")
    assert document_object_key(DOC_ID, "!!!.docx").endswith("/tai-lieu.docx")
    with pytest.raises(ValueError):
        document_object_key(DOC_ID, "script.exe")


def test_allowed_types_match_the_upload_form() -> None:
    assert set(ALLOWED_FILE_TYPES) == {"pdf", "doc", "docx", "pptx", "xlsx", "jpg", "jpeg", "png"}
    assert content_type_for("anh.JPEG") == "image/jpeg"
    assert content_type_for("notes.txt") is None


def test_bucket_spec_is_private_and_limited() -> None:
    spec = documents_bucket_spec("knowledge-documents")
    assert spec.public is False
    assert spec.file_size_limit == MAX_FILE_BYTES
    assert "image/png" in spec.allowed_mime_types
    assert spec.differences(spec.as_payload()) == []
    assert spec.differences({**spec.as_payload(), "public": True}) == ["public: True -> False"]


def test_from_settings_requires_url_and_secret_key() -> None:
    with pytest.raises(StorageNotConfigured):
        SupabaseStorage.from_settings(Settings(_env_file=None, supabase_url=None))
    storage = SupabaseStorage.from_settings(
        Settings(
            _env_file=None,
            supabase_url="https://p.supabase.co",
            supabase_service_role_key="k",
            storage_bucket="b",
        )
    )
    assert storage.bucket == "b"
    run(storage.aclose())


def test_requests_carry_the_secret_key() -> None:
    storage, seen = make_storage(lambda r: httpx.Response(200, json={"Key": "x"}))
    run(storage.upload("documents/a/b.pdf", b"%PDF", "application/pdf"))
    [request] = seen
    assert request.method == "POST"
    assert request.url.path == "/storage/v1/object/knowledge-documents/documents/a/b.pdf"
    assert request.headers["apikey"] == "sb_secret_test"
    assert request.headers["authorization"] == "Bearer sb_secret_test"
    assert request.headers["content-type"] == "application/pdf"
    assert request.headers["x-upsert"] == "false"
    run(storage.aclose())


def test_get_bucket_returns_none_when_missing() -> None:
    storage, _ = make_storage(
        lambda r: httpx.Response(
            400,
            json={"statusCode": "404", "error": "Bucket not found", "message": "Bucket not found"},
        )
    )
    assert run(storage.get_bucket()) is None
    run(storage.aclose())


def test_signed_url_is_absolute() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert json.loads(request.content) == {"expiresIn": 300}
        return httpx.Response(
            200, json={"signedURL": "/object/sign/knowledge-documents/documents/a/b.pdf?token=t"}
        )

    storage, _ = make_storage(handler)
    url = run(storage.create_signed_url("documents/a/b.pdf", 300, download_name="Quy chế.pdf"))
    assert url == (
        "https://proj.supabase.co/storage/v1/object/sign/knowledge-documents/documents/a/b.pdf"
        "?token=t&download=Quy%20ch%E1%BA%BF.pdf"
    )
    run(storage.aclose())


def test_errors_raise_storage_error_with_status() -> None:
    storage, _ = make_storage(
        lambda r: httpx.Response(400, json={"message": "mime type text/plain is not supported"})
    )
    with pytest.raises(StorageError) as excinfo:
        run(storage.upload("k.txt", b"x", "text/plain"))
    assert excinfo.value.status_code == 400
    assert "not supported" in str(excinfo.value)
    run(storage.aclose())


def test_remove_sends_prefixes_and_skips_empty() -> None:
    storage, seen = make_storage(lambda r: httpx.Response(200, json=[]))
    run(storage.remove([]))
    run(storage.remove(["documents/a/b.pdf"]))
    [request] = seen
    assert request.method == "DELETE"
    assert json.loads(request.content) == {"prefixes": ["documents/a/b.pdf"]}
    run(storage.aclose())
