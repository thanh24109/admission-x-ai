"""Documents rather than answers: forms, regulations, guides the student asks for (PLAN.md R3).

`wants_document` is crawldataepu's quick test (chatbot/tra_loi.py `muon_tai_lieu`): a message
that only asks for a document, a form or a file is answered with document cards, without a model
call. The answer model may also say `document_request`, and a question nothing answers lists the
closest documents.

`find_documents` ranks the searchable documents (current, approved, indexed, not archived or
superseded) by two lists fused with RRF, as crawldataepu does with its document descriptions:
BM25 of a short description ("Biểu mẫu, mẫu đơn: <title>. <number> năm <year>") and the order in
which the documents' chunks come out of the hybrid search. Documents to verify weigh 0.8.
"""

from __future__ import annotations

import re
import unicodedata
import uuid
from dataclasses import dataclass
from datetime import date
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import EmbeddingProvider
from app.services.rag.keywords import (
    bm25_scores,
    document_terms,
    keyword_query,
    rrf,
    strip_accents,
)
from app.services.rag.retrieval import VALIDITY_WEIGHTS, Source, search

# Compared on the lowercased, accent-free message.
_WANTS_DOCUMENT = re.compile(
    r"\b(?:mau don|mau giay|bieu mau|form mau|file|tai (?:ve|mau|don|file|quy)|link|van ban)\b"
    r"|^(?:cho (?:em|minh) )?(?:xin )?don (?:xin|de nghi)\b"
    r"|\b(?:tim|xin|gui) (?:\w+ ){0,3}(?:quyet dinh|quy dinh|quy che|huong dan|thong bao|tai lieu)\b"
    r"|^(?:quy dinh|quyet dinh|qd|huong dan|thong bao)(?: so)? \d+\S*$"
    r"|^huong dan (?:su dung|dung|cai)\b"
)
_ASKS_SOMETHING = re.compile(
    r"\b(?:bao nhieu|bao lau|khi nao|the nao|tai sao|vi sao|may (?:ngay|diem|tin|tuan|buoi)"
    r"|nhung gi|cho ai|duoc khong|co phai|can (?:nhung )?gi|nop o|la gi|lam sao)\b"
)

TYPE_LABELS = {
    "regulation": "Quy định, quyết định",
    "guide": "Hướng dẫn",
    "form": "Biểu mẫu, mẫu đơn",
}
DOCUMENT_CARDS = 3
# Chunks of the hybrid search whose documents are ranked.
CHUNK_CANDIDATES = 40

_SEARCHABLE_DOCUMENTS = text(
    """
    select d.id, d.title, d.doc_type, d.doc_code, d.issuing_number, d.issued_on, d.posted_on,
           d.validity, d.validity_note, d.source_url, d.file_type
    from knowledge_documents d
    join document_versions v on v.id = d.current_version_id
    where v.review_status = 'curation_approved' and v.index_status = 'indexed'
      and d.status != 'archived' and d.validity != 'superseded'
    """
)


def wants_document(message: str) -> bool:
    """True when the message only asks for a document, a form or a file (no question in it)."""
    plain = strip_accents(unicodedata.normalize("NFC", message)).lower().strip(" ?.!")
    return bool(_WANTS_DOCUMENT.search(plain)) and not _ASKS_SOMETHING.search(plain)


@dataclass(frozen=True)
class DocumentCard:
    document_id: uuid.UUID
    title: str
    doc_type: str | None
    doc_code: str | None
    issuing_number: str | None
    issued_on: date | None
    posted_on: date | None
    validity: str
    validity_note: str | None
    source_url: str | None
    file_type: str | None

    def as_dict(self) -> dict[str, Any]:
        return {
            "document_id": str(self.document_id),
            "title": self.title,
            "doc_type": self.doc_type,
            "doc_code": self.doc_code,
            "issuing_number": self.issuing_number,
            "issued_on": self.issued_on.isoformat() if self.issued_on else None,
            "posted_on": self.posted_on.isoformat() if self.posted_on else None,
            "validity": self.validity,
            "validity_note": self.validity_note,
            "source_url": self.source_url,
            "file_type": self.file_type,
        }


def description(row: Any) -> str:
    """What the document is, for the keyword side: type, title, number and year."""
    kind = TYPE_LABELS.get(row.doc_type or "", "Tài liệu")
    year = f" năm {row.issued_on.year}" if row.issued_on else ""
    return f"{kind}: {row.title}. {row.issuing_number or ''}{year}"


def rank_documents(
    rows: list[Any], question: str, chunk_order: list[uuid.UUID], *, limit: int
) -> list[Any]:
    """The rows best first: BM25 of the descriptions fused with the chunk search order."""
    if not rows:
        return []
    query = keyword_query(question)
    counts = [document_terms(description(row))[1 if query.plain else 0] for row in rows]
    scores = bm25_scores(counts, query.terms)
    by_keywords = [
        rows[i].id
        for i in sorted(range(len(rows)), key=lambda i: scores[i], reverse=True)
        if scores[i] > 0
    ]
    known = {row.id for row in rows}
    by_chunks = [doc for doc in dict.fromkeys(chunk_order) if doc in known]
    fused = rrf(by_keywords, by_chunks)
    weight = {row.id: VALIDITY_WEIGHTS.get(row.validity, 0.0) for row in rows}
    best = sorted(fused, key=lambda doc: fused[doc] * weight[doc], reverse=True)
    index = {row.id: row for row in rows}
    return [index[doc] for doc in best if weight[doc] > 0][:limit]


def card(row: Any) -> DocumentCard:
    return DocumentCard(
        row.id,
        row.title,
        row.doc_type,
        row.doc_code,
        row.issuing_number,
        row.issued_on,
        row.posted_on,
        row.validity,
        row.validity_note,
        row.source_url,
        row.file_type,
    )


async def find_documents(
    db: AsyncSession,
    provider: EmbeddingProvider,
    question: str,
    *,
    limit: int = DOCUMENT_CARDS,
    vector: list[float] | None = None,
    sources: list[Source] | None = None,
    **search_options: Any,
) -> list[DocumentCard]:
    """The documents closest to `question`. `sources`: passages already retrieved for it (their
    order is used instead of searching again)."""
    rows = list(await db.execute(_SEARCHABLE_DOCUMENTS))
    if sources is None:
        found = await search(
            db,
            provider,
            question,
            top_k=CHUNK_CANDIDATES,
            vector=vector,
            **search_options,
        )
        sources = found.sources
    order = [source.document_id for source in sources]
    return [card(row) for row in rank_documents(rows, question, order, limit=limit)]
