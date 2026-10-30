"""Worker loop of the document pipeline: claim a job, run its stage handler, finish it.

Started by `npm run dev:worker` (workers/ingestion/worker.py). Several workers may run at once:
claims use SKIP LOCKED. While a handler runs, a background task renews the job lease; if the
lease is lost (another worker took the job), the handler is cancelled.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import socket
import uuid
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import IngestionJob
from app.services import ingestion_jobs as jobs
from app.services.ingestion_jobs import JobError, RetryLater

logger = logging.getLogger(__name__)

SessionFactory = async_sessionmaker[AsyncSession]


@dataclass
class JobContext:
    """What a stage handler gets: the claimed job and helpers that write to the job row."""

    job: IngestionJob
    worker_id: str
    sessions: SessionFactory
    _lost: asyncio.Event = field(default_factory=asyncio.Event)

    async def progress(
        self,
        *,
        done: int | None = None,
        total: int | None = None,
        step: str | None = None,
        message: str | None = None,
        level: str = "INFO",
    ) -> None:
        """Progress and, optionally, a log line, in one write. Never pass document text."""
        await self._write(
            done=done, total=total, step=step, log=(level, message) if message else None
        )

    async def log(self, message: str, level: str = "INFO") -> None:
        """A line of the job log shown in the UI. Never pass document text here."""
        await self._write(log=(level, message))

    async def _write(self, **values) -> None:
        async with self.sessions() as db:
            if not await jobs.record_progress(db, self.job.id, self.worker_id, **values):
                self._lost.set()


class StageHandler(Protocol):
    async def run(self, ctx: JobContext) -> None: ...

    async def on_failed(self, db: AsyncSession, job: IngestionJob, code: str) -> None:
        """Called once when the job failed for good (mark the document/version)."""
        ...


def default_worker_id() -> str:
    return f"{socket.gethostname()}:{os.getpid()}:{uuid.uuid4().hex[:6]}"


class IngestionWorker:
    def __init__(
        self,
        sessions: SessionFactory,
        handlers: Mapping[str, StageHandler],
        *,
        worker_id: str | None = None,
        lease_seconds: float = 120.0,
        poll_seconds: float = 5.0,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self.sessions = sessions
        self.handlers = handlers
        self.worker_id = worker_id or default_worker_id()
        self.lease_seconds = lease_seconds
        self.poll_seconds = poll_seconds
        self._sleep = sleep
        self._stop = asyncio.Event()

    def stop(self) -> None:
        self._stop.set()

    async def run_forever(self) -> None:
        logger.info(
            "Ingestion worker %s started (poll every %ss)", self.worker_id, self.poll_seconds
        )
        while not self._stop.is_set():
            try:
                worked = await self.run_once()
            except Exception:  # keep the worker alive on DB hiccups
                logger.exception("Worker iteration failed")
                worked = False
            if not worked:
                with contextlib.suppress(TimeoutError):
                    await asyncio.wait_for(self._stop.wait(), timeout=self.poll_seconds)
        logger.info("Ingestion worker %s stopped", self.worker_id)

    async def run_once(self) -> bool:
        """Claim and run one job. Returns False when the queue had nothing due."""
        async with self.sessions() as db:
            job = await jobs.claim_next_job(db, self.worker_id, lease_seconds=self.lease_seconds)
        if job is None:
            return False
        logger.info(
            "Job %s (%s) claimed, attempt %s/%s", job.id, job.stage, job.attempts, job.max_attempts
        )
        handler = self.handlers.get(job.stage)
        if handler is None:
            await self._fail(job, None, "unknown_stage", f"Không có bộ xử lý cho bước {job.stage}.")
            return True

        ctx = JobContext(job=job, worker_id=self.worker_id, sessions=self.sessions)
        task = asyncio.create_task(handler.run(ctx))
        keeper = asyncio.create_task(self._keep_lease(ctx, task))
        try:
            await task
        except asyncio.CancelledError:
            if not ctx._lost.is_set():
                raise
            logger.warning("Job %s lost its lease; dropped by this worker", job.id)
            return True
        except RetryLater as exc:
            await self._retry(
                job, exc.code, exc.message, exc.delay_seconds, exc.consume_attempt, handler
            )
            return True
        except JobError as exc:
            if exc.retryable:
                await self._retry(
                    job, exc.code, exc.message, jobs.backoff_seconds(job.attempts), True, handler
                )
            else:
                await self._fail(job, handler, exc.code, exc.message)
            return True
        except Exception as exc:
            # Unknown errors may carry document text: keep only the type in the job row.
            # The traceback only at DEBUG: exception messages may quote document text.
            logger.error("Job %s crashed: %s", job.id, type(exc).__name__)
            logger.debug("Traceback of job %s", job.id, exc_info=True)
            await self._retry(
                job,
                "internal_error",
                f"Lỗi nội bộ ({type(exc).__name__}).",
                jobs.backoff_seconds(job.attempts),
                True,
                handler,
            )
            return True
        finally:
            keeper.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await keeper

        async with self.sessions() as db:
            await jobs.complete_job(db, job.id, self.worker_id)
        logger.info("Job %s succeeded", job.id)
        return True

    async def _keep_lease(self, ctx: JobContext, task: asyncio.Task) -> None:
        interval = max(self.lease_seconds / 3, 1.0)
        while not task.done():
            done, _ = await asyncio.wait({task}, timeout=interval)
            if done:
                return
            async with self.sessions() as db:
                kept = await jobs.renew_lease(
                    db, ctx.job.id, self.worker_id, lease_seconds=self.lease_seconds
                )
            if not kept or ctx._lost.is_set():
                ctx._lost.set()
                task.cancel()
                return

    async def _retry(
        self,
        job: IngestionJob,
        code: str,
        message: str,
        delay: float,
        consume_attempt: bool,
        handler: StageHandler | None,
    ) -> None:
        async with self.sessions() as db:
            failed = await jobs.fail_job(
                db,
                job.id,
                self.worker_id,
                code=code,
                message=message,
                retry_in=delay,
                consume_attempt=consume_attempt,
            )
        if failed is None:
            logger.info("Job %s queued again in %.0fs (%s)", job.id, delay, code)
            return
        await self._mark_failed(failed, handler, code)

    async def _fail(
        self, job: IngestionJob, handler: StageHandler | None, code: str, message: str
    ) -> None:
        async with self.sessions() as db:
            failed = await jobs.fail_job(db, job.id, self.worker_id, code=code, message=message)
        if failed is not None:
            await self._mark_failed(failed, handler, code)

    async def _mark_failed(
        self, job: IngestionJob, handler: StageHandler | None, code: str
    ) -> None:
        logger.warning("Job %s failed (%s)", job.id, code)
        if handler is None:
            return
        async with self.sessions() as db:
            await handler.on_failed(db, job, code)
            await db.commit()
