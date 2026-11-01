"""Background job queue of the document pipeline, stored in PostgreSQL (no Redis).

The API enqueues (`enqueue_job`, in the caller's transaction). The worker claims a job with
`SELECT … FOR UPDATE SKIP LOCKED`, holds a lease (`locked_until`) that it renews while the job
runs, and finishes it as succeeded, failed, or queued again after a backoff. A running job whose
lease expired (the worker died) is claimed again; once its attempts are used up it fails.
The worker polls: the Supabase pooler in transaction mode has no LISTEN/NOTIFY
(docs/ingestion/01-audit.md §2.6).

Job errors hold a code and a short message of our own, never document content or secrets
(architecture doc §11.3).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import and_, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ACTIVE_JOB_STATUSES, IngestionJob, JobStage, JobStatus

MAX_BACKOFF_SECONDS = 15 * 60
MAX_LOG_ENTRIES = 200
MAX_ERROR_LENGTH = 500


class JobAlreadyActive(Exception):
    """A job of the same stage is already waiting or running for this document."""

    def __init__(self, job: IngestionJob) -> None:
        super().__init__(f"job {job.id} is {job.status}")
        self.job = job


@dataclass
class JobError(Exception):
    """Raised by a stage handler. `retryable` errors are retried with a backoff."""

    code: str
    message: str
    retryable: bool = False

    def __str__(self) -> str:
        return f"{self.code}: {self.message}"


@dataclass
class RetryLater(Exception):
    """Put the job back in the queue after `delay_seconds` (e.g. every model is over quota).

    It does not use up an attempt unless `consume_attempt` is set.
    """

    code: str
    message: str
    delay_seconds: float
    consume_attempt: bool = False


def backoff_seconds(attempts: int) -> float:
    """30 s, 60 s, 120 s… after the n-th failed attempt, capped at 15 minutes."""
    return float(min(30 * 2 ** max(attempts - 1, 0), MAX_BACKOFF_SECONDS))


def _now() -> datetime:
    return datetime.now(UTC)


def _short(message: str) -> str:
    return message if len(message) <= MAX_ERROR_LENGTH else message[: MAX_ERROR_LENGTH - 1] + "…"


async def active_job(
    db: AsyncSession, document_id: uuid.UUID, stage: JobStage
) -> IngestionJob | None:
    return (
        await db.execute(
            select(IngestionJob).where(
                IngestionJob.document_id == document_id,
                IngestionJob.stage == stage.value,
                IngestionJob.status.in_(ACTIVE_JOB_STATUSES),
            )
        )
    ).scalar_one_or_none()


async def enqueue_job(
    db: AsyncSession,
    document_id: uuid.UUID,
    stage: JobStage,
    *,
    version_id: uuid.UUID | None = None,
    created_by: uuid.UUID | None = None,
    options: dict[str, Any] | None = None,
    max_attempts: int = 3,
) -> IngestionJob:
    """Add a job in the caller's transaction (the caller commits).

    Raises JobAlreadyActive when the document already has a waiting or running job of this
    stage; the partial unique index `ingestion_jobs_active_key` also guards against races.
    """
    existing = await active_job(db, document_id, stage)
    if existing is not None:
        raise JobAlreadyActive(existing)
    job = IngestionJob(
        document_id=document_id,
        version_id=version_id,
        stage=stage.value,
        status=JobStatus.QUEUED.value,
        created_by=created_by,
        options=options or {},
        max_attempts=max_attempts,
        progress={"log": []},
    )
    db.add(job)
    await db.flush()
    return job


async def claim_next_job(
    db: AsyncSession, worker_id: str, *, lease_seconds: float, now: datetime | None = None
) -> IngestionJob | None:
    """Take the next due job (or one whose lease expired) and commit the claim."""
    now = now or _now()
    # Jobs whose worker died and that have no attempt left: fail them instead of retrying.
    await db.execute(
        update(IngestionJob)
        .where(
            IngestionJob.status == JobStatus.RUNNING.value,
            IngestionJob.locked_until < now,
            IngestionJob.attempts >= IngestionJob.max_attempts,
        )
        .values(
            status=JobStatus.FAILED.value,
            error_code="lease_expired",
            error="Worker dừng khi đang xử lý và đã hết số lần thử.",
            locked_by=None,
            locked_until=None,
            finished_at=now,
        )
    )
    job = (
        await db.execute(
            select(IngestionJob)
            .where(
                or_(
                    and_(
                        IngestionJob.status == JobStatus.QUEUED.value,
                        IngestionJob.run_after <= now,
                    ),
                    and_(
                        IngestionJob.status == JobStatus.RUNNING.value,
                        IngestionJob.locked_until < now,
                    ),
                )
            )
            .order_by(IngestionJob.run_after, IngestionJob.created_at)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
    ).scalar_one_or_none()
    if job is None:
        await db.commit()
        return None
    job.status = JobStatus.RUNNING.value
    job.locked_by = worker_id
    job.locked_until = now + timedelta(seconds=lease_seconds)
    job.attempts += 1
    job.started_at = job.started_at or now
    job.error_code = None
    job.error = None
    await db.commit()
    return job


async def _owned(db: AsyncSession, job_id: uuid.UUID, worker_id: str) -> IngestionJob | None:
    """The job row, locked, if this worker still holds it."""
    job = (
        await db.execute(select(IngestionJob).where(IngestionJob.id == job_id).with_for_update())
    ).scalar_one_or_none()
    if job is None or job.status != JobStatus.RUNNING.value or job.locked_by != worker_id:
        return None
    return job


async def renew_lease(
    db: AsyncSession, job_id: uuid.UUID, worker_id: str, *, lease_seconds: float
) -> bool:
    """Extend the lease; False when another worker took the job or it was cancelled."""
    job = await _owned(db, job_id, worker_id)
    if job is not None:
        job.locked_until = _now() + timedelta(seconds=lease_seconds)
    await db.commit()
    return job is not None


async def record_progress(
    db: AsyncSession,
    job_id: uuid.UUID,
    worker_id: str,
    *,
    done: int | None = None,
    total: int | None = None,
    step: str | None = None,
    log: tuple[str, str] | None = None,
) -> bool:
    """Update the progress shown in the UI; `log` is (level, message) without document text."""
    job = await _owned(db, job_id, worker_id)
    if job is None:
        await db.commit()
        return False
    progress = dict(job.progress or {})
    if done is not None:
        progress["done"] = done
    if total is not None:
        progress["total"] = total
    if step is not None:
        progress["step"] = step
    if log is not None:
        level, message = log
        entries = [
            *progress.get("log", []),
            {"at": _now().isoformat(), "level": level, "message": _short(message)},
        ]
        progress["log"] = entries[-MAX_LOG_ENTRIES:]
    job.progress = progress
    await db.commit()
    return True


async def complete_job(db: AsyncSession, job_id: uuid.UUID, worker_id: str) -> bool:
    job = await _owned(db, job_id, worker_id)
    if job is not None:
        job.status = JobStatus.SUCCEEDED.value
        job.locked_by = None
        job.locked_until = None
        job.finished_at = _now()
    await db.commit()
    return job is not None


async def fail_job(
    db: AsyncSession,
    job_id: uuid.UUID,
    worker_id: str,
    *,
    code: str,
    message: str,
    retry_in: float | None = None,
    consume_attempt: bool = True,
) -> IngestionJob | None:
    """Queue the job again after `retry_in` seconds, or fail it for good.

    Returns the job when it failed for good (so the caller can mark the document), else None.
    """
    job = await _owned(db, job_id, worker_id)
    if job is None:
        await db.commit()
        return None
    if not consume_attempt:
        job.attempts = max(job.attempts - 1, 0)
    job.error_code = code
    job.error = _short(message)
    job.locked_by = None
    job.locked_until = None
    if retry_in is not None and job.attempts < job.max_attempts:
        job.status = JobStatus.QUEUED.value
        job.run_after = _now() + timedelta(seconds=retry_in)
        await db.commit()
        return None
    job.status = JobStatus.FAILED.value
    job.finished_at = _now()
    await db.commit()
    return job
