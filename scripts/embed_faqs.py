"""Embed every FAQ question that has no vector of the current model (after a model change).

Usage (from repo root):
    uv run python -m scripts.embed_faqs            # dry run: how many FAQs need a vector
    uv run python -m scripts.embed_faqs --apply

Needed once after Alembic 0019_bge_m3, which cleared the OpenAI vectors. FAQs created or edited
in /admin/documents/faq are embedded when saved; nothing else about a FAQ changes here.
"""

from __future__ import annotations

import argparse
import asyncio
import sys

from app.ai.embeddings import embedding_provider_from_settings
from app.core.config import settings
from app.db import session as db_session
from app.db.models import Faq
from sqlalchemy import or_, select


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apply", action="store_true", help="write the vectors")
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    db_session.init_db()
    if db_session.AsyncSessionLocal is None:
        print("error: DATABASE_URL is not set.", file=sys.stderr)
        return 2
    provider = embedding_provider_from_settings(settings)
    try:
        async with db_session.AsyncSessionLocal() as db:
            stale = list(
                await db.scalars(
                    select(Faq).where(
                        or_(
                            Faq.embedding.is_(None),
                            Faq.embedding_provider != provider.name,
                            Faq.embedding_model != provider.model,
                        )
                    )
                )
            )
            print(
                f"{len(stale)} FAQ cần embedding ({provider.name} · {provider.model})."
            )
            if not args.apply or not stale:
                return 0
            vectors = await provider.embed(
                [faq.question for faq in stale], task="document"
            )
            for faq, vector in zip(stale, vectors, strict=True):
                faq.embedding = vector
                faq.embedding_provider = provider.name
                faq.embedding_model = provider.model
            await db.commit()
            print(f"Đã tạo {len(stale)} embedding.")
    finally:
        await provider.aclose()
        await db_session.close_db()
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
