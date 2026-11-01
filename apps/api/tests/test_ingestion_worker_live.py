"""Job queue and worker loop against a real database (Alembic 0005_document_ingestion).

Needs AUTH_TEST_DATABASE_URL (see conftest.py); each test runs on a throwaway schema.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from conftest import requires_test_db
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.db.models import IngestionJob, JobStage, JobStatus
from app.services import ingestion_jobs as jobs
from app.services.ingestion_jobs import JobAlreadyActive, JobError, RetryLater
from app.services.ingestion_worker import IngestionWorker, JobContext

pytestmark = [requires_test_db, pytest.mark.anyio]


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def migrated(pg_schema):
    from alembic import command

    await pg_schema.alembic(command.upgrade, "head")
    assert await pg_schema.conn.fetchval(
        "select to_regclass($1)", f"{pg_schema.name}.ingestion_jobs"
    )
    category = await pg_schema.conn.fetchval("select id from document_categories limit 1")
    document = await pg_schema.conn.fetchval(
        "insert into knowledge_documents (title, category_id) values ('QĐ 543', $1) returning id",
        category,
    )
    return async_sessionmaker(pg_schema.engine, expire_on_commit=False), document


class Recorder:
    """Stage handler whose behaviour each test scripts with `outcomes`."""

    def __init__(self, *outcomes: Exception | None) -> None:
        self.outcomes = list(outcomes)
        self.failed: list[str] = []

    async def run(self, ctx: JobContext) -> None:
        await ctx.progress(done=1, total=2, step="trang 1")
        await ctx.log("Trang 1: có chữ, PyMuPDF")
        outcome = self.outcomes.pop(0)
        if outcome is not None:
            raise outcome

    async def on_failed(self, db, job, code: str) -> None:
        self.failed.append(code)


async def job_row(factory, job_id: uuid.UUID) -> IngestionJob:
    async with factory() as db:
        return (
            await db.execute(select(IngestionJob).where(IngestionJob.id == job_id))
        ).scalar_one()


async def enqueue(factory, document_id) -> uuid.UUID:
    async with factory() as db:
        job = await jobs.enqueue_job(db, document_id, JobStage.EXTRACT)
        await db.commit()
        return job.id


async def make_due(factory, job_id) -> None:
    async with factory() as db:
        await db.execute(
            update(IngestionJob)
            .where(IngestionJob.id == job_id)
            .values(run_after=datetime.now(UTC) - timedelta(seconds=1))
        )
        await db.commit()


async def test_worker_runs_retries_and_fails_jobs(pg_schema) -> None:
    factory, document_id = await migrated(pg_schema)
    handler = Recorder(
        None,
        RetryLater("vlm_quota", "Mọi model đang hết quota.", 60),
        JobError("pdf_broken", "Không đọc được file.", retryable=True),
        JobError("unsupported", "Định dạng không hỗ trợ."),
    )
    worker = IngestionWorker(factory, {"extract": handler}, worker_id="w1", lease_seconds=30)
    assert await worker.run_once() is False  # empty queue

    # 1. Success, with progress and log written on the job row.
    first = await enqueue(factory, document_id)
    async with factory() as db:
        with pytest.raises(JobAlreadyActive):
            await jobs.enqueue_job(db, document_id, JobStage.EXTRACT)
    assert await worker.run_once() is True
    row = await job_row(factory, first)
    assert row.status == JobStatus.SUCCEEDED and row.attempts == 1 and row.locked_by is None
    assert row.progress["done"] == 1 and row.progress["total"] == 2
    assert row.progress["log"][0]["message"] == "Trang 1: có chữ, PyMuPDF"

    # 2. Waiting for quota: queued again later without using up an attempt.
    second = await enqueue(factory, document_id)
    assert await worker.run_once() is True
    row = await job_row(factory, second)
    assert row.status == JobStatus.QUEUED and row.attempts == 0
    assert row.error_code == "vlm_quota" and row.run_after > datetime.now(UTC)
    assert await worker.run_once() is False  # not due yet

    # 3. Retryable error: queued again with a backoff, the attempt counts.
    await make_due(factory, second)
    assert await worker.run_once() is True
    row = await job_row(factory, second)
    assert row.status == JobStatus.QUEUED and row.attempts == 1 and row.error_code == "pdf_broken"

    # 4. Permanent error: failed for good, the handler marks the document.
    await make_due(factory, second)
    assert await worker.run_once() is True
    row = await job_row(factory, second)
    assert row.status == JobStatus.FAILED and row.finished_at is not None
    assert handler.failed == ["unsupported"]


async def test_an_expired_lease_is_claimed_again_until_attempts_run_out(pg_schema) -> None:
    factory, document_id = await migrated(pg_schema)
    job_id = await enqueue(factory, document_id)
    async with factory() as db:
        await db.execute(
            update(IngestionJob).where(IngestionJob.id == job_id).values(max_attempts=2)
        )
        await db.commit()

    async with factory() as db:
        claimed = await jobs.claim_next_job(db, "dead-worker", lease_seconds=30)
    assert claimed.id == job_id and claimed.attempts == 1
    later = datetime.now(UTC) + timedelta(seconds=60)
    async with factory() as db:
        assert await jobs.claim_next_job(db, "w2", lease_seconds=30) is None  # lease still held
        again = await jobs.claim_next_job(db, "w2", lease_seconds=30, now=later)
    assert again.id == job_id and again.locked_by == "w2" and again.attempts == 2
    async with factory() as db:
        assert not await jobs.renew_lease(db, job_id, "dead-worker", lease_seconds=30)

    # w2 dies too: no attempt left, so the job fails instead of being claimed a third time.
    async with factory() as db:
        assert (
            await jobs.claim_next_job(db, "w3", lease_seconds=30, now=later + timedelta(seconds=60))
            is None
        )
    row = await job_row(factory, job_id)
    assert row.status == JobStatus.FAILED and row.error_code == "lease_expired"
