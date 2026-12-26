"""Rebuild the keyword (BM25) index of every chunk from its stored text (Alembic 0018).

Usage (from repo root):
    uv run python -m scripts.index_keywords            # every document
    uv run python -m scripts.index_keywords --document <uuid>

Run it once after the 0018 migration, and whenever the tokenizer (app/services/rag/keywords.py)
or the abbreviations of keyword_glossary.yaml change. New chunks are indexed when they are
written (index stage, EPU importer). No embedding is computed.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
import uuid

from app.core.config import settings
from app.db import session as db_session
from app.services.rag.keyword_index import rebuild


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--document", type=uuid.UUID, help="only this document")
    args = parser.parse_args(argv)
    db_session.init_db()
    if db_session.AsyncSessionLocal is None:
        print("error: DATABASE_URL is not set.", file=sys.stderr)
        return 2
    print(f"Target database: {settings.masked_database_url}")
    try:
        async with db_session.AsyncSessionLocal() as db:
            chunks, rows = await rebuild(db, document_id=args.document)
    finally:
        await db_session.close_db()
    print(f"Indexed {chunks} chunk(s): {rows} term rows.")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
