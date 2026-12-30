"""Import the EPU document corpus (crawldataepu) into the knowledge base, chunks as they are.

Usage (from repo root):
    uv run python -m scripts.import_epu_corpus                       # dry run
    uv run python -m scripts.import_epu_corpus --apply               # import
    uv run python -m scripts.import_epu_corpus --purge-others --apply

The corpus is read from the repo itself (data/ and tai_lieu/, copied from crawldataepu);
--source or EPU_CORPUS_DIR point elsewhere, e.g. --source E:/crawldataepu.

The corpus is the source of truth (docs/rag-epu/PLAN.md, decisions Q2 and Q6). For every
document of data/catalog.csv the importer stores the original file in the documents bucket,
the Markdown in the Markdown bucket, one approved version whose sections are the corpus chunks,
and the chunks with their BGE-M3 vector and their keyword (BM25) index. The vectors are the
ones crawldataepu computed (data/index/chunks.npy, matched by the SHA-1 of the chunk text);
chunks without one are embedded here with the same model, and chunks of superseded documents
get none (they are never searched). Both reviews are recorded as approved by DEV_ADMIN_EMAIL with a
note saying the content was imported. Imported documents (origin = 'epu_corpus') are read only on the web.

Re-runs compare each document with what was imported before (doc_code, content hash, which includes the embedding model):
  new                  created
  content changed      new version, chunks replaced (embedded again)
  metadata changed     columns updated, nothing embedded
  unchanged            skipped
  gone from catalog    archived (status = 'archived'), never deleted
Every run also writes how each page was read (document_pages: method, OCR confidence, raw text
before correction) and the version provenance (Alembic 0021) where they differ from the
corpus, so the processing tabs of the web show the crawldataepu steps; no new version for that.
`--purge-others` also deletes every document that does not come from the corpus (uploads,
the mock corpus, old seeds) with their files, and the categories left without documents.

Needs DATABASE_URL, SUPABASE_URL, SUPABASE_SECRET_KEY and the BGE-M3 model in the local cache.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import os
import sys
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

from app.ai.embeddings import (
    EmbeddingProvider,
    embedding_provider_from_settings,
)
from app.core.config import settings
from app.db import session as db_session
from app.db.models import (
    EMBEDDING_DIMENSIONS,
    DocumentCategory,
    DocumentChunk,
    DocumentOrigin,
    DocumentPage,
    DocumentReviewEvent,
    DocumentSection,
    DocumentStatus,
    DocumentValidity,
    DocumentVersion,
    ExtractionStatus,
    IndexStatus,
    KnowledgeDocument,
    ReviewAction,
    ReviewStage,
    ReviewStatus,
    SectionDecision,
    User,
)
from app.schemas.document_categories import DocumentCategoryCreate
from app.services import document_category_service as categories_service
from app.services import knowledge_document_service as documents
from app.services.epu_corpus import (
    CORPUS_KEYWORD,
    TOPICS,
    CorpusDocument,
    CorpusError,
    load_corpus,
    load_vectors,
    text_key,
)
from app.services.ingestion_status import sync_document_state
from app.services.rag.keyword_index import index_chunks
from app.services.storage import (
    ALLOWED_FILE_TYPES,
    MARKDOWN_CONTENT_TYPE,
    SupabaseStorage,
    document_object_key,
    markdown_object_key,
)
from sqlalchemy import delete, func, select, update

IMPORT_NOTE = "Nhập từ kho văn bản EPU (crawldataepu): nội dung đã được làm sạch và chia đoạn sẵn."
MARKDOWN_NAME = "imported.md"


@dataclass
class Plan:
    new: list[CorpusDocument] = field(default_factory=list)
    content_changed: list[tuple[CorpusDocument, KnowledgeDocument]] = field(
        default_factory=list
    )
    metadata_changed: list[tuple[CorpusDocument, KnowledgeDocument]] = field(
        default_factory=list
    )
    unchanged: list[CorpusDocument] = field(default_factory=list)
    to_archive: list[KnowledgeDocument] = field(default_factory=list)
    others: list[KnowledgeDocument] = field(default_factory=list)
    missing_topics: list[str] = field(default_factory=list)


def _keywords(item: CorpusDocument) -> list[str]:
    return [
        CORPUS_KEYWORD,
        item.code,
        *([item.issuing_number] if item.issuing_number else []),
    ]


def _metadata(item: CorpusDocument, row: KnowledgeDocument) -> dict[str, object]:
    """The corpus's metadata, except a replacement made on the web.

    An uploaded document may supersede an imported one (review form, "văn bản bị thay thế"):
    `superseded_by` then names a code that is not the corpus's own (codes are "qd-1835", the
    corpus's are listed by `CorpusDocument.code`), and importing again keeps it.
    """
    values = item.metadata()
    replaced_on_web = (
        row.superseded_by is not None
        and row.superseded_by != item.superseded_by
        and row.validity == DocumentValidity.SUPERSEDED.value
        and not item.superseded_by
    )
    if replaced_on_web:
        values["validity"] = row.validity
        values["superseded_by"] = row.superseded_by
    return values


def _metadata_differs(
    item: CorpusDocument, row: KnowledgeDocument, category_id
) -> bool:
    if row.title != item.title or row.category_id != category_id:
        return True
    if row.description != item.description or list(row.keywords) != _keywords(item):
        return True
    if row.status != DocumentStatus.PUBLISHED.value:
        return True
    return any(
        getattr(row, name) != value for name, value in _metadata(item, row).items()
    )


async def build_plan(
    sessions, corpus: list[CorpusDocument]
) -> tuple[Plan, dict[str, DocumentCategory]]:
    plan = Plan()
    async with sessions() as db:
        rows = list(await db.scalars(select(KnowledgeDocument)))
        by_name = {
            c.name.lower(): c for c in await db.scalars(select(DocumentCategory))
        }
    topics = {topic: by_name.get(name.lower()) for topic, name in TOPICS.items()}
    plan.missing_topics = [
        topic for topic, category in topics.items() if category is None
    ]
    imported = {
        row.doc_code: row
        for row in rows
        if row.origin == DocumentOrigin.EPU_CORPUS.value
    }
    plan.others = [row for row in rows if row.origin != DocumentOrigin.EPU_CORPUS.value]
    codes = set()
    for item in corpus:
        codes.add(item.code)
        row = imported.get(item.code)
        if row is None:
            plan.new.append(item)
        elif row.content_sha256 != import_hash(item) or row.index_status != "indexed":
            plan.content_changed.append((item, row))
        else:
            category = topics.get(item.topic)
            if category is None or _metadata_differs(item, row, category.id):
                plan.metadata_changed.append((item, row))
            else:
                plan.unchanged.append(item)
    plan.to_archive = [
        row
        for code, row in imported.items()
        if code not in codes and row.status != DocumentStatus.ARCHIVED.value
    ]
    return plan, {t: c for t, c in topics.items() if c is not None}


def print_plan(plan: Plan, purge_others: bool) -> None:
    def show(label: str, names: list[str]) -> None:
        print(f"{label}: {len(names)}")
        for name in names[:80]:
            print(f"    {name}")

    show("New documents", [f"{d.code:10} {d.title}" for d in plan.new])
    show(
        "Content changed (new version)",
        [f"{d.code:10} {d.title}" for d, _ in plan.content_changed],
    )
    show(
        "Metadata changed", [f"{d.code:10} {d.title}" for d, _ in plan.metadata_changed]
    )
    print(f"Unchanged: {len(plan.unchanged)}")
    show(
        "Gone from the catalog (archive)",
        [f"{r.doc_code:10} {r.title}" for r in plan.to_archive],
    )
    show("Categories to create", [TOPICS[t] for t in plan.missing_topics])
    if purge_others:
        show("Documents not from the corpus (DELETE)", [r.title for r in plan.others])
    elif plan.others:
        print(
            f"Documents not from the corpus: {len(plan.others)} (kept; --purge-others deletes them)"
        )
    chunks = sum(len(d.chunks) for d in plan.new) + sum(
        len(d.chunks) for d, _ in plan.content_changed
    )
    print(f"Chunks to embed: {chunks}")


def import_hash(item: CorpusDocument) -> str:
    """What was imported: the content and the embedding model (a new model = import again)."""
    model = f"{settings.embedding_model}:{EMBEDDING_DIMENSIONS}"
    return hashlib.sha256(f"{item.content_sha256}:{model}".encode()).hexdigest()


# Precomputed BGE-M3 vectors of the corpus (data/index), set by `run`.
PRECOMPUTED: dict[str, list[float]] = {}


async def _embed(
    provider: EmbeddingProvider, item: CorpusDocument
) -> list[list[float] | None]:
    """One vector per chunk: precomputed when the corpus has it, computed by BGE-M3 otherwise;
    none for superseded documents (never searched, decision of 2026-12-26)."""
    if item.validity == DocumentValidity.SUPERSEDED:
        return [None] * len(item.chunks)
    vectors: list[list[float] | None] = [
        PRECOMPUTED.get(text_key(c.text)) for c in item.chunks
    ]
    missing = [i for i, vector in enumerate(vectors) if vector is None]
    if missing:
        computed = await provider.embed([item.chunks[i].text for i in missing])
        for i, vector in zip(missing, computed, strict=True):
            vectors[i] = vector
    if any(
        len(vector) != provider.dimensions for vector in vectors if vector is not None
    ):
        raise RuntimeError("embedding dimensions do not match the index")
    return vectors


def _apply_metadata(row: KnowledgeDocument, item: CorpusDocument, category_id) -> None:
    row.title = item.title
    row.category_id = category_id
    row.description = item.description
    row.keywords = _keywords(item)
    row.status = DocumentStatus.PUBLISHED.value
    row.origin = DocumentOrigin.EPU_CORPUS.value
    for name, value in _metadata(item, row).items():
        setattr(row, name, value)
    documents.refresh_search_fields(row)
    row.updated_at = datetime.now(UTC)


def _version_rows(
    row: KnowledgeDocument,
    item: CorpusDocument,
    version_no: int,
    vectors: list[list[float] | None],
    provider: EmbeddingProvider,
    admin_id: uuid.UUID,
    markdown_key: str,
) -> tuple[DocumentVersion, list[object], list[DocumentChunk]]:
    now = datetime.now(UTC)
    version = DocumentVersion(
        id=uuid.uuid4(),
        document_id=row.id,
        version_no=version_no,
        source_sha256=item.file_sha256,
        extraction_status=ExtractionStatus.EXTRACTED.value,
        review_status=ReviewStatus.CURATION_APPROVED.value,
        index_status=IndexStatus.INDEXED.value,
        extracted_md_key=markdown_key,
        reviewed_md_key=markdown_key,
        curated_md_key=markdown_key,
        page_count=item.page_count or len(item.pages) or None,
        warnings=[],
        provenance=item.provenance(),
        created_by=admin_id,
    )
    children: list[object] = [*_page_rows(version.id, item)]
    children += [
        DocumentReviewEvent(
            version_id=version.id,
            stage=stage.value,
            action=ReviewAction.APPROVE.value,
            note=IMPORT_NOTE,
            chars_after=len(item.markdown),
            actor_id=admin_id,
        )
        for stage in (ReviewStage.EXTRACTION, ReviewStage.CURATION)
    ]
    chunks: list[DocumentChunk] = []
    for n, (chunk, vector) in enumerate(zip(item.chunks, vectors, strict=True), 1):
        section = DocumentSection(
            id=uuid.uuid4(),
            version_id=version.id,
            section_no=n,
            heading=chunk.heading,
            level=max(len(chunk.parts), 1),
            parents=chunk.parents,
            content=chunk.body,
            source_pages=chunk.pages,
            char_count=len(chunk.body),
            decision=SectionDecision.KEEP.value,
            decided_by=admin_id,
            decided_at=now,
        )
        children.append(section)
        chunks.append(
            DocumentChunk(
                document_id=row.id,
                version_id=version.id,
                section_id=section.id,
                chunk_no=n,
                chunk_key=chunk.key,
                section_label=chunk.label,
                page_from=chunk.page_from,
                page_to=chunk.page_to,
                heading_path=chunk.heading_path,
                content=chunk.text,
                source_pages=chunk.pages,
                char_count=len(chunk.text),
                embedding=vector,
                provider=provider.name,
                model=provider.model,
                dimensions=provider.dimensions,
            )
        )
    # Chunks reference their section: the caller flushes `children` before them.
    return version, children, chunks


def _page_rows(version_id: uuid.UUID, item: CorpusDocument) -> list[DocumentPage]:
    return [
        DocumentPage(
            version_id=version_id,
            page_no=page.page_no,
            kind=page.kind,
            method=page.method,
            char_count=page.char_count,
            status=page.status,
            warnings=list(page.warnings),
            confidence=page.confidence,
            original_text=page.original_text,
        )
        for page in item.pages
    ]


async def sync_pages(sessions, corpus: list[CorpusDocument], *, apply: bool) -> int:
    """Pages and provenance of the current imported versions, written where they differ."""
    by_code = {item.code: item for item in corpus}
    changed = 0
    async with sessions() as db:
        rows = (
            await db.execute(
                select(KnowledgeDocument.doc_code, DocumentVersion)
                .join(
                    DocumentVersion,
                    DocumentVersion.id == KnowledgeDocument.current_version_id,
                )
                .where(KnowledgeDocument.origin == DocumentOrigin.EPU_CORPUS.value)
            )
        ).all()
        for code, version in rows:
            item = by_code.get(code)
            if item is None:
                continue
            counts = await db.scalar(
                select(func.count()).where(DocumentPage.version_id == version.id)
            )
            if version.provenance == item.provenance() and counts == len(item.pages):
                continue
            changed += 1
            if not apply:
                continue
            await db.execute(
                delete(DocumentPage).where(DocumentPage.version_id == version.id)
            )
            db.add_all(_page_rows(version.id, item))
            version.provenance = item.provenance()
            if not version.page_count:
                version.page_count = item.page_count or len(item.pages) or None
        if apply:
            await db.commit()
    return changed


async def _store_files(
    files: SupabaseStorage,
    notes: SupabaseStorage,
    document_id: uuid.UUID,
    item: CorpusDocument,
    version_no: int,
) -> tuple[str, str]:
    file_key = document_object_key(document_id, item.file_name)
    await files.upload(
        file_key,
        item.file_path.read_bytes(),
        ALLOWED_FILE_TYPES[item.file_type],
        upsert=True,
    )
    markdown_key = markdown_object_key(document_id, version_no, MARKDOWN_NAME)
    await notes.upload(
        markdown_key, item.markdown.encode("utf-8"), MARKDOWN_CONTENT_TYPE, upsert=True
    )
    return file_key, markdown_key


async def import_new(
    sessions, files, notes, provider, item, category_id, admin_id
) -> None:
    vectors = await _embed(provider, item)
    document_id = uuid.uuid4()
    file_key, markdown_key = await _store_files(files, notes, document_id, item, 1)
    try:
        async with sessions() as db:
            data = item.file_path.read_bytes()
            row = KnowledgeDocument(
                id=document_id,
                original_filename=item.file_name,
                file_type=item.file_type,
                mime_type=ALLOWED_FILE_TYPES[item.file_type],
                size_bytes=len(data),
                sha256=item.file_sha256,
                storage_key=file_key,
                uploaded_by=admin_id,
                content_sha256=import_hash(item),
            )
            _apply_metadata(row, item, category_id)
            db.add(row)
            await db.flush()
            version, children, chunks = _version_rows(
                row, item, 1, vectors, provider, admin_id, markdown_key
            )
            db.add(version)
            await db.flush()
            db.add_all(children)
            await db.flush()
            db.add_all(chunks)
            await db.flush()
            await index_chunks(db, chunks)
            sync_document_state(row, version)
            await db.commit()
    except Exception:
        await files.remove([file_key])
        await notes.remove([markdown_key])
        raise


async def import_changed(
    sessions, files, notes, provider, item, row_id, category_id, admin_id
):
    vectors = await _embed(provider, item)
    async with sessions() as db:
        row = await db.get(KnowledgeDocument, row_id, with_for_update=True)
        version_no = (
            await db.scalar(
                select(func.max(DocumentVersion.version_no)).where(
                    DocumentVersion.document_id == row.id
                )
            )
            or 0
        ) + 1
        old_key = row.storage_key
        file_key, markdown_key = await _store_files(
            files, notes, row.id, item, version_no
        )
        data = item.file_path.read_bytes()
        row.original_filename = item.file_name
        row.file_type = item.file_type
        row.mime_type = ALLOWED_FILE_TYPES[item.file_type]
        row.size_bytes = len(data)
        row.sha256 = item.file_sha256
        row.storage_key = file_key
        row.content_sha256 = import_hash(item)
        _apply_metadata(row, item, category_id)
        await db.execute(
            delete(DocumentChunk).where(DocumentChunk.document_id == row.id)
        )
        await db.execute(
            update(DocumentVersion)
            .where(DocumentVersion.document_id == row.id)
            .values(index_status=IndexStatus.NOT_INDEXED.value)
        )
        version, children, chunks = _version_rows(
            row, item, version_no, vectors, provider, admin_id, markdown_key
        )
        db.add(version)
        await db.flush()
        db.add_all(children)
        await db.flush()
        db.add_all(chunks)
        await db.flush()
        await index_chunks(db, chunks)
        sync_document_state(row, version)
        await db.commit()
    if old_key and old_key != file_key:
        await files.remove([old_key])


def _short(exc: Exception) -> str:
    """First line of an error, without the SQL and parameters (they hold document text)."""
    return (str(exc).splitlines() or [""])[0][:300]


async def _admin_id(sessions) -> uuid.UUID | None:
    async with sessions() as db:
        return await db.scalar(
            select(User.id).where(
                func.lower(User.email) == settings.dev_admin_email.lower()
            )
        )


async def run(source: Path, *, apply: bool, purge_others: bool) -> int:
    try:
        corpus = load_corpus(source)
    except CorpusError as exc:
        for problem in exc.problems:
            print(f"  PROBLEM {problem}", file=sys.stderr)
        return 2
    print(
        f"Corpus {source}: {len(corpus)} documents, {sum(len(d.chunks) for d in corpus)} chunks"
    )
    PRECOMPUTED.update(load_vectors(source))
    needed = [
        c for d in corpus if d.validity != DocumentValidity.SUPERSEDED for c in d.chunks
    ]
    have = sum(1 for c in needed if text_key(c.text) in PRECOMPUTED)
    print(
        f"Precomputed BGE-M3 vectors: {have}/{len(needed)} searchable chunks "
        f"({len(needed) - have} to compute; superseded documents get none)"
    )
    sessions = db_session.AsyncSessionLocal
    plan, topics = await build_plan(sessions, corpus)
    print_plan(plan, purge_others)
    pages_to_write = await sync_pages(sessions, corpus, apply=False)
    print(
        f"  pages     {pages_to_write} imported version(s) without the current page details"
    )
    if not apply:
        print("Dry run: re-run with --apply to change the database and the buckets.")
        return 0
    admin_id = await _admin_id(sessions)
    if admin_id is None:
        print(
            f"error: no account {settings.dev_admin_email} (run npm run seed:dev).",
            file=sys.stderr,
        )
        return 2

    files = SupabaseStorage.from_settings(settings)
    notes = SupabaseStorage.from_settings(
        settings, bucket=settings.storage_markdown_bucket
    )
    provider = embedding_provider_from_settings(settings)
    failed: list[str] = []
    try:
        if purge_others and plan.others:
            async with sessions() as db:
                deleted = await documents.delete_documents(
                    db, files, [row.id for row in plan.others], notes
                )
            print(
                f"Deleted {deleted} document(s) not from the corpus, with their files."
            )
        async with sessions() as db:
            for topic in plan.missing_topics:
                created = await categories_service.create_category(
                    db, DocumentCategoryCreate(name=TOPICS[topic], description="")
                )
                topics[topic] = created.category
                print(f"  category  {TOPICS[topic]}")

        total = len(plan.new) + len(plan.content_changed)
        done = 0
        for item in plan.new:
            done += 1
            try:
                await import_new(
                    sessions,
                    files,
                    notes,
                    provider,
                    item,
                    topics[item.topic].id,
                    admin_id,
                )
                print(
                    f"  [{done}/{total}] new       {item.code:10} {len(item.chunks):3} chunks"
                )
            except Exception as exc:  # noqa: BLE001 - report and continue with the others
                failed.append(item.code)
                print(
                    f"  [{done}/{total}] FAILED    {item.code}: {type(exc).__name__}: {_short(exc)}"
                )
        for item, row in plan.content_changed:
            done += 1
            try:
                await import_changed(
                    sessions,
                    files,
                    notes,
                    provider,
                    item,
                    row.id,
                    topics[item.topic].id,
                    admin_id,
                )
                print(
                    f"  [{done}/{total}] updated   {item.code:10} {len(item.chunks):3} chunks"
                )
            except Exception as exc:  # noqa: BLE001
                failed.append(item.code)
                print(
                    f"  [{done}/{total}] FAILED    {item.code}: {type(exc).__name__}: {_short(exc)}"
                )
        async with sessions() as db:
            for item, row in plan.metadata_changed:
                fresh = await db.get(KnowledgeDocument, row.id, with_for_update=True)
                _apply_metadata(fresh, item, topics[item.topic].id)
                print(f"  metadata  {item.code}")
            for row in plan.to_archive:
                fresh = await db.get(KnowledgeDocument, row.id, with_for_update=True)
                fresh.status = DocumentStatus.ARCHIVED.value
                fresh.updated_at = datetime.now(UTC)
                print(f"  archived  {row.doc_code}")
            await db.commit()
        written = await sync_pages(sessions, corpus, apply=True)
        if written:
            print(f"  pages     written for {written} version(s)")
        if purge_others:
            async with sessions() as db:
                empty = list(
                    await db.scalars(
                        select(DocumentCategory).where(
                            DocumentCategory.name.not_in(list(TOPICS.values())),
                            ~select(KnowledgeDocument.id)
                            .where(KnowledgeDocument.category_id == DocumentCategory.id)
                            .exists(),
                        )
                    )
                )
                for category in empty:
                    await db.delete(category)
                    print(f"  removed empty category {category.name}")
                await db.commit()
    finally:
        await files.aclose()
        await notes.aclose()
        await provider.aclose()
    if failed:
        print(
            f"{len(failed)} document(s) failed: {', '.join(failed)}. Re-run to retry them."
        )
        return 1
    print("Import finished.")
    return 0


# data/ and tai_lieu/ of crawldataepu are copied into the repo root.
REPO_CORPUS_DIR = Path(__file__).resolve().parents[1]


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--source",
        type=Path,
        default=Path(os.environ["EPU_CORPUS_DIR"])
        if os.environ.get("EPU_CORPUS_DIR")
        else REPO_CORPUS_DIR,
        help="folder holding data/catalog.csv and tai_lieu/ (default: this repo, or EPU_CORPUS_DIR)",
    )
    parser.add_argument(
        "--apply", action="store_true", help="change the database and buckets"
    )
    parser.add_argument(
        "--purge-others",
        action="store_true",
        help="delete every document that does not come from the corpus",
    )
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if args.source is None:
        print("error: give --source or EPU_CORPUS_DIR.", file=sys.stderr)
        return 2
    db_session.init_db()
    if db_session.AsyncSessionLocal is None:
        print("error: DATABASE_URL is not set.", file=sys.stderr)
        return 2
    print(f"Target database: {settings.masked_database_url}")
    try:
        return await run(args.source, apply=args.apply, purge_others=args.purge_others)
    finally:
        await db_session.close_db()


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
