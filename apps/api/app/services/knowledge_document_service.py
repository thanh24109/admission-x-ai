"""Knowledge document use cases (docs/knowledge-sources/01-audit.md).

Postgres holds the metadata (`knowledge_documents`) and is the source of truth; the file is in
the private Supabase Storage bucket under `storage_key`. Search ignores accents through the
`search_text` column, which this module keeps up to date on every write.
"""

from __future__ import annotations

import hashlib
import io
import logging
import uuid
import zipfile
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from pathlib import PureWindowsPath

from sqlalchemy import Select, delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    DocumentCategory,
    DocumentChunk,
    DocumentFileType,
    DocumentOrigin,
    DocumentVersion,
    KnowledgeDocument,
    ProcessingStatus,
    User,
)
from app.schemas.knowledge_documents import (
    TITLE_MAX_LENGTH,
    DocumentSort,
    KnowledgeDocumentUpdate,
    clean_title,
)
from app.services.document_category_service import search_key
from app.services.storage import (
    MAX_FILE_BYTES,
    StorageError,
    SupabaseStorage,
    content_type_for,
    document_object_key,
    file_extension,
)

logger = logging.getLogger(__name__)


class DocumentError(Exception):
    status_code = 400
    code = "bad_request"
    message = "Yêu cầu không hợp lệ."

    def __init__(self, message: str | None = None, **extra) -> None:
        super().__init__(message or self.message)
        self.message = message or self.message
        self.extra = extra


class ImportedDocumentLocked(DocumentError):
    status_code = 409
    code = "imported_document_locked"
    message = (
        "Tài liệu nhập từ kho văn bản EPU chỉ được xem trên web. "
        "Hãy sửa trong kho văn bản rồi nhập lại."
    )


def ensure_editable(document: KnowledgeDocument) -> KnowledgeDocument:
    """Imported documents change only through scripts/import_epu_corpus.py (plan decision Q6)."""
    if document.origin == DocumentOrigin.EPU_CORPUS.value:
        raise ImportedDocumentLocked()
    return document


async def _ensure_none_imported(db: AsyncSession, ids: list[uuid.UUID]) -> None:
    imported = await db.scalar(
        select(func.count())
        .select_from(KnowledgeDocument)
        .where(
            KnowledgeDocument.id.in_(set(ids)),
            KnowledgeDocument.origin == DocumentOrigin.EPU_CORPUS.value,
        )
    )
    if imported:
        raise ImportedDocumentLocked()


class DocumentNotFound(DocumentError):
    status_code = 404
    code = "document_not_found"
    message = "Không tìm thấy tài liệu."


class InvalidCategory(DocumentError):
    status_code = 422
    code = "invalid_category"
    message = "Danh mục tài liệu không tồn tại."


class InvalidTitle(DocumentError):
    status_code = 422
    code = "invalid_title"
    message = f"Tiêu đề không được để trống và tối đa {TITLE_MAX_LENGTH} ký tự."


class EmptyFile(DocumentError):
    status_code = 422
    code = "empty_file"
    message = "Tệp tải lên đang rỗng."


class FileTooLarge(DocumentError):
    status_code = 413
    code = "file_too_large"
    message = "Dung lượng tệp vượt quá giới hạn 50MB."


class UnsupportedFileType(DocumentError):
    status_code = 415
    code = "unsupported_file_type"
    message = "Định dạng không được hỗ trợ. Chỉ nhận PDF, DOC, DOCX, PPTX, XLSX, JPG, PNG."


class FileContentMismatch(DocumentError):
    status_code = 415
    code = "file_content_mismatch"
    message = "Nội dung tệp không khớp với định dạng của tên tệp."


class DuplicateFile(DocumentError):
    status_code = 409
    code = "duplicate_file"
    message = "Tệp này đã có trong kho tri thức."


class StorageFailure(DocumentError):
    status_code = 502
    code = "storage_error"
    message = "Không thể lưu tệp lên kho lưu trữ. Vui lòng thử lại sau."


@dataclass(frozen=True)
class DocumentRow:
    document: KnowledgeDocument
    category: DocumentCategory
    uploader: User | None


@dataclass(frozen=True)
class DocumentPage:
    items: list[DocumentRow]
    total: int
    # Chunks of each listed document's current version (absent: none).
    chunk_counts: dict[uuid.UUID, int] = field(default_factory=dict)


@dataclass(frozen=True)
class DocumentStats:
    total: int
    indexed: int
    processing: int
    pending: int
    failed: int
    added_last_7_days: int
    # R3 (docs/rag-epu/PLAN.md): documents the chat may answer from (current version approved
    # and indexed, not archived or superseded), counts by validity, file type and origin.
    serving: int = 0
    by_validity: dict[str, int] = field(default_factory=dict)
    by_file_type: dict[str, int] = field(default_factory=dict)
    by_origin: dict[str, int] = field(default_factory=dict)


def build_search_text(
    title: str, file_name: str | None, description: str, keywords: list[str]
) -> str:
    return search_key(" ".join([title, file_name or "", description, *keywords]))


def refresh_search_fields(document: KnowledgeDocument) -> None:
    document.title_key = search_key(document.title)
    document.search_text = build_search_text(
        document.title, document.original_filename, document.description, document.keywords
    )


def _like_pattern(needle: str) -> str:
    escaped = needle.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def _base_query() -> Select:
    return (
        select(KnowledgeDocument, DocumentCategory, User)
        .join(DocumentCategory, DocumentCategory.id == KnowledgeDocument.category_id)
        .outerjoin(User, User.id == KnowledgeDocument.uploaded_by)
    )


_ORDER = {
    DocumentSort.NEWEST: (KnowledgeDocument.created_at.desc(),),
    DocumentSort.OLDEST: (KnowledgeDocument.created_at.asc(),),
    DocumentSort.NAME_ASC: (KnowledgeDocument.title_key.asc(), KnowledgeDocument.title.asc()),
    DocumentSort.NAME_DESC: (KnowledgeDocument.title_key.desc(), KnowledgeDocument.title.desc()),
    DocumentSort.SIZE_ASC: (KnowledgeDocument.size_bytes.asc().nulls_first(),),
    DocumentSort.SIZE_DESC: (KnowledgeDocument.size_bytes.desc().nulls_last(),),
}


async def list_documents(
    db: AsyncSession,
    *,
    q: str | None = None,
    category_id: uuid.UUID | None = None,
    file_type: DocumentFileType | None = None,
    status: ProcessingStatus | None = None,
    sort: DocumentSort = DocumentSort.NEWEST,
    page: int = 1,
    page_size: int = 10,
    origin: str | None = None,
    validity: str | None = None,
) -> DocumentPage:
    conditions = []
    needle = search_key(q or "")
    if needle:
        conditions.append(KnowledgeDocument.search_text.like(_like_pattern(needle), escape="\\"))
    if category_id is not None:
        conditions.append(KnowledgeDocument.category_id == category_id)
    if file_type is not None:
        conditions.append(KnowledgeDocument.file_type == file_type.value)
    if status is not None:
        conditions.append(KnowledgeDocument.processing_status == status.value)
    if origin is not None:
        conditions.append(KnowledgeDocument.origin == origin)
    if validity is not None:
        conditions.append(KnowledgeDocument.validity == validity)

    total = (
        await db.scalar(select(func.count()).select_from(KnowledgeDocument).where(*conditions)) or 0
    )
    stmt = (
        _base_query()
        .where(*conditions)
        .order_by(*_ORDER[sort], KnowledgeDocument.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = await db.execute(stmt)
    items = [DocumentRow(*row) for row in rows]
    return DocumentPage(items, total, await chunk_counts(db, [i.document for i in items]))


async def chunk_counts(
    db: AsyncSession, documents: list[KnowledgeDocument]
) -> dict[uuid.UUID, int]:
    """Chunks of the current version of each document (what the chat searches)."""
    versions = [d.current_version_id for d in documents if d.current_version_id is not None]
    if not versions:
        return {}
    rows = await db.execute(
        select(DocumentChunk.document_id, func.count())
        .where(DocumentChunk.version_id.in_(versions))
        .group_by(DocumentChunk.document_id)
    )
    return {document_id: count for document_id, count in rows.all()}


async def document_stats(db: AsyncSession, *, now: datetime | None = None) -> DocumentStats:
    since = (now or datetime.now(UTC)) - timedelta(days=7)
    counts = dict(
        (
            await db.execute(
                select(KnowledgeDocument.processing_status, func.count()).group_by(
                    KnowledgeDocument.processing_status
                )
            )
        ).all()
    )
    added = await db.scalar(
        select(func.count())
        .select_from(KnowledgeDocument)
        .where(KnowledgeDocument.created_at >= since)
    )

    def grouped(column) -> dict[str, int]:
        return {str(key): value for key, value in counts_by[column]}

    counts_by = {}
    for column in (
        KnowledgeDocument.validity,
        KnowledgeDocument.file_type,
        KnowledgeDocument.origin,
    ):
        counts_by[column] = (
            await db.execute(
                select(column, func.count()).where(column.is_not(None)).group_by(column)
            )
        ).all()
    serving = await db.scalar(
        select(func.count())
        .select_from(KnowledgeDocument)
        .join(DocumentVersion, DocumentVersion.id == KnowledgeDocument.current_version_id)
        .where(
            DocumentVersion.review_status == "curation_approved",
            DocumentVersion.index_status == "indexed",
            KnowledgeDocument.status != "archived",
            KnowledgeDocument.validity != "superseded",
        )
    )
    return DocumentStats(
        serving=serving or 0,
        by_validity=grouped(KnowledgeDocument.validity),
        by_file_type=grouped(KnowledgeDocument.file_type),
        by_origin=grouped(KnowledgeDocument.origin),
        total=sum(counts.values()),
        indexed=counts.get(ProcessingStatus.INDEXED.value, 0),
        processing=counts.get(ProcessingStatus.PROCESSING.value, 0),
        pending=counts.get(ProcessingStatus.PENDING.value, 0),
        failed=counts.get(ProcessingStatus.FAILED.value, 0),
        added_last_7_days=added or 0,
    )


async def get_document(db: AsyncSession, document_id: uuid.UUID) -> DocumentRow:
    row = (await db.execute(_base_query().where(KnowledgeDocument.id == document_id))).first()
    if row is None:
        raise DocumentNotFound()
    return DocumentRow(*row)


# --- upload -----------------------------------------------------------------------------------

_OLE_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
# Office Open XML packages are zip files; the folder tells Word, PowerPoint and Excel apart.
_OOXML_FOLDER = {"docx": "word/", "pptx": "ppt/", "xlsx": "xl/"}


def normalized_file_type(file_name: str) -> str:
    ext = file_extension(file_name)
    return "jpg" if ext == "jpeg" else ext


def content_matches(file_type: str, data: bytes) -> bool:
    """Magic-byte check: the content must really be the type its extension claims."""
    if file_type == "pdf":
        return data.startswith(b"%PDF-")
    if file_type == "doc":
        return data.startswith(_OLE_MAGIC)
    if file_type == "jpg":
        return data.startswith(b"\xff\xd8\xff")
    if file_type == "png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if file_type in _OOXML_FOLDER:
        if not data.startswith(b"PK\x03\x04"):
            return False
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as package:
                names = package.namelist()
        except zipfile.BadZipFile:
            return False
        folder = _OOXML_FOLDER[file_type]
        return "[Content_Types].xml" in names and any(n.startswith(folder) for n in names)
    return False


def clean_file_name(raw: str | None, file_type: str) -> str:
    """Base name only (no client path), whitespace collapsed, at most 255 characters."""
    name = " ".join(PureWindowsPath(raw or "").name.split())
    if not name or name.startswith("."):
        return f"tai-lieu.{file_type}"
    if len(name) > 255:
        suffix = PureWindowsPath(name).suffix[:20]
        name = name[: 255 - len(suffix)] + suffix
    return name


async def _ensure_category(db: AsyncSession, category_id: uuid.UUID) -> None:
    exists = await db.scalar(select(DocumentCategory.id).where(DocumentCategory.id == category_id))
    if exists is None:
        raise InvalidCategory()


async def upload_document(
    db: AsyncSession,
    storage: SupabaseStorage,
    *,
    file_name: str | None,
    data: bytes,
    title: str,
    category_id: uuid.UUID,
    description: str = "",
    keywords: list[str] | None = None,
    uploader_id: uuid.UUID | None = None,
) -> DocumentRow:
    """Validate, store the file, then insert the row (removing the file if the insert fails)."""
    title = clean_title(title)
    if not title or len(title) > TITLE_MAX_LENGTH:
        raise InvalidTitle()
    mime_type = content_type_for(file_name or "")
    if mime_type is None:
        raise UnsupportedFileType()
    file_type = normalized_file_type(file_name or "")
    if not data:
        raise EmptyFile()
    if len(data) > MAX_FILE_BYTES:
        raise FileTooLarge()
    if not content_matches(file_type, data):
        raise FileContentMismatch()
    await _ensure_category(db, category_id)

    sha256 = hashlib.sha256(data).hexdigest()
    existing = (
        await db.execute(
            select(KnowledgeDocument.id, KnowledgeDocument.title)
            .where(KnowledgeDocument.sha256 == sha256)
            .limit(1)
        )
    ).first()
    if existing is not None:
        raise DuplicateFile(
            f'Tệp này đã có trong kho tri thức với tiêu đề "{existing.title}".',
            document_id=str(existing.id),
        )

    document_id = uuid.uuid4()
    name = clean_file_name(file_name, file_type)
    key = document_object_key(document_id, name)
    try:
        await storage.upload(key, data, mime_type)
    except StorageError as exc:
        logger.warning("Upload of %s to storage failed: %s", key, exc)
        raise StorageFailure() from exc

    document = KnowledgeDocument(
        id=document_id,
        title=title,
        category_id=category_id,
        description=description.strip(),
        keywords=list(keywords or []),
        original_filename=name,
        file_type=file_type,
        mime_type=mime_type,
        size_bytes=len(data),
        sha256=sha256,
        storage_key=key,
        processing_status=ProcessingStatus.PENDING.value,
        uploaded_by=uploader_id,
    )
    refresh_search_fields(document)
    db.add(document)
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        await _remove_objects(storage, [key])
        raise
    return await get_document(db, document_id)


async def _remove_objects(storage: SupabaseStorage, keys: list[str]) -> None:
    """Best effort: the database row is the source of truth, an orphan file is only logged."""
    keys = [key for key in keys if key]
    if not keys:
        return
    try:
        await storage.remove(keys)
    except StorageError as exc:
        logger.error("Could not remove %d object(s) from storage: %s (%s)", len(keys), keys, exc)


# --- actions ----------------------------------------------------------------------------------


class FileMissing(DocumentError):
    status_code = 404
    code = "file_missing"
    message = "Tài liệu này không có tệp gốc trong kho lưu trữ."


async def _get_for_update(db: AsyncSession, document_id: uuid.UUID) -> KnowledgeDocument:
    document = await db.scalar(
        select(KnowledgeDocument).where(KnowledgeDocument.id == document_id).with_for_update()
    )
    if document is None:
        raise DocumentNotFound()
    return document


async def update_document(
    db: AsyncSession, document_id: uuid.UUID, data: KnowledgeDocumentUpdate
) -> DocumentRow:
    """Change title, description, keywords and/or category (only fields sent)."""
    document = await _get_for_update(db, document_id)
    fields = data.model_fields_set
    if fields:
        ensure_editable(document)
    if "category_id" in fields and data.category_id != document.category_id:
        await _ensure_category(db, data.category_id)
        document.category_id = data.category_id
    if "title" in fields:
        document.title = data.title
    if "description" in fields:
        document.description = data.description
    if "keywords" in fields:
        document.keywords = data.keywords
    if fields:
        refresh_search_fields(document)
        document.updated_at = datetime.now(UTC)
        await db.commit()
    return await get_document(db, document_id)


async def bulk_change_category(
    db: AsyncSession, ids: list[uuid.UUID], category_id: uuid.UUID
) -> int:
    """Move the given documents to `category_id`; returns how many existed."""
    await _ensure_none_imported(db, ids)
    await _ensure_category(db, category_id)
    result = await db.execute(
        update(KnowledgeDocument)
        .where(KnowledgeDocument.id.in_(set(ids)))
        .values(category_id=category_id, updated_at=datetime.now(UTC))
    )
    await db.commit()
    return result.rowcount or 0


@dataclass(frozen=True)
class DownloadLink:
    url: str
    expires_in: int
    file_name: str


async def download_link(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    *,
    expires_in: int,
    inline: bool = False,
) -> DownloadLink:
    """Short-lived signed URL; downloads keep the original file name, `inline` opens in place."""
    document = (await get_document(db, document_id)).document
    if not document.storage_key:
        raise FileMissing()
    name = document.original_filename or document.storage_key.rsplit("/", 1)[-1]
    try:
        url = await storage.create_signed_url(
            document.storage_key, expires_in, download_name=None if inline else name
        )
    except StorageError as exc:
        if exc.status_code in (400, 404):
            raise FileMissing() from exc
        raise StorageFailure("Không thể tạo liên kết tải tệp. Vui lòng thử lại sau.") from exc
    return DownloadLink(url, expires_in, name)


async def delete_documents(
    db: AsyncSession,
    storage: SupabaseStorage,
    ids: list[uuid.UUID],
    markdown_storage: SupabaseStorage | None = None,
    *,
    allow_imported: bool = False,
) -> int:
    """Delete rows first (source of truth), then their files and pipeline Markdown.

    Versions, pages and jobs go with the row (ON DELETE CASCADE). Returns how many rows existed.
    Imported documents are refused unless `allow_imported` (the importer and seed scripts).
    """
    if not allow_imported:
        await _ensure_none_imported(db, ids)
    keys = list(
        await db.scalars(
            select(KnowledgeDocument.storage_key).where(KnowledgeDocument.id.in_(set(ids)))
        )
    )
    markdown_keys = [
        key
        for row in await db.execute(
            select(
                DocumentVersion.extracted_md_key,
                DocumentVersion.reviewed_md_key,
                DocumentVersion.curated_md_key,
            ).where(DocumentVersion.document_id.in_(set(ids)))
        )
        for key in row
        if key
    ]
    result = await db.execute(delete(KnowledgeDocument).where(KnowledgeDocument.id.in_(set(ids))))
    await db.commit()
    await _remove_objects(storage, [key for key in keys if key])
    if markdown_storage is not None:
        await _remove_objects(markdown_storage, markdown_keys)
    return result.rowcount or 0


async def delete_document(
    db: AsyncSession,
    storage: SupabaseStorage,
    document_id: uuid.UUID,
    markdown_storage: SupabaseStorage | None = None,
) -> None:
    if not await delete_documents(db, storage, [document_id], markdown_storage):
        raise DocumentNotFound()
