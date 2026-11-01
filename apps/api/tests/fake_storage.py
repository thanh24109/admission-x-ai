"""In-memory stand-in for app.services.storage.SupabaseStorage (no network)."""

from __future__ import annotations

import io
import zipfile

from app.services.storage import StorageError


class FakeStorage:
    bucket = "knowledge-documents"

    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, str]] = {}
        self.fail_upload = False
        self.fail_remove = False
        self.signed: list[tuple[str, int, str | None]] = []

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc) -> None:
        return None

    async def upload(self, key: str, data: bytes, content_type: str, *, upsert: bool = False):
        if self.fail_upload:
            raise StorageError("upload failed", 500)
        if key in self.objects and not upsert:
            raise StorageError("The resource already exists", 409)
        self.objects[key] = (data, content_type)

    async def download(self, key: str) -> bytes:
        if key not in self.objects:
            raise StorageError("Object not found", 404)
        return self.objects[key][0]

    async def create_signed_url(
        self, key: str, expires_in: int, *, download_name: str | None = None
    ) -> str:
        if key not in self.objects:
            raise StorageError("Object not found", 404)
        self.signed.append((key, expires_in, download_name))
        suffix = "&download=1" if download_name else ""
        return f"https://storage.test/sign/{key}?token=t{suffix}"

    async def remove(self, keys: list[str]) -> None:
        if self.fail_remove:
            raise StorageError("remove failed", 500)
        for key in keys:
            self.objects.pop(key, None)


# --- sample files whose bytes pass the server's content check ----------------------------------


def pdf_bytes(marker: str = "") -> bytes:
    return f"%PDF-1.4\n% {marker}\n%%EOF\n".encode()


def png_bytes(marker: str = "") -> bytes:
    return b"\x89PNG\r\n\x1a\n" + marker.encode() + b"\x00" * 16


def jpg_bytes(marker: str = "") -> bytes:
    return b"\xff\xd8\xff\xe0" + marker.encode() + b"\x00" * 16


def ooxml_bytes(folder: str = "word/", marker: str = "") -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as package:
        package.writestr("[Content_Types].xml", "<Types/>")
        package.writestr(f"{folder}document.xml", f"<doc>{marker}</doc>")
    return buffer.getvalue()
