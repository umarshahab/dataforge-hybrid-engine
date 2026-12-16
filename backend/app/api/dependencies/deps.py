from __future__ import annotations

from collections.abc import Iterator

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.services.analytics_service import AnalyticsService
from app.services.cleaning_service import CleaningService
from app.services.dashboard_service import DashboardService
from app.services.dataset_service import DatasetService
from app.services.job_service import JobService
from app.services.profiling_service import ProfilingService
from app.services.settings_service import SettingsService


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


def get_db(request: Request) -> Iterator[Session]:
    session = request.app.state.session_factory()
    try:
        yield session
    finally:
        session.close()


def get_job_service(db: Session = Depends(get_db)) -> JobService:
    return JobService(db)


def get_dataset_service(
    request: Request, db: Session = Depends(get_db), jobs: JobService = Depends(get_job_service)
) -> DatasetService:
    st = request.app.state
    return DatasetService(db, st.storage, st.engine, st.settings, jobs)


def get_profiling_service(
    request: Request,
    db: Session = Depends(get_db),
    datasets: DatasetService = Depends(get_dataset_service),
    jobs: JobService = Depends(get_job_service),
) -> ProfilingService:
    return ProfilingService(db, datasets, request.app.state.engine, jobs)


def get_cleaning_service(
    request: Request,
    db: Session = Depends(get_db),
    datasets: DatasetService = Depends(get_dataset_service),
    jobs: JobService = Depends(get_job_service),
) -> CleaningService:
    st = request.app.state
    return CleaningService(db, datasets, st.storage, st.engine, jobs)


def get_analytics_service(
    datasets: DatasetService = Depends(get_dataset_service),
    jobs: JobService = Depends(get_job_service),
) -> AnalyticsService:
    return AnalyticsService(datasets, jobs)


def get_dashboard_service(db: Session = Depends(get_db)) -> DashboardService:
    return DashboardService(db)


def get_settings_service(request: Request, db: Session = Depends(get_db)) -> SettingsService:
    st = request.app.state
    return SettingsService(db, st.settings, st.storage, st.engine)
