"""Processing job tracking (synchronous execution).

Limitation (by design for now): jobs run inline in the request. The job table already carries
pending/running/cancelled states so a real worker queue can be added without a schema change.
"""

from __future__ import annotations

import logging
import time
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, NotFoundError
from app.core.timeutils import utcnow
from app.models import Dataset, ProcessingJob

logger = logging.getLogger("dataforge.jobs")

SORTABLE = {"created_at": ProcessingJob.created_at, "duration_ms": ProcessingJob.duration_ms,
            "operation": ProcessingJob.operation, "status": ProcessingJob.status}  # fmt: skip


class JobService:
    def __init__(self, db: Session) -> None:
        self.db = db

    @contextmanager
    def track(
        self,
        operation: str,
        dataset: Dataset | None = None,
        input_rows: int | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> Iterator[ProcessingJob]:
        job = ProcessingJob(
            dataset_id=dataset.id if dataset else None,
            dataset_label=dataset.original_filename if dataset else None,
            operation=operation,
            status="running",
            started_at=utcnow(),
            input_rows=input_rows,
            job_metadata=metadata or {},
        )
        self.db.add(job)
        self.db.commit()
        job_id = job.id
        t0 = time.perf_counter()
        try:
            yield job
        except BaseException as exc:
            self.db.rollback()
            failed = self.db.get(ProcessingJob, job_id)
            if failed is not None:
                failed.status = "failed"
                failed.completed_at = utcnow()
                failed.duration_ms = round((time.perf_counter() - t0) * 1000, 3)
                failed.error_message = exc.message if isinstance(exc, AppError) else (
                    "Unexpected error (see server logs)."
                )
                self.db.commit()
            raise
        else:
            job.status = "completed"
            job.completed_at = utcnow()
            job.duration_ms = round((time.perf_counter() - t0) * 1000, 3)
            self.db.commit()

    # ------------------------------------------------------------- queries
    def list(
        self,
        *,
        status: str | None,
        operation: str | None,
        dataset_id: uuid.UUID | None,
        sort_by: str,
        sort_desc: bool,
        page: int,
        page_size: int,
    ) -> tuple[list[ProcessingJob], int]:
        stmt = select(ProcessingJob)
        if status:
            stmt = stmt.where(ProcessingJob.status == status)
        if operation:
            stmt = stmt.where(ProcessingJob.operation == operation)
        if dataset_id:
            stmt = stmt.where(ProcessingJob.dataset_id == dataset_id)
        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        col = SORTABLE.get(sort_by, ProcessingJob.created_at)
        stmt = stmt.order_by(col.desc() if sort_desc else col.asc(), ProcessingJob.id)
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)
        return list(self.db.scalars(stmt)), total

    def get(self, job_id: uuid.UUID) -> ProcessingJob:
        job = self.db.get(ProcessingJob, job_id)
        if job is None:
            raise NotFoundError("Job not found.")
        return job
