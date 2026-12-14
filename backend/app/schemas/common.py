from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class ColumnInfo(ORMModel):
    name: str
    position: int
    dtype: str


class DatasetOut(ORMModel):
    id: uuid.UUID
    original_filename: str
    stored_filename: str
    file_size: int
    file_format: str
    row_count: int
    column_count: int
    status: str
    kind: str
    parent_id: uuid.UUID | None
    checksum: str
    created_at: datetime
    updated_at: datetime


class DatasetDetail(DatasetOut):
    columns: list[ColumnInfo]
    profiled_at: datetime | None = None


class PreviewColumn(BaseModel):
    name: str
    dtype: str


class PreviewOut(BaseModel):
    columns: list[PreviewColumn]
    rows: list[dict[str, str | None]]
    total_rows: int
    page: int
    page_size: int


class JobOut(ORMModel):
    id: uuid.UUID
    dataset_id: uuid.UUID | None
    dataset_label: str | None
    operation: str
    status: str
    started_at: datetime | None
    completed_at: datetime | None
    duration_ms: float | None
    input_rows: int | None
    output_rows: int | None
    error_message: str | None
    metadata: dict[str, Any] | None = Field(default=None, validation_alias="job_metadata")
    created_at: datetime


class ErrorBody(BaseModel):
    code: str
    message: str
    details: Any = None


class ErrorResponse(BaseModel):
    error: ErrorBody
