from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile
from fastapi.responses import FileResponse

from app.api.dependencies.deps import (
    get_analytics_service,
    get_cleaning_service,
    get_dataset_service,
    get_profiling_service,
)
from app.schemas.analytics import AnalyticsRequest, AnalyticsResponse
from app.schemas.common import DatasetDetail, DatasetOut, ErrorResponse, Page, PreviewOut
from app.schemas.processing import (
    CleanRequest,
    CleanResponse,
    CleaningHistoryItem,
    ProfileOut,
    StatisticsOut,
)
from app.services.analytics_service import AnalyticsService
from app.services.cleaning_service import CleaningService
from app.services.dataset_service import DatasetService
from app.services.profiling_service import ProfilingService

router = APIRouter(prefix="/datasets", tags=["datasets"])
ERRORS = {404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}}


def _detail(ds, service: DatasetService) -> DatasetDetail:  # noqa: ANN001
    detail = DatasetDetail.model_validate(ds)
    detail.profiled_at = service.latest_profile_time(ds.id)
    return detail


@router.post("/upload", response_model=DatasetDetail, status_code=201,
             responses={409: {"model": ErrorResponse}, 413: {"model": ErrorResponse}, 422: {"model": ErrorResponse}})  # fmt: skip
def upload_dataset(file: UploadFile = File(...), service: DatasetService = Depends(get_dataset_service)):
    ds = service.upload(file.filename, file.file)
    return _detail(ds, service)


@router.get("", response_model=Page[DatasetOut])
def list_datasets(
    search: str | None = Query(None, max_length=200),
    file_format: str | None = Query(None, max_length=16),
    kind: Literal["original", "processed"] | None = None,
    status: Literal["ready", "profiled"] | None = None,
    sort_by: Literal["created_at", "original_filename", "file_size", "row_count", "column_count"] = "created_at",
    sort_dir: Literal["asc", "desc"] = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    service: DatasetService = Depends(get_dataset_service),
):
    items, total = service.list(
        search=search, file_format=file_format, kind=kind, status=status,
        sort_by=sort_by, sort_desc=sort_dir == "desc", page=page, page_size=page_size,
    )  # fmt: skip
    return Page[DatasetOut](
        items=[DatasetOut.model_validate(i) for i in items], total=total, page=page, page_size=page_size
    )


@router.get("/{dataset_id}", response_model=DatasetDetail, responses=ERRORS)
def get_dataset(dataset_id: uuid.UUID, service: DatasetService = Depends(get_dataset_service)):
    return _detail(service.get(dataset_id), service)


@router.delete("/{dataset_id}", status_code=204, responses=ERRORS)
def delete_dataset(dataset_id: uuid.UUID, service: DatasetService = Depends(get_dataset_service)):
    service.delete(dataset_id)
    return Response(status_code=204)


@router.get("/{dataset_id}/download", responses=ERRORS)
def download_dataset(dataset_id: uuid.UUID, service: DatasetService = Depends(get_dataset_service)):
    ds = service.get(dataset_id)
    return FileResponse(service.file_path(ds), media_type="text/csv", filename=ds.original_filename)


@router.get("/{dataset_id}/preview", response_model=PreviewOut, responses=ERRORS)
def preview_dataset(
    dataset_id: uuid.UUID,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    columns: list[str] | None = Query(None),
    search: str | None = Query(None, max_length=200),
    sort_by: str | None = Query(None, max_length=255),
    sort_dir: Literal["asc", "desc"] = "asc",
    filter_column: str | None = Query(None, max_length=255),
    filter_value: str | None = Query(None, max_length=200),
    service: DatasetService = Depends(get_dataset_service),
):
    return service.preview(
        dataset_id, page=page, page_size=page_size, columns=columns, search=search,
        sort_by=sort_by, sort_desc=sort_dir == "desc",
        filter_column=filter_column, filter_value=filter_value,
    )  # fmt: skip


@router.post("/{dataset_id}/profile", response_model=ProfileOut, responses=ERRORS)
def run_profile(dataset_id: uuid.UUID, service: ProfilingService = Depends(get_profiling_service)):
    return service.run(dataset_id)


@router.get("/{dataset_id}/profile", response_model=ProfileOut, responses=ERRORS)
def get_profile(dataset_id: uuid.UUID, service: ProfilingService = Depends(get_profiling_service)):
    return service.latest(dataset_id)


@router.get("/{dataset_id}/statistics", response_model=StatisticsOut, responses=ERRORS)
def get_statistics(dataset_id: uuid.UUID, service: ProfilingService = Depends(get_profiling_service)):
    return service.statistics(dataset_id)


@router.post("/{dataset_id}/clean", response_model=CleanResponse, responses=ERRORS)
def clean_dataset(
    dataset_id: uuid.UUID, body: CleanRequest, service: CleaningService = Depends(get_cleaning_service)
):
    return service.clean(dataset_id, body)


@router.get("/{dataset_id}/cleaning-history", response_model=list[CleaningHistoryItem], responses=ERRORS)
def cleaning_history(dataset_id: uuid.UUID, service: CleaningService = Depends(get_cleaning_service)):
    return service.history(dataset_id)


@router.post("/{dataset_id}/analytics", response_model=AnalyticsResponse, responses=ERRORS)
def run_analytics(
    dataset_id: uuid.UUID, body: AnalyticsRequest, service: AnalyticsService = Depends(get_analytics_service)
):
    return service.analyze(dataset_id, body)
