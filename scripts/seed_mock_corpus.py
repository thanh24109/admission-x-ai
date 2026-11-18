"""Seed the mock academic corpus into the knowledge base, through the real document pipeline.

Usage (from repo root):
    uv run python -m scripts.seed_mock_corpus                    # dry run: list the documents
    uv run python -m scripts.seed_mock_corpus --build            # rebuild files/ (Windows + Word)
    uv run python -m scripts.seed_mock_corpus --check            # extract files/ locally, no DB
    uv run python -m scripts.seed_mock_corpus --apply            # upload, extract, approve, index
    uv run python -m scripts.seed_mock_corpus --remove           # list the seeded mock documents
    uv run python -m scripts.seed_mock_corpus --remove --apply   # delete them (rows, files, chunks)

Source: evals/corpus/academic_mock_v1 (see its README). Each Markdown source is laid out as a
formatted administrative document; `--build` writes the DOCX files and exports the PDF ones with
Microsoft Word into `files/` (committed, with a manifest). `--apply` uploads those files like a
user upload; they are extracted by the worker stages, approved at both reviews
by DEV_ADMIN_EMAIL with every section kept, and indexed (OpenAI embeddings). The documents are
synthetic: titles start with "[Mẫu]", the files say they have no legal value, and every row
carries the keyword `tai-lieu-mau-academic-v1`, which `--remove` uses. Re-runs continue
documents where they stopped and skip those already indexed.

Needs DATABASE_URL, SUPABASE_URL, SUPABASE_SECRET_KEY and OPENAI_API_KEY; the pipeline worker
does not need to run (this script runs the queued jobs itself, alongside any running worker).
"""

from __future__ import annotations

import argparse
import asyncio
import sys
import time
from collections.abc import Callable

from app.ai.ingestion.models import ExtractionMode, ExtractionPlan
from app.ai.ingestion.router import build_markdown, open_source
from app.ai.ingestion.sections import split_sections
from app.core.config import settings
from app.db import session as db_session
from app.db.models import DocumentCategory, KnowledgeDocument, User
from app.services import extraction_service, review_service
from app.services import knowledge_document_service as documents
from app.services.ingestion_worker import IngestionWorker
from app.services.storage import SupabaseStorage
from sqlalchemy import func, select

from evals.academic.corpus import (
    DISCLAIMER,
    MARKER,
    MockDocument,
    build_files,
    built_file,
    check_renderable,
    load_corpus,
    load_manifest,
)
from evals.academic.golden import load_golden, validate
from workers.ingestion.worker import build_handlers

STEP_TIMEOUT_SECONDS = 20 * 60


def stale_files(corpus: list[MockDocument]) -> list[str]:
    """Documents whose built file is missing or older than their Markdown source."""
    manifest = load_manifest()
    return [
        document.key
        for document in corpus
        if manifest.get(document.key, {}).get("source_sha256") != document.source_sha256
    ]


def check_locally(corpus: list[MockDocument]) -> int:
    """Run the extractors on the built files; the golden dataset must hold on what they read."""
    problems = [
        problem for document in corpus for problem in check_renderable(document)
    ]
    problems += [
        f"{key}: file not rebuilt since its source changed"
        for key in stale_files(corpus)
    ]
    extracted = {}
    for document in corpus:
        source = open_source(document.format, built_file(document))
        try:
            pages = [
                source.extract_page(n, ExtractionPlan(ExtractionMode.AUTO))
                for n in range(1, source.page_count + 1)
            ]
        finally:
            source.close()
        sections = split_sections(build_markdown(document.title, pages))
        extracted[document.key] = {section.heading: section for section in sections}
        chars = sum(section.char_count for section in sections)
        print(
            f"  {document.key:32} {document.format:4} {len(pages):2} page(s), "
            f"{len(sections):2} sections, {chars:6} characters"
        )
    problems += [f"extracted: {p}" for p in validate(load_golden(), corpus, extracted)]
    for problem in problems:
        print(f"  PROBLEM {problem}")
    print("Local check passed." if not problems else f"{len(problems)} problem(s).")
    return 1 if problems else 0


async def _mock_rows(sessions) -> dict[str, KnowledgeDocument]:
    async with sessions() as db:
        rows = await db.scalars(
            select(KnowledgeDocument).where(
                KnowledgeDocument.keywords.contains([MARKER])
            )
        )
        return {row.title: row for row in rows}


async def _drain(
    sessions,
    worker: IngestionWorker,
    titles: list[str],
    done: Callable[[KnowledgeDocument], bool],
    step: str,
) -> dict[str, KnowledgeDocument]:
    """Run queued jobs until every document in `titles` satisfies `done`."""
    started = time.monotonic()
    while True:
        rows = await _mock_rows(sessions)
        waiting = [title for title in titles if not done(rows[title])]
        if not waiting:
            return rows
        if time.monotonic() - started > STEP_TIMEOUT_SECONDS:
            raise TimeoutError(f"{step}: {len(waiting)} document(s) still waiting")
        if not await worker.run_once():
            await asyncio.sleep(3)


async def seed(corpus: list[MockDocument]) -> int:
    stale = stale_files(corpus)
    if stale:
        print(
            f"error: rebuild the files first (--build): {', '.join(stale)}",
            file=sys.stderr,
        )
        return 2
    if not settings.openai_api_key:
        print(
            "error: OPENAI_API_KEY is not set; the index step needs embeddings.",
            file=sys.stderr,
        )
        return 2
    sessions = db_session.AsyncSessionLocal
    async with sessions() as db:
        categories = {c.slug: c for c in await db.scalars(select(DocumentCategory))}
        admin_id = await db.scalar(
            select(User.id).where(
                func.lower(User.email) == settings.dev_admin_email.lower()
            )
        )
    if admin_id is None:
        print(
            f"error: no account {settings.dev_admin_email} (run npm run seed:dev).",
            file=sys.stderr,
        )
        return 2
    missing = sorted({d.category for d in corpus} - set(categories))
    if missing:
        print(f"error: no document category with slug {missing}.", file=sys.stderr)
        return 2

    titles = [document.title for document in corpus]
    files = SupabaseStorage.from_settings(settings)
    notes = SupabaseStorage.from_settings(
        settings, bucket=settings.storage_markdown_bucket
    )
    worker = IngestionWorker(
        sessions, build_handlers(), lease_seconds=settings.ingestion_lease_seconds
    )
    try:
        existing = await _mock_rows(sessions)
        async with sessions() as db:
            for document in corpus:
                if document.title in existing:
                    continue
                await documents.upload_document(
                    db,
                    files,
                    file_name=document.file_name,
                    data=built_file(document),
                    title=document.title,
                    category_id=categories[document.category].id,
                    description=DISCLAIMER,
                    keywords=[MARKER, document.key],
                    uploader_id=admin_id,
                )
                print(f"  uploaded  {document.key}")

        rows = await _mock_rows(sessions)
        async with sessions() as db:
            for title in titles:
                if rows[title].extraction_status in ("uploaded", "extraction_failed"):
                    await extraction_service.request_extraction(
                        db,
                        files,
                        rows[title].id,
                        actor_id=admin_id,
                        mode=ExtractionMode.AUTO,
                        confirm_large=True,
                        max_pages=settings.ingestion_max_pages_without_confirmation,
                    )
        print("  extracting...")
        rows = await _drain(
            sessions,
            worker,
            titles,
            lambda row: (
                row.extraction_status in ("extracted", "extraction_failed", "needs_vlm")
            ),
            "extraction",
        )
        stuck = [t for t in titles if rows[t].extraction_status != "extracted"]
        if stuck:
            for title in stuck:
                print(f"  FAILED extraction: {title}: {rows[title].processing_error}")
            return 1

        async with sessions() as db:
            for title in titles:
                row = rows[title]
                if row.review_status == "needs_extraction_review":
                    await review_service.approve_extraction(
                        db,
                        notes,
                        row.id,
                        actor_id=admin_id,
                        version_id=row.current_version_id,
                    )
        rows = await _mock_rows(sessions)
        async with sessions() as db:
            for title in titles:
                row = rows[title]
                if row.review_status == "needs_curation_review":
                    await review_service.approve_curation(
                        db,
                        notes,
                        row.id,
                        actor_id=admin_id,
                        version_id=row.current_version_id,
                    )
        print("  indexing...")
        rows = await _drain(
            sessions,
            worker,
            titles,
            lambda row: row.index_status in ("indexed", "index_failed"),
            "index",
        )
    finally:
        await files.aclose()
        await notes.aclose()

    failed = [t for t in titles if rows[t].index_status != "indexed"]
    for title in titles:
        mark = (
            "indexed"
            if title not in failed
            else f"FAILED: {rows[title].processing_error}"
        )
        print(f"  {title}: {mark}")
    print(f"Indexed {len(titles) - len(failed)}/{len(titles)} mock documents.")
    return 1 if failed else 0


async def remove(apply: bool) -> int:
    sessions = db_session.AsyncSessionLocal
    rows = await _mock_rows(sessions)
    for title in sorted(rows):
        print(f"  {title}")
    if not rows:
        print("No mock documents in the knowledge base.")
        return 0
    if not apply:
        print(
            f"{len(rows)} mock document(s). Dry run: re-run with --remove --apply to delete them."
        )
        return 0
    files = SupabaseStorage.from_settings(settings)
    notes = SupabaseStorage.from_settings(
        settings, bucket=settings.storage_markdown_bucket
    )
    try:
        async with sessions() as db:
            deleted = await documents.delete_documents(
                db, files, [row.id for row in rows.values()], notes
            )
    finally:
        await files.aclose()
        await notes.aclose()
    print(f"Deleted {deleted} mock document(s) with their versions, chunks and files.")
    return 0


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apply", action="store_true", help="change the database")
    parser.add_argument(
        "--build", action="store_true", help="rebuild the files with Microsoft Word"
    )
    parser.add_argument(
        "--check", action="store_true", help="extract the built files locally only"
    )
    parser.add_argument(
        "--remove", action="store_true", help="remove the seeded mock documents"
    )
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    corpus = load_corpus()
    if args.build:
        for key, entry in build_files(corpus).items():
            print(f"  built {entry['file']:36} {key}")
        return 0
    if args.check:
        return check_locally(corpus)
    db_session.init_db()
    if db_session.AsyncSessionLocal is None:
        print("error: DATABASE_URL is not set.", file=sys.stderr)
        return 2
    print(f"Target database: {settings.masked_database_url}")
    try:
        if args.remove:
            return await remove(args.apply)
        if not args.apply:
            for document in corpus:
                print(f"  [{document.category}] {document.format:4} {document.title}")
            print(f"{len(corpus)} mock documents. Dry run: re-run with --apply.")
            return 0
        return await seed(corpus)
    finally:
        await db_session.close_db()


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
