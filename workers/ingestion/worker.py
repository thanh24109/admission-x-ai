"""Document pipeline worker: reads ingestion_jobs and runs each stage (docs/ingestion/01-audit.md).

    uv run python -m workers.ingestion.worker      # or: npm run dev:worker

Needs DATABASE_URL. Stops cleanly on Ctrl+C / SIGTERM; a job interrupted mid-way is taken
again once its lease expires.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import signal
import sys

from app.ai.embeddings import embedding_provider_from_settings
from app.core.config import settings
from app.db import session as db_session
from app.db.models import JobStage
from app.services.extraction_service import ExtractStage
from app.services.index_service import IndexStage
from app.services.ingestion_worker import IngestionWorker, StageHandler
from app.services.storage import SupabaseStorage
from app.services.vlm_service import VlmStage, gemini_reader_factory

logger = logging.getLogger("workers.ingestion")


def build_handlers() -> dict[str, StageHandler]:
    """Stage name -> handler (later tasks add curation suggestions and indexing)."""

    def storage_for(bucket: str) -> SupabaseStorage:
        return SupabaseStorage.from_settings(settings, bucket=bucket)

    readers = gemini_reader_factory(settings)
    if readers is None:
        logger.warning(
            "GEMINI_API_KEY is not set: pages sent to Gemini will wait (needs_vlm)."
        )
    return {
        JobStage.EXTRACT.value: ExtractStage(
            storage_for,
            documents_bucket=settings.storage_bucket,
            markdown_bucket=settings.storage_markdown_bucket,
        ),
        JobStage.VLM.value: VlmStage(
            storage_for,
            readers,
            documents_bucket=settings.storage_bucket,
            markdown_bucket=settings.storage_markdown_bucket,
            render_dpi=settings.vlm_render_dpi,
            models=settings.vlm_models,
        ),
        JobStage.INDEX.value: IndexStage(
            lambda: embedding_provider_from_settings(settings)
        ),
    }


async def main() -> int:
    logging.basicConfig(
        level=settings.log_level,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    if db_session.init_db() is None or db_session.AsyncSessionLocal is None:
        logger.error("DATABASE_URL is not set: the worker has no queue to read.")
        return 2
    worker = IngestionWorker(
        db_session.AsyncSessionLocal,
        build_handlers(),
        lease_seconds=settings.ingestion_lease_seconds,
        poll_seconds=settings.ingestion_poll_seconds,
    )
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        # Not available on Windows; Ctrl+C then raises KeyboardInterrupt instead.
        with contextlib.suppress(NotImplementedError):
            loop.add_signal_handler(sig, worker.stop)
    try:
        await worker.run_forever()
    finally:
        await db_session.close_db()
    return 0


def run() -> None:
    try:
        sys.exit(asyncio.run(main()))
    except KeyboardInterrupt:
        sys.exit(0)


if __name__ == "__main__":
    run()
