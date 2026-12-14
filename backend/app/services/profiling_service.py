from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError, ValidationFailed
from app.models import ProfilingResult
from app.services.dataset_service import DatasetService
from app.services.engine.base import DataEngine, EngineError
from app.services.job_service import JobService

NUMERIC = ("integer", "float")


class ProfilingService:
    def __init__(self, db: Session, datasets: DatasetService, engine: DataEngine, jobs: JobService) -> None:
        self.db, self.datasets, self.engine, self.jobs = db, datasets, engine, jobs

    def run(self, dataset_id: uuid.UUID) -> dict[str, Any]:
        ds = self.datasets.get(dataset_id)
        path = self.datasets.file_path(ds)
        with self.jobs.track("profile", ds, input_rows=ds.row_count) as job:
            try:
                result = self.engine.profile(path)
            except EngineError as exc:
                raise ValidationFailed(str(exc)) from exc
            row = ProfilingResult(dataset_id=ds.id, engine=self.engine.name, result=result)
            self.db.add(row)
            dtypes = {c["name"]: c["dtype"] for c in result["columns"]}
            for col in ds.columns:
                if col.name in dtypes:
                    col.dtype = dtypes[col.name]
            ds.status = "profiled"
            job.output_rows = result["overview"]["rows"]
            self.db.flush()
        self.db.commit()
        return self._shape(ds.id, row)

    def latest(self, dataset_id: uuid.UUID) -> dict[str, Any]:
        self.datasets.get(dataset_id)
        row = self._latest_row(dataset_id)
        if row is None:
            raise NotFoundError("This dataset has not been profiled yet. POST to run profiling first.")
        return self._shape(dataset_id, row)

    def statistics(self, dataset_id: uuid.UUID) -> dict[str, Any]:
        """Numeric descriptive statistics, from the latest profile (computed on demand if absent)."""
        self.datasets.get(dataset_id)
        row = self._latest_row(dataset_id)
        if row is None:
            self.run(dataset_id)
            row = self._latest_row(dataset_id)
        result = row.result
        numeric, other = [], []
        for c in result["columns"]:
            if c["dtype"] in NUMERIC:
                numeric.append(
                    {
                        "column": c["name"], "dtype": c["dtype"], "count": c["non_null_count"],
                        "min": c["min"], "max": c["max"], "mean": c["mean"], "median": c["median"],
                        "std": c["std"], "q25": c["q25"], "q75": c["q75"],
                    }  # fmt: skip
                )
            else:
                other.append(c["name"])
        return {"dataset_id": dataset_id, "numeric_columns": numeric, "non_numeric_columns": other}

    # ------------------------------------------------------------------
    def _latest_row(self, dataset_id: uuid.UUID) -> ProfilingResult | None:
        return self.db.scalar(
            select(ProfilingResult)
            .where(ProfilingResult.dataset_id == dataset_id)
            .order_by(ProfilingResult.created_at.desc(), ProfilingResult.id.desc())
            .limit(1)
        )

    @staticmethod
    def _shape(dataset_id: uuid.UUID, row: ProfilingResult) -> dict[str, Any]:
        return {
            "dataset_id": dataset_id,
            "engine": row.engine,
            "profiled_at": row.created_at,
            "overview": row.result["overview"],
            "columns": row.result["columns"],
        }

