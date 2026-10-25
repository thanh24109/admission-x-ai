"""Create or update the Supabase Storage bucket for uploaded documents.

Usage (from repo root):
    uv run python -m scripts.setup_storage                    # dry run: show what would change
    uv run python -m scripts.setup_storage --apply            # create / update the bucket
    uv run python -m scripts.setup_storage --apply --verify   # + round-trip a probe file

Needs SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY); the bucket name is
STORAGE_BUCKET (default knowledge-documents). Idempotent: an existing bucket is only updated
when its settings differ from app.services.storage.documents_bucket_spec (private, 50MB,
PDF/DOC/DOCX/PPTX/XLSX/JPG/PNG).

--verify uploads a small PDF under `_healthcheck/`, checks that the backend can read it, that a
signed URL works, that the public URL and the publishable key cannot read it, then deletes it.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from uuid import uuid4

import httpx
from app.core.config import settings
from app.services.storage import (
    StorageError,
    StorageNotConfigured,
    SupabaseStorage,
    documents_bucket_spec,
)

PROBE_PDF = b"%PDF-1.4\n% storage healthcheck\n%%EOF\n"


async def ensure_bucket(storage: SupabaseStorage, *, apply: bool) -> bool:
    spec = documents_bucket_spec(storage.bucket)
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


async def verify(storage: SupabaseStorage) -> list[str]:
    """Round-trip a probe object; returns the failed checks."""
    failures: list[str] = []
    key = f"_healthcheck/{uuid4()}.pdf"
    base = settings.supabase_url.rstrip("/") + "/storage/v1"
    await storage.upload(key, PROBE_PDF, "application/pdf")
    try:
        if await storage.download(key) != PROBE_PDF:
            failures.append("backend download returned different bytes")
        signed = await storage.create_signed_url(key, 60)
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.get(signed)
            if response.status_code != 200 or response.content != PROBE_PDF:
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


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--apply", action="store_true", help="create / update the bucket"
    )
    parser.add_argument("--verify", action="store_true", help="round-trip a probe file")
    args = parser.parse_args(argv)

    try:
        storage = SupabaseStorage.from_settings(settings)
    except StorageNotConfigured as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    print(f"Supabase project: {settings.supabase_url}")
    async with storage:
        try:
            await ensure_bucket(storage, apply=args.apply)
            if args.verify:
                if not args.apply and await storage.get_bucket() is None:
                    print(
                        "Skipping --verify: the bucket does not exist yet (add --apply)."
                    )
                    return 1
                failures = await verify(storage)
                if failures:
                    for failure in failures:
                        print(f"FAIL: {failure}", file=sys.stderr)
                    return 1
                print(
                    "Verify OK: private bucket, backend read/write, signed URL, cleanup."
                )
        except StorageError as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 1
    if not args.apply:
        print("Dry run: nothing changed. Re-run with --apply.")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
