"""Seed the crawled student-portal files into the knowledge base (/admin/documents).

Usage (from repo root):
    uv run python -m scripts.seed_knowledge_documents            # dry run: list what would be added
    uv run python -m scripts.seed_knowledge_documents --apply    # upload to Storage + insert rows

Source: data/crawled/sv_epu/<category folder>/<article>/files/<file> (scripts/crawler).
- Category: the folder name is the slug of an existing document category
  (ban-tin-xu-huong, cam-nang-sinh-vien, quy-dinh-quy-che, thong-bao-chung).
- Title: the file name without its extension, underscores shown as spaces.
- Each file goes through the same service as the upload API (type, content, size checks), so a
  file whose content is already in the knowledge base (same SHA-256) is skipped, which makes
  re-runs safe.

Needs DATABASE_URL (migrated to 0004), SUPABASE_URL, SUPABASE_SECRET_KEY. Documents are
attributed to DEV_ADMIN_EMAIL when that account exists.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from dataclasses import dataclass
from pathlib import Path

from app.core.config import settings
from app.db import session as db_session
from app.db.models import DocumentCategory, User
from app.services import knowledge_document_service as service
from app.services.knowledge_document_service import DocumentError, DuplicateFile
from app.services.storage import SupabaseStorage, content_type_for
from sqlalchemy import func, select

REPO_ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = REPO_ROOT / "data" / "crawled" / "sv_epu"


@dataclass(frozen=True)
class SeedFile:
    path: Path
    category_slug: str
    title: str


def title_from_file_name(name: str) -> str:
    return " ".join(Path(name).stem.replace("_", " ").split())


def collect_files(source: Path = SOURCE_DIR) -> list[SeedFile]:
    files = []
    for path in sorted(source.glob("*/*/files/*")):
        if path.is_file():
            category_slug = path.relative_to(source).parts[0]
            files.append(SeedFile(path, category_slug, title_from_file_name(path.name)))
    return files


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--apply", action="store_true", help="upload and insert (default: dry run)"
    )
    args = parser.parse_args(argv)
    # Titles and category names are Vietnamese; a Windows console defaults to cp1252.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    files = collect_files()
    db_session.init_db()
    if db_session.AsyncSessionLocal is None:
        print("error: DATABASE_URL is not set.", file=sys.stderr)
        return 2

    async with db_session.AsyncSessionLocal() as db:
        categories = {c.slug: c for c in await db.scalars(select(DocumentCategory))}
        uploader_id = await db.scalar(
            select(User.id).where(
                func.lower(User.email) == settings.dev_admin_email.lower()
            )
        )
        missing = sorted({f.category_slug for f in files} - set(categories))
        if missing:
            print(f"error: no document category with slug {missing}.", file=sys.stderr)
            return 2

        print(f"Target database: {settings.masked_database_url}")
        print(f"{len(files)} files in {SOURCE_DIR.relative_to(REPO_ROOT)}")
        if not args.apply:
            for f in files:
                note = "" if content_type_for(f.path.name) else "  (unsupported type)"
                print(f"  [{categories[f.category_slug].name}] {f.title}{note}")
            print("Dry run: nothing changed. Re-run with --apply.")
            return 0

        added = skipped = failed = 0
        async with SupabaseStorage.from_settings(settings) as storage:
            for f in files:
                category = categories[f.category_slug]
                try:
                    await service.upload_document(
                        db,
                        storage,
                        file_name=f.path.name,
                        data=f.path.read_bytes(),
                        title=f.title,
                        category_id=category.id,
                        uploader_id=uploader_id,
                    )
                    added += 1
                    print(f"  added    [{category.name}] {f.title}")
                except DuplicateFile as exc:
                    skipped += 1
                    print(f"  skipped  [{category.name}] {f.title}: {exc.message}")
                except DocumentError as exc:
                    failed += 1
                    print(
                        f"  FAILED   [{category.name}] {f.title}: {exc.code} {exc.message}"
                    )
        print(
            f"Added {added}, skipped {skipped} (already in the knowledge base), failed {failed}."
        )
        return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
