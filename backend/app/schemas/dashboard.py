from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel

from app.schemas.common import DatasetOut, JobOut


class LabelCount(BaseModel):
    label: str
    count: int


class GrowthPoint(BaseModel):
    date: date
    count: int
    cumulative: int


class DashboardSummary(BaseModel):
    has_data: bool
    total_datasets: int
    total_records_processed: int
    total_storage_bytes: int
    total_jobs: int
    success_rate: float | None  # percent of finished jobs that completed; None when no finished jobs
    recent_datasets: list[DatasetOut]
    format_distribution: list[LabelCount]
    dataset_growth: list[GrowthPoint]


class DailyActivity(BaseModel):
    date: date
    completed: int
    failed: int
    other: int


class OperationPerformance(BaseModel):
    operation: str
    runs: int
    avg_duration_ms: float


class DashboardActivity(BaseModel):
    recent_jobs: list[JobOut]
    daily_activity: list[DailyActivity]
    performance: list[OperationPerformance]


class ComponentStatus(BaseModel):
    ok: bool
    detail: str


class SettingsOut(BaseModel):
    app_name: str
    app_version: str
    environment: str
    debug: bool
    python_version: str
    platform: str
    max_upload_mb: int
    api: ComponentStatus
    database: ComponentStatus
    database_dialect: str
    engine_in_use: str
    rust_engine: ComponentStatus
    rust_engine_version: str | None
    storage_original_files: int
    storage_processed_files: int
    storage_original_bytes: int
    storage_processed_bytes: int
    server_time: datetime


class HealthOut(BaseModel):
    status: str
    version: str
    time: datetime
