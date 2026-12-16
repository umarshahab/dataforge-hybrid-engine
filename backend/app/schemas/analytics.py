from __future__ import annotations

import uuid
from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field


class _Req(BaseModel):
    model_config = ConfigDict(extra="forbid")


class EdaSummaryRequest(_Req):
    analysis_type: Literal["eda_summary"] = "eda_summary"


class CorrelationRequest(_Req):
    analysis_type: Literal["correlation"]
    columns: list[str] | None = None
    method: Literal["pearson", "spearman"] = "pearson"


class DistributionRequest(_Req):
    analysis_type: Literal["distribution"]
    column: str
    bins: int = Field(default=10, ge=2, le=50)


class OutliersRequest(_Req):
    analysis_type: Literal["outliers"]
    column: str
    method: Literal["iqr", "zscore"] = "iqr"
    threshold: float | None = Field(default=None, gt=0, le=100)


class GroupByRequest(_Req):
    analysis_type: Literal["groupby"]
    group_by: str
    target: str | None = None
    agg: Literal["count", "sum", "mean", "median", "min", "max"] = "count"
    limit: int = Field(default=20, ge=1, le=100)


class RelationshipRequest(_Req):
    analysis_type: Literal["relationship"]
    x_column: str
    y_column: str
    max_points: int = Field(default=300, ge=10, le=1000)


AnalyticsRequest = Annotated[
    Union[
        EdaSummaryRequest,
        CorrelationRequest,
        DistributionRequest,
        OutliersRequest,
        GroupByRequest,
        RelationshipRequest,
    ],
    Field(discriminator="analysis_type"),
]


class NumericEdaItem(BaseModel):
    column: str
    dtype: str
    count: int
    missing_count: int
    mean: float | None
    median: float | None
    std: float | None
    variance: float | None
    min: float | None
    max: float | None
    q25: float | None
    q75: float | None
    iqr: float | None
    skewness: float | None
    kurtosis: float | None


class CategoricalEdaItem(BaseModel):
    column: str
    dtype: str
    count: int
    missing_count: int
    unique_count: int
    top_value: str | None
    top_count: int
    top_pct: float


class CorrelationPair(BaseModel):
    col_a: str
    col_b: str
    correlation: float


class HistogramBinOut(BaseModel):
    bin_start: float | None
    bin_end: float | None
    count: int


class FrequencyOut(BaseModel):
    value: str
    count: int
    pct: float


class BoxPlotOut(BaseModel):
    min: float | None
    whisker_low: float | None
    q25: float | None
    median: float | None
    q75: float | None
    whisker_high: float | None
    max: float | None
    outlier_count: int


class OutlierSampleOut(BaseModel):
    row_index: int
    value: float | None


class GroupByRowOut(BaseModel):
    group: str
    count: int
    value: float | None


class RelationshipPointOut(BaseModel):
    x: float | str | None
    y: float | None


class RelationshipGroupOut(BaseModel):
    category: str
    count: int
    mean: float | None
    median: float | None
    min: float | None
    max: float | None


class CrosstabOut(BaseModel):
    row_labels: list[str]
    col_labels: list[str]
    counts: list[list[int]]


class EdaSummaryOut(BaseModel):
    analysis_type: Literal["eda_summary"]
    dataset_id: uuid.UUID
    job_id: uuid.UUID
    rows: int
    columns: int
    numeric_summary: list[NumericEdaItem]
    categorical_summary: list[CategoricalEdaItem]


class CorrelationOut(BaseModel):
    analysis_type: Literal["correlation"]
    dataset_id: uuid.UUID
    job_id: uuid.UUID
    method: str
    columns: list[str]
    matrix: list[list[float | None]]
    top_pairs: list[CorrelationPair]


class DistributionOut(BaseModel):
    analysis_type: Literal["distribution"]
    dataset_id: uuid.UUID
    job_id: uuid.UUID
    column: str
    dtype: str
    is_numeric: bool
    summary: dict
    boxplot: BoxPlotOut | None
    histogram: list[HistogramBinOut]
    frequencies: list[FrequencyOut]


class OutliersOut(BaseModel):
    analysis_type: Literal["outliers"]
    dataset_id: uuid.UUID
    job_id: uuid.UUID
    column: str
    dtype: str
    method: str
    threshold: float
    total_valid: int
    outlier_count: int
    outlier_pct: float
    lower_bound: float | None
    upper_bound: float | None
    min: float | None
    max: float | None
    sample_outliers: list[OutlierSampleOut]


class GroupByOut(BaseModel):
    analysis_type: Literal["groupby"]
    dataset_id: uuid.UUID
    job_id: uuid.UUID
    group_by: str
    target: str | None
    agg: str
    total_groups: int
    groups: list[GroupByRowOut]


class RelationshipOut(BaseModel):
    analysis_type: Literal["relationship"]
    dataset_id: uuid.UUID
    job_id: uuid.UUID
    mode: Literal["scatter", "trend", "grouped_numeric", "crosstab"]
    x_column: str
    y_column: str
    x_dtype: str
    y_dtype: str
    pair_count: int
    pearson_r: float | None
    slope: float | None
    intercept: float | None
    points: list[RelationshipPointOut]
    grouped: list[RelationshipGroupOut]
    crosstab: CrosstabOut | None


AnalyticsResponse = Annotated[
    Union[
        EdaSummaryOut,
        CorrelationOut,
        DistributionOut,
        OutliersOut,
        GroupByOut,
        RelationshipOut,
    ],
    Field(discriminator="analysis_type"),
]
