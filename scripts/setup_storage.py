"""Create or update the Supabase Storage buckets for uploaded documents and their Markdown.

Usage (from repo root):
    uv run python -m scripts.setup_storage                    # dry run: show what would change
    uv run python -m scripts.setup_storage --apply            # create / update the buckets
    uv run python -m scripts.setup_storage --apply --verify   # + round-trip a probe file

Needs SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY). Three private buckets:
- STORAGE_BUCKET (default knowledge-documents): the original files
  (app.services.storage.documents_bucket_spec: 50MB, PDF/DOC/DOCX/PPTX/XLSX/JPG/PNG);
- STORAGE_MARKDOWN_BUCKET (default knowledge-markdown): Markdown and JSON written by the
  document pipeline (markdown_bucket_spec: 10MB), kept apart from the original files.
- STORAGE_TICKET_BUCKET (default ticket-attachments): support ticket attachments
  (ticket_bucket_spec: 10MB, PDF/JPG/PNG).
Idempotent: an existing bucket is only updated when its settings differ from its spec.

--verify uploads a small probe file to each bucket under `_healthcheck/`, checks that the backend
can read it, that a signed URL works, that the public URL and the publishable key cannot read it,
then deletes it.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from collections.abc import Callable
from dataclasses import dataclass
from uuid import uuid4

import httpx
from app.core.config import settings
from app.services.storage import (
    MARKDOWN_CONTENT_TYPE,
    BucketSpec,
    StorageError,
    StorageNotConfigured,
    SupabaseStorage,
    documents_bucket_spec,
    markdown_bucket_spec,
    ticket_bucket_spec,
)

PROBE_PDF = b"%PDF-1.4\n% storage healthcheck\n%%EOF\n"
PROBE_MD = "# Kiểm tra storage\n".encode()


@dataclass(frozen=True)
class Target:
    bucket: str
    spec_for: Callable[[str], BucketSpec]
    probe: bytes
    content_type: str
    suffix: str


def targets() -> list[Target]:
    return [
        Target(
            settings.storage_bucket,
            documents_bucket_spec,
            PROBE_PDF,
            "application/pdf",
            "pdf",
        ),
        Target(
            settings.storage_markdown_bucket,
            markdown_bucket_spec,
            PROBE_MD,
            MARKDOWN_CONTENT_TYPE,
            "md",
        ),
        Target(
            settings.storage_ticket_bucket,
            ticket_bucket_spec,
            PROBE_PDF,
            "application/pdf",
            "pdf",
        ),
    ]


async def ensure_bucket(
    storage: SupabaseStorage, *, apply: bool, spec_for: Callable[[str], BucketSpec]
) -> bool:
    spec = spec_for(storage.bucket)
    current = await storage.get_bucket()
    if current is None:
        print(
            f"Bucket '{spec.id}' does not exist: {'creating' if apply else 'would create'}."
        )
        if apply:
            await storage.create_bucket(spec)
        return True
    diffs = spec.differences(current)
    if not diffs:
        print(f"Bucket '{spec.id}' is up to date.")
        return False
    print(
        f"Bucket '{spec.id}' differs ({', '.join(diffs)}): "
        f"{'updating' if apply else 'would update'}."
    )
    if apply:
        await storage.update_bucket(spec)
    return True


async def verify(storage: SupabaseStorage, target: Target) -> list[str]:
    """Round-trip a probe object; returns the failed checks."""
    failures: list[str] = []
    key = f"_healthcheck/{uuid4()}.{target.suffix}"
    base = settings.supabase_url.rstrip("/") + "/storage/v1"
    await storage.upload(key, target.probe, target.content_type)
    try:
        if await storage.download(key) != target.probe:
            failures.append("backend download returned different bytes")
        signed = await storage.create_signed_url(key, 60)
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.get(signed)
            if response.status_code != 200 or response.content != target.probe:
                failures.append(f"signed URL -> {response.status_code}")
            public = await client.get(f"{base}/object/public/{storage.bucket}/{key}")
            if public.status_code == 200:
                failures.append("bucket is publicly readable")
            anon_key = settings.effective_publishable_key
            if anon_key:
                anon = await client.get(
                    f"{base}/object/authenticated/{storage.bucket}/{key}",
                    headers={"apikey": anon_key},
                )
                if anon.status_code == 200:
                    failures.append("publishable key can read objects")
    finally:
        await storage.remove([key])
    return failures


async def setup_target(target: Target, *, apply: bool, check: bool) -> int:
    try:
        storage = SupabaseStorage.from_settings(settings, bucket=target.bucket)
    except StorageNotConfigured as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    async with storage:
        try:
            await ensure_bucket(storage, apply=apply, spec_for=target.spec_for)
            if not check:
                return 0
            if not apply and await storage.get_bucket() is None:
                print(
                    f"Skipping --verify of '{target.bucket}': the bucket does not exist yet "
                    "(add --apply)."
                )
                return 1
            failures = await verify(storage, target)
            if failures:
                for failure in failures:
                    print(f"FAIL ({target.bucket}): {failure}", file=sys.stderr)
                return 1
            print(
                f"Verify OK ({target.bucket}): private bucket, backend read/write, "
                "signed URL, cleanup."
            )
        except StorageError as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 1
    return 0


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--apply", action="store_true", help="create / update the buckets"
    )
    parser.add_argument("--verify", action="store_true", help="round-trip a probe file")
    args = parser.parse_args(argv)

    if settings.storage_bucket == settings.storage_markdown_bucket:
        print(
            "error: STORAGE_MARKDOWN_BUCKET must differ from STORAGE_BUCKET.",
            file=sys.stderr,
        )
        return 2
    print(f"Supabase project: {settings.supabase_url}")
    for target in targets():
        code = await setup_target(target, apply=args.apply, check=args.verify)
        if code:
            return code
    if not args.apply:
        print("Dry run: nothing changed. Re-run with --apply.")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
