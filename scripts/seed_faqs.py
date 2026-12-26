"""Load a FAQ file into the `faqs` table (the questions the chat answers before RAG).

Usage (from repo root):
    uv run python -m scripts.seed_faqs                     # dry run: check the file, list changes
    uv run python -m scripts.seed_faqs --apply             # add or update, create the embeddings
    uv run python -m scripts.seed_faqs --apply --replace   # also hide FAQs that are not in the file

Source: data/faq/data.json, a list of {id, category, question, answer, keywords, source_url}.
- Re-runs are safe: a FAQ is found by `id`, then by its question (accents and case ignored), and
  updated. `use_count` and who created it are kept.
- `--replace` hides the others (`is_published = false`) so the chat stops using them. Nothing is
  deleted: an ADMIN deletes them in /admin/documents/faq if they are not needed any more.
- The file is checked first; any invalid entry stops the run before anything is written.

Needs DATABASE_URL (migrated to 0009); --apply embeds with BGE-M3 (local model). FAQs are attributed to
DEV_ADMIN_EMAIL when that account exists.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from app.ai.embeddings import EmbeddingError, embedding_provider_from_settings
from app.core.config import settings
from app.db import session as db_session
from app.db.models import Faq, User
from app.services.faq_service import question_key
from pydantic import BaseModel, Field, ValidationError, field_validator
from sqlalchemy import select

DEFAULT_FILE = Path(__file__).resolve().parents[1] / "data" / "faq" / "data.json"


class FaqEntry(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=200)
    question: str = Field(min_length=5, max_length=500)
    answer: str = Field(min_length=1, max_length=10_000)
    keywords: list[str] = Field(default_factory=list)
    source_url: str = Field(pattern=r"^https://")

    @field_validator("id", "category", "question", "answer", "source_url")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()


def load_entries(path: Path) -> list[FaqEntry]:
    """Every entry of the file; ValueError names the first problem."""
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list) or not data:
        raise ValueError("Tệp phải là một danh sách FAQ không rỗng.")
    entries: list[FaqEntry] = []
    for index, item in enumerate(data, start=1):
        try:
            entries.append(FaqEntry.model_validate(item))
        except ValidationError as exc:
            raise ValueError(
                f"Mục {index}: {exc.errors()[0]['loc']} {exc.errors()[0]['msg']}"
            ) from exc
    for name, values in (
        ("id", [entry.id for entry in entries]),
        ("câu hỏi", [question_key(entry.question) for entry in entries]),
    ):
        repeated = {value for value in values if values.count(value) > 1}
        if repeated:
            raise ValueError(f"Trùng {name}: {sorted(repeated)}")
    return entries


async def seed(entries: list[FaqEntry], *, apply: bool, replace: bool) -> int:
    assert db_session.AsyncSessionLocal is not None
    async with db_session.AsyncSessionLocal() as db:
        existing = list(await db.scalars(select(Faq)))
        by_id = {faq.external_id: faq for faq in existing if faq.external_id}
        by_key = {faq.question_key: faq for faq in existing}
        admin = await db.scalar(
            select(User.id).where(User.email == settings.dev_admin_email)
        )

        found = {
            entry.id: by_id.get(entry.id) or by_key.get(question_key(entry.question))
            for entry in entries
        }
        kept = {faq.id for faq in found.values() if faq is not None}
        others = (
            [faq for faq in existing if faq.id not in kept and faq.is_published]
            if replace
            else []
        )
        for entry in entries:
            print(
                f"{'CẬP NHẬT' if found[entry.id] else 'THÊM':9} {entry.id}  {entry.question}"
            )
        for faq in others:
            print(f"{'ẨN':9} {faq.external_id or '-':12} {faq.question}")
        print(
            f"\n{sum(f is None for f in found.values())} thêm, "
            f"{sum(f is not None for f in found.values())} cập nhật, {len(others)} ẩn."
        )
        if not apply:
            print("Chạy thử: chưa ghi gì. Thêm --apply để ghi vào cơ sở dữ liệu.")
            return 0

        # Only questions that are new or changed need a new vector.
        provider = embedding_provider_from_settings(settings)
        try:
            stale = [
                entry
                for entry in entries
                if (faq := found[entry.id]) is None
                or faq.question != entry.question
                or faq.embedding is None
                or faq.embedding_model != provider.model
            ]
            vectors = (
                await provider.embed(
                    [entry.question for entry in stale], task="document"
                )
                if stale
                else []
            )
        finally:
            await provider.aclose()
        vector_of = {
            entry.id: vector for entry, vector in zip(stale, vectors, strict=True)
        }

        for entry in entries:
            faq = found[entry.id]
            if faq is None:
                faq = Faq(created_by=admin)
                db.add(faq)
            faq.external_id = entry.id
            faq.category = entry.category
            faq.question = entry.question
            faq.question_key = question_key(entry.question)
            faq.answer = entry.answer
            faq.keywords = entry.keywords
            faq.source_url = entry.source_url
            faq.is_published = True
            faq.updated_by = admin
            if entry.id in vector_of:
                faq.embedding = vector_of[entry.id]
                faq.embedding_provider = provider.name
                faq.embedding_model = provider.model
        for faq in others:
            faq.is_published = False
            faq.updated_by = admin
        await db.commit()
        print(
            f"Đã ghi {len(entries)} FAQ, tạo {len(vector_of)} embedding, ẩn {len(others)} FAQ khác."
        )
    return 0


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--file", type=Path, default=DEFAULT_FILE, help="FAQ JSON file")
    parser.add_argument("--apply", action="store_true", help="write (default: dry run)")
    parser.add_argument(
        "--replace", action="store_true", help="hide FAQs not in the file"
    )
    args = parser.parse_args(argv)
    try:
        entries = load_entries(args.file)
    except (OSError, ValueError) as exc:
        print(f"Tệp không hợp lệ: {exc}", file=sys.stderr)
        return 2
    if db_session.init_db() is None:
        print("DATABASE_URL is not set.", file=sys.stderr)
        return 2
    try:
        return await seed(entries, apply=args.apply, replace=args.replace)
    except EmbeddingError as exc:
        print(f"Không tạo được embedding ({exc.code}); chưa ghi gì.", file=sys.stderr)
        return 1
    finally:
        await db_session.close_db()


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
