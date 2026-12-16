from __future__ import annotations

import uuid
from typing import Any

from app.analytics.analyzer import (
    run_correlation,
    run_distribution,
    run_eda_summary,
    run_groupby,
    run_outliers,
    run_relationship,
)
from app.core.errors import ValidationFailed
from app.schemas.analytics import (
    AnalyticsRequest,
    CorrelationRequest,
    DistributionRequest,
    EdaSummaryRequest,
    GroupByRequest,
    OutliersRequest,
    RelationshipRequest,
)
from app.services.dataset_service import DatasetService
from app.services.job_service import JobService


class AnalyticsService:
    def __init__(self, datasets: DatasetService, jobs: JobService) -> None:
        self.datasets = datasets
        self.jobs = jobs

    def analyze(self, dataset_id: uuid.UUID, req: AnalyticsRequest) -> dict[str, Any]:
        ds = self.datasets.get(dataset_id)
        path = self.datasets.file_path(ds)
        meta = {"analysis_type": req.analysis_type}

        with self.jobs.track("analytics", ds, input_rows=ds.row_count, metadata=meta) as job:
            if isinstance(req, EdaSummaryRequest):
                result = run_eda_summary(path)
            elif isinstance(req, CorrelationRequest):
                result = run_correlation(path, columns=req.columns, method=req.method)
            elif isinstance(req, DistributionRequest):
                result = run_distribution(path, column=req.column, bins=req.bins)
            elif isinstance(req, OutliersRequest):
                result = run_outliers(
                    path, column=req.column, method=req.method, threshold=req.threshold
                )
            elif isinstance(req, GroupByRequest):
                result = run_groupby(
                    path, group_by=req.group_by, target=req.target, agg=req.agg, limit=req.limit
                )
            elif isinstance(req, RelationshipRequest):
                result = run_relationship(
                    path, x_column=req.x_column, y_column=req.y_column, max_points=req.max_points
                )
            else:  # pragma: no cover - guarded by Pydantic discriminated union
                raise ValidationFailed(f"Unsupported analysis type: {req.analysis_type}")

            job.output_rows = ds.row_count

        return {"dataset_id": ds.id, "job_id": job.id, **result}
