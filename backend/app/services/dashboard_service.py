from __future__ import annotations

from collections import Counter, defaultdict
from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.timeutils import utcnow
from app.models import Dataset, ProcessingJob

GROWTH_DAYS = 30
ACTIVITY_DAYS = 14


class DashboardService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def summary(self) -> dict:
        db = self.db
        total_datasets = db.scalar(select(func.count(Dataset.id))) or 0
        storage = db.scalar(select(func.coalesce(func.sum(Dataset.file_size), 0))) or 0
        total_jobs = db.scalar(select(func.count(ProcessingJob.id))) or 0
        records = (
            db.scalar(
                select(func.coalesce(func.sum(ProcessingJob.input_rows), 0)).where(
                    ProcessingJob.status == "completed"
                )
            )
            or 0
        )
        completed = db.scalar(select(func.count()).where(ProcessingJob.status == "completed")) or 0
        failed = db.scalar(select(func.count()).where(ProcessingJob.status == "failed")) or 0
        success = round(100.0 * completed / (completed + failed), 2) if (completed + failed) else None

        recent = list(db.scalars(select(Dataset).order_by(Dataset.created_at.desc()).limit(5)))
        formats = Counter(db.scalars(select(Dataset.file_format)))

        created = list(db.scalars(select(Dataset.created_at).order_by(Dataset.created_at)))
        by_day = Counter(c.date() for c in created)
        cutoff = (utcnow() - timedelta(days=GROWTH_DAYS)).date()
        running = sum(n for d, n in by_day.items() if d < cutoff)
        growth = []
        for d in sorted(d for d in by_day if d >= cutoff):
            running += by_day[d]
            growth.append({"date": d, "count": by_day[d], "cumulative": running})

        return {
            "has_data": total_datasets > 0 or total_jobs > 0,
            "total_datasets": total_datasets,
            "total_records_processed": int(records),
            "total_storage_bytes": int(storage),
            "total_jobs": total_jobs,
            "success_rate": success,
            "recent_datasets": recent,
            "format_distribution": [{"label": k, "count": v} for k, v in sorted(formats.items())],
            "dataset_growth": growth,
        }

    def activity(self) -> dict:
        db = self.db
        recent = list(db.scalars(select(ProcessingJob).order_by(ProcessingJob.created_at.desc()).limit(10)))

        cutoff = utcnow() - timedelta(days=ACTIVITY_DAYS)
        rows = db.execute(
            select(ProcessingJob.created_at, ProcessingJob.status).where(ProcessingJob.created_at >= cutoff)
        ).all()
        per_day: dict = defaultdict(lambda: {"completed": 0, "failed": 0, "other": 0})
        for created, status in rows:
            key = status if status in ("completed", "failed") else "other"
            per_day[created.date()][key] += 1
        daily = [{"date": d, **per_day[d]} for d in sorted(per_day)]

        perf = db.execute(
            select(ProcessingJob.operation, func.count(), func.avg(ProcessingJob.duration_ms))
            .where(ProcessingJob.status == "completed", ProcessingJob.duration_ms.is_not(None))
            .group_by(ProcessingJob.operation)
            .order_by(ProcessingJob.operation)
        ).all()
        performance = [
            {"operation": op, "runs": runs, "avg_duration_ms": round(float(avg), 3)} for op, runs, avg in perf
        ]
        return {"recent_jobs": recent, "daily_activity": daily, "performance": performance}
