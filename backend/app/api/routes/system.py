from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query

from app.api.dependencies.deps import (
    get_dashboard_service,
    get_job_service,
    get_settings_dep,
    get_settings_service,
)
from app.core.config import Settings
from app.core.timeutils import utcnow
from app.schemas.common import ErrorResponse, JobOut, Page
from app.schemas.dashboard import DashboardActivity, DashboardSummary, HealthOut, SettingsOut
from app.services.dashboard_service import DashboardService
from app.services.job_service import JobService
from app.services.settings_service import SettingsService

router = APIRouter()


@router.get("/health", response_model=HealthOut, tags=["health"])
def health(settings: Settings = Depends(get_settings_dep)):
    return {"status": "ok", "version": settings.app_version, "time": utcnow()}


@router.get("/dashboard/summary", response_model=DashboardSummary, tags=["dashboard"])
def dashboard_summary(service: DashboardService = Depends(get_dashboard_service)):
    return service.summary()


@router.get("/dashboard/activity", response_model=DashboardActivity, tags=["dashboard"])
def dashboard_activity(service: DashboardService = Depends(get_dashboard_service)):
    return service.activity()


@router.get("/jobs", response_model=Page[JobOut], tags=["jobs"])
def list_jobs(
    status: Literal["pending", "running", "completed", "failed", "cancelled"] | None = None,
    operation: str | None = Query(None, max_length=32),
    dataset_id: uuid.UUID | None = None,
    sort_by: Literal["created_at", "duration_ms", "operation", "status"] = "created_at",
    sort_dir: Literal["asc", "desc"] = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    service: JobService = Depends(get_job_service),
):
    items, total = service.list(
        status=status, operation=operation, dataset_id=dataset_id, sort_by=sort_by,
        sort_desc=sort_dir == "desc", page=page, page_size=page_size,
    )  # fmt: skip
    return Page[JobOut](
        items=[JobOut.model_validate(j) for j in items], total=total, page=page, page_size=page_size
    )


@router.get("/jobs/{job_id}", response_model=JobOut, tags=["jobs"], responses={404: {"model": ErrorResponse}})
def get_job(job_id: uuid.UUID, service: JobService = Depends(get_job_service)):
    return JobOut.model_validate(service.get(job_id))


@router.get("/settings", response_model=SettingsOut, tags=["settings"])
def app_settings(service: SettingsService = Depends(get_settings_service)):
    return service.info()
