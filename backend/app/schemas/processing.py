from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal, Union

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import DatasetOut, ORMModel


# ---------------------------------------------------------------- profiling
class TopValue(BaseModel):
    value: str
    count: int
    pct: float


class HistogramBin(BaseModel):
    bin_start: float | None
    bin_end: float | None
    count: int


class ColumnProfile(BaseModel):
    name: str
    dtype: str
    non_null_count: int
    null_count: int
    null_pct: float
    unique_count: int
    unique_pct: float
    min: float | str | None = None
    max: float | str | None = None
    mean: float | None = None
    median: float | None = None
    std: float | None = None
    q25: float | None = None
    q75: float | None = None
    top_values: list[TopValue]
    sample_values: list[str]
    histogram: list[HistogramBin]


class DatasetOverview(BaseModel):
    rows: int
    columns: int
    missing_cells: int
    duplicate_rows: int
    completeness_pct: float
    memory_estimate_bytes: int | None = None
    unique_rows: int | None = None
    duplicate_pct: float | None = None
    dtype_distribution: dict[str, int] | None = None


class ProfileOut(BaseModel):
    dataset_id: uuid.UUID
    engine: str
    profiled_at: datetime
    overview: DatasetOverview
    columns: list[ColumnProfile]


class NumericStatistics(BaseModel):
    column: str
    dtype: str
    count: int
    min: float | None
    max: float | None
    mean: float | None
    median: float | None
    std: float | None
    q25: float | None
    q75: float | None


class StatisticsOut(BaseModel):
    dataset_id: uuid.UUID
    numeric_columns: list[NumericStatistics]
    non_numeric_columns: list[str]


# ---------------------------------------------------------------- cleaning
class _Op(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RemoveDuplicates(_Op):
    type: Literal["remove_duplicates"]
    subset: list[str] | None = None
    keep: Literal["first", "last"] = "first"


class RemoveEmptyRows(_Op):
    type: Literal["remove_empty_rows"]


class TrimWhitespace(_Op):
    type: Literal["trim_whitespace"]
    columns: list[str] | None = None


class DropColumns(_Op):
    type: Literal["drop_columns"]
    columns: list[str] = Field(min_length=1)


class RenameColumns(_Op):
    type: Literal["rename_columns"]
    mapping: dict[str, str] = Field(min_length=1)


class NormalizeColumnNames(_Op):
    type: Literal["normalize_column_names"]


class HandleMissing(_Op):
    type: Literal["handle_missing"]
    strategy: Literal["drop_rows", "drop_columns", "mean", "median", "mode", "constant", "ffill", "bfill"]
    columns: list[str] | None = None
    value: str | None = None


class ConvertType(_Op):
    type: Literal["convert_type"]
    column: str
    to: Literal["integer", "float", "string", "boolean", "datetime"]


class FilterRows(_Op):
    type: Literal["filter_rows"]
    column: str
    operator: Literal["eq", "ne", "gt", "gte", "lt", "lte", "contains", "not_contains", "is_missing", "not_missing"]
    value: str | None = None


class ReplaceValues(_Op):
    type: Literal["replace_values"]
    find: str = Field(min_length=1)
    replace: str = ""
    columns: list[str] | None = None
    match: Literal["exact", "contains"] = "exact"


CleaningOperationSpec = Annotated[
    Union[
        RemoveDuplicates, RemoveEmptyRows, TrimWhitespace, DropColumns, RenameColumns,
        NormalizeColumnNames, HandleMissing, ConvertType, FilterRows, ReplaceValues,
    ],
    Field(discriminator="type"),
]  # fmt: skip


class CleanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    operations: list[CleaningOperationSpec] = Field(min_length=1, max_length=50)
    dry_run: bool = False
    output_name: str | None = Field(default=None, max_length=100)


class OperationReport(BaseModel):
    type: str
    description: str
    rows_before: int
    rows_after: int
    rows_removed: int
    columns_before: int
    columns_after: int
    values_changed: int
    details: dict[str, Any]


class CleaningReport(BaseModel):
    operations: list[OperationReport]
    rows_before: int
    rows_after: int
    rows_removed: int
    columns_before: int
    columns_after: int
    values_changed: int


class Snapshot(BaseModel):
    rows: int
    columns: int
    missing_cells: int
    duplicate_rows: int
    completeness_pct: float


class SampleOut(BaseModel):
    columns: list[str]
    rows: list[dict[str, str | None]]


class CleanResponse(BaseModel):
    dry_run: bool
    report: CleaningReport
    before: Snapshot
    after: Snapshot
    sample: SampleOut
    dataset: DatasetOut | None = None
    job_id: uuid.UUID | None = None


class CleaningHistoryItem(ORMModel):
    id: int
    job_id: uuid.UUID
    source_dataset_id: uuid.UUID | None
    result_dataset_id: uuid.UUID | None
    operations: list[dict[str, Any]]
    report: CleaningReport
    rows_before: int
    rows_after: int
    values_changed: int
    created_at: datetime
