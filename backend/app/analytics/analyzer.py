"""Exploratory Data Analysis and statistical analytics on CSV datasets."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy import stats

from app.core.errors import ValidationFailed
from app.services.engine.base import EngineError
from app.services.engine.frame import (
    NUMERIC_DTYPES,
    column_dtype,
    missing_mask,
    read_frame,
    to_float,
)

MAX_BINS = 50
MIN_BINS = 2
MAX_POINTS_LIMIT = 1000
MAX_CROSSTAB_CATS = 12


def _load_df(path: Path) -> tuple[pd.DataFrame, pd.DataFrame, dict[str, str]]:
    try:
        df = read_frame(path)
    except EngineError as exc:
        raise ValidationFailed(str(exc)) from exc
    if len(df) == 0:
        raise ValidationFailed("Dataset has no data rows to analyze.")
    miss = missing_mask(df)
    dtypes = {c: column_dtype(df[c], miss[c]) for c in df.columns}
    return df, miss, dtypes


def _require_col(df: pd.DataFrame, name: str) -> None:
    if name not in df.columns:
        raise ValidationFailed(f"Column not found: '{name}'.")


def _numeric_series(df: pd.DataFrame, miss: pd.DataFrame, col: str) -> pd.Series:
    present = df.loc[~miss[col], col].str.strip()
    return pd.to_numeric(present, errors="coerce").dropna().astype(float)


def _descriptive_numeric(name: str, dtype: str, num: pd.Series, missing_count: int) -> dict[str, Any]:
    if num.empty:
        return {
            "column": name, "dtype": dtype, "count": 0, "missing_count": missing_count,
            "mean": None, "median": None, "std": None, "variance": None,
            "min": None, "max": None, "q25": None, "q75": None, "iqr": None,
            "skewness": None, "kurtosis": None,
        }
    q25 = float(num.quantile(0.25))
    q75 = float(num.quantile(0.75))
    std = to_float(num.std(ddof=1)) if len(num) > 1 else 0.0
    var = to_float(num.var(ddof=1)) if len(num) > 1 else 0.0
    # Avoid scipy precision-loss warnings when values are constant
    if len(num) > 2 and num.nunique() > 1:
        skew = to_float(stats.skew(num.to_numpy(), bias=False))
        kurt = to_float(stats.kurtosis(num.to_numpy(), bias=False)) if len(num) > 3 else None
    else:
        skew, kurt = None, None
    return {
        "column": name,
        "dtype": dtype,
        "count": int(len(num)),
        "missing_count": missing_count,
        "mean": to_float(num.mean()),
        "median": to_float(num.median()),
        "std": std,
        "variance": var,
        "min": to_float(num.min()),
        "max": to_float(num.max()),
        "q25": to_float(q25),
        "q75": to_float(q75),
        "iqr": to_float(q75 - q25),
        "skewness": skew,
        "kurtosis": kurt,
    }


def run_eda_summary(path: Path) -> dict[str, Any]:
    df, miss, dtypes = _load_df(path)
    numeric_stats: list[dict[str, Any]] = []
    categorical_stats: list[dict[str, Any]] = []

    for col in df.columns:
        dtype = dtypes[col]
        null_cnt = int(miss[col].sum())
        if dtype in NUMERIC_DTYPES:
            num = _numeric_series(df, miss, col)
            numeric_stats.append(_descriptive_numeric(col, dtype, num, null_cnt))
        else:
            present = df.loc[~miss[col], col]
            counts = present.value_counts()
            top_val = str(counts.index[0]) if not counts.empty else None
            top_cnt = int(counts.iloc[0]) if not counts.empty else 0
            non_null = len(present)
            categorical_stats.append(
                {
                    "column": col,
                    "dtype": dtype,
                    "count": non_null,
                    "missing_count": null_cnt,
                    "unique_count": int(present.nunique()),
                    "top_value": top_val,
                    "top_count": top_cnt,
                    "top_pct": round(100.0 * top_cnt / non_null, 2) if non_null else 0.0,
                }
            )

    return {
        "analysis_type": "eda_summary",
        "rows": int(len(df)),
        "columns": int(df.shape[1]),
        "numeric_summary": numeric_stats,
        "categorical_summary": categorical_stats,
    }


def run_correlation(path: Path, *, columns: list[str] | None, method: str) -> dict[str, Any]:
    df, miss, dtypes = _load_df(path)
    if columns:
        for c in columns:
            _require_col(df, c)
        non_num = [c for c in columns if dtypes[c] not in NUMERIC_DTYPES]
        if non_num:
            raise ValidationFailed(
                f"Correlation requires numeric columns; non-numeric: {', '.join(non_num)}."
            )
        target_cols = list(dict.fromkeys(columns))
    else:
        target_cols = [c for c in df.columns if dtypes[c] in NUMERIC_DTYPES]

    if len(target_cols) < 2:
        raise ValidationFailed("Correlation analysis requires at least 2 numeric columns.")

    num_df = pd.DataFrame(
        {
            c: pd.to_numeric(df[c].mask(miss[c]).str.strip(), errors="coerce")
            for c in target_cols
        }
    )
    corr = num_df.corr(method=method)
    matrix: list[list[float | None]] = []
    pairs: list[dict[str, Any]] = []

    for i, c1 in enumerate(target_cols):
        row_vals: list[float | None] = []
        for j, c2 in enumerate(target_cols):
            val = to_float(corr.iloc[i, j])
            rounded = round(val, 4) if val is not None else None
            row_vals.append(rounded)
            if j > i and rounded is not None:
                pairs.append({"col_a": c1, "col_b": c2, "correlation": rounded})
        matrix.append(row_vals)

    pairs.sort(key=lambda p: abs(p["correlation"]), reverse=True)
    return {
        "analysis_type": "correlation",
        "method": method,
        "columns": target_cols,
        "matrix": matrix,
        "top_pairs": pairs,
    }


def run_distribution(path: Path, *, column: str, bins: int) -> dict[str, Any]:
    df, miss, dtypes = _load_df(path)
    _require_col(df, column)
    dtype = dtypes[column]
    if dtype == "empty":
        raise ValidationFailed(f"Column '{column}' contains only missing values.")

    bins = max(MIN_BINS, min(MAX_BINS, bins))
    null_cnt = int(miss[column].sum())

    if dtype in NUMERIC_DTYPES:
        num = _numeric_series(df, miss, column)
        desc = _descriptive_numeric(column, dtype, num, null_cnt)
        arr = num.to_numpy(dtype=float)
        actual_bins = max(1, min(bins, int(num.nunique())))
        counts_h, edges = np.histogram(arr, bins=actual_bins)
        histogram = [
            {"bin_start": to_float(edges[i]), "bin_end": to_float(edges[i + 1]), "count": int(counts_h[i])}
            for i in range(len(counts_h))
        ]
        q25, q75 = desc["q25"], desc["q75"]
        iqr = desc["iqr"] or 0.0
        low_fence = q25 - 1.5 * iqr
        high_fence = q75 + 1.5 * iqr
        non_outliers = num[(num >= low_fence) & (num <= high_fence)]
        boxplot = {
            "min": desc["min"],
            "whisker_low": to_float(non_outliers.min()) if not non_outliers.empty else desc["min"],
            "q25": q25,
            "median": desc["median"],
            "q75": q75,
            "whisker_high": to_float(non_outliers.max()) if not non_outliers.empty else desc["max"],
            "max": desc["max"],
            "outlier_count": int(((num < low_fence) | (num > high_fence)).sum()),
        }
        return {
            "analysis_type": "distribution",
            "column": column,
            "dtype": dtype,
            "is_numeric": True,
            "summary": desc,
            "boxplot": boxplot,
            "histogram": histogram,
            "frequencies": [],
        }

    present = df.loc[~miss[column], column].str.strip()
    counts = present.value_counts()
    top = counts.sort_index().sort_values(ascending=False, kind="stable").head(20)
    non_null = len(present)
    return {
        "analysis_type": "distribution",
        "column": column,
        "dtype": dtype,
        "is_numeric": False,
        "summary": {
            "column": column,
            "dtype": dtype,
            "count": non_null,
            "missing_count": null_cnt,
            "unique_count": int(present.nunique()),
        },
        "boxplot": None,
        "histogram": [],
        "frequencies": [
            {"value": str(v), "count": int(c), "pct": round(100.0 * int(c) / non_null, 2)}
            for v, c in top.items()
        ],
    }


def run_outliers(path: Path, *, column: str, method: str, threshold: float | None) -> dict[str, Any]:
    df, miss, dtypes = _load_df(path)
    _require_col(df, column)
    if dtypes[column] not in NUMERIC_DTYPES:
        raise ValidationFailed(f"Outlier detection requires a numeric column ('{column}' is {dtypes[column]}).")

    eff_threshold = threshold if threshold is not None else (1.5 if method == "iqr" else 3.0)
    if eff_threshold <= 0:
        raise ValidationFailed("Outlier threshold must be greater than 0.")

    raw_num = pd.to_numeric(df[column].mask(miss[column]).str.strip(), errors="coerce")
    valid = raw_num.dropna().astype(float)
    if len(valid) < 3:
        raise ValidationFailed(f"Column '{column}' needs at least 3 numeric values for outlier detection.")

    if method == "iqr":
        q25 = float(valid.quantile(0.25))
        q75 = float(valid.quantile(0.75))
        iqr = q75 - q25
        lower = q25 - eff_threshold * iqr
        upper = q75 + eff_threshold * iqr
        mask = (valid < lower) | (valid > upper)
    elif method == "zscore":
        mean = float(valid.mean())
        std = float(valid.std(ddof=1))
        if std == 0 or not math.isfinite(std):
            lower = upper = mean
            mask = pd.Series(False, index=valid.index)
        else:
            lower = mean - eff_threshold * std
            upper = mean + eff_threshold * std
            mask = ((valid - mean).abs() / std) > eff_threshold
    else:
        raise ValidationFailed(f"Unknown outlier method: {method}.")

    flagged = valid[mask]
    samples = [
        {"row_index": int(idx) + 1, "value": to_float(val)}
        for idx, val in flagged.head(50).items()
    ]
    return {
        "analysis_type": "outliers",
        "column": column,
        "dtype": dtypes[column],
        "method": method,
        "threshold": eff_threshold,
        "total_valid": int(len(valid)),
        "outlier_count": int(len(flagged)),
        "outlier_pct": round(100.0 * len(flagged) / len(valid), 2),
        "lower_bound": to_float(lower),
        "upper_bound": to_float(upper),
        "min": to_float(valid.min()),
        "max": to_float(valid.max()),
        "sample_outliers": samples,
    }


def run_groupby(
    path: Path, *, group_by: str, target: str | None, agg: str, limit: int
) -> dict[str, Any]:
    df, miss, dtypes = _load_df(path)
    _require_col(df, group_by)
    if agg != "count":
        if not target:
            raise ValidationFailed(f"Aggregation '{agg}' requires a target numeric column.")
        _require_col(df, target)
        if dtypes[target] not in NUMERIC_DTYPES:
            raise ValidationFailed(
                f"Aggregation '{agg}' requires a numeric target column ('{target}' is {dtypes[target]})."
            )
    elif target:
        _require_col(df, target)

    limit = max(1, min(100, limit))
    group_labels = df[group_by].where(~miss[group_by], "(missing)").str.strip()
    work = pd.DataFrame({"group": group_labels})

    if agg == "count":
        if target:
            work["val"] = ~miss[target]
            grouped = work.groupby("group", sort=False)["val"].agg(count="size", value="sum")
        else:
            grouped = work.groupby("group", sort=False).size().to_frame("count")
            grouped["value"] = grouped["count"]
    else:
        work["val"] = pd.to_numeric(df[target].mask(miss[target]).str.strip(), errors="coerce")
        grouped = work.groupby("group", sort=False)["val"].agg(count="count", value=agg)

    grouped = grouped.dropna(subset=["value"]).sort_values(by="value", ascending=False).head(limit)
    rows = [
        {"group": str(idx), "count": int(row["count"]), "value": to_float(row["value"])}
        for idx, row in grouped.iterrows()
    ]
    return {
        "analysis_type": "groupby",
        "group_by": group_by,
        "target": target,
        "agg": agg,
        "total_groups": int(group_labels.nunique()),
        "groups": rows,
    }


def run_relationship(
    path: Path, *, x_column: str, y_column: str, max_points: int
) -> dict[str, Any]:
    df, miss, dtypes = _load_df(path)
    _require_col(df, x_column)
    _require_col(df, y_column)
    if x_column == y_column:
        raise ValidationFailed("Please select two different columns for cross-column analysis.")

    max_points = max(10, min(MAX_POINTS_LIMIT, max_points))
    x_type, y_type = dtypes[x_column], dtypes[y_column]
    if x_type == "empty" or y_type == "empty":
        raise ValidationFailed("Cannot analyze an empty column.")

    both_present = (~miss[x_column]) & (~miss[y_column])
    sub = df.loc[both_present, [x_column, y_column]].copy()
    if sub.empty:
        raise ValidationFailed("Selected columns have no rows where both values are present.")

    # 1. Numeric x Numeric -> Scatter + regression
    if x_type in NUMERIC_DTYPES and y_type in NUMERIC_DTYPES:
        x_num = pd.to_numeric(sub[x_column].str.strip(), errors="coerce")
        y_num = pd.to_numeric(sub[y_column].str.strip(), errors="coerce")
        valid = pd.DataFrame({"x": x_num, "y": y_num}).dropna()
        if valid.empty:
            raise ValidationFailed("No valid numeric pairs found.")
        pearson_r = slope = intercept = None
        if len(valid) >= 2 and valid["x"].nunique() > 1 and valid["y"].nunique() > 1:
            res = stats.linregress(valid["x"].to_numpy(), valid["y"].to_numpy())
            pearson_r = to_float(res.rvalue)
            slope = to_float(res.slope)
            intercept = to_float(res.intercept)
        sampled = _even_sample(valid, max_points)
        points = [{"x": to_float(r.x), "y": to_float(r.y)} for r in sampled.itertuples(index=False)]
        return {
            "analysis_type": "relationship",
            "mode": "scatter",
            "x_column": x_column,
            "y_column": y_column,
            "x_dtype": x_type,
            "y_dtype": y_type,
            "pair_count": int(len(valid)),
            "pearson_r": round(pearson_r, 4) if pearson_r is not None else None,
            "slope": round(slope, 6) if slope is not None else None,
            "intercept": round(intercept, 6) if intercept is not None else None,
            "points": points,
            "grouped": [],
            "crosstab": None,
        }

    # 2. Datetime x Numeric -> Trend line
    if x_type == "datetime" and y_type in NUMERIC_DTYPES:
        dt = pd.to_datetime(sub[x_column].str.strip(), errors="coerce", format="mixed")
        y_num = pd.to_numeric(sub[y_column].str.strip(), errors="coerce")
        valid = pd.DataFrame({"dt": dt, "label": sub[x_column].str.strip(), "y": y_num}).dropna()
        valid = valid.sort_values("dt")
        sampled = _even_sample(valid, max_points)
        points = [{"x": r.label, "y": to_float(r.y)} for r in sampled.itertuples(index=False)]
        return {
            "analysis_type": "relationship",
            "mode": "trend",
            "x_column": x_column,
            "y_column": y_column,
            "x_dtype": x_type,
            "y_dtype": y_type,
            "pair_count": int(len(valid)),
            "pearson_r": None,
            "slope": None,
            "intercept": None,
            "points": points,
            "grouped": [],
            "crosstab": None,
        }

    # 3. Categorical/Boolean x Numeric (either direction) -> Grouped numeric stats
    if (x_type not in NUMERIC_DTYPES and y_type in NUMERIC_DTYPES) or (
        x_type in NUMERIC_DTYPES and y_type not in NUMERIC_DTYPES
    ):
        cat_col, num_col = (x_column, y_column) if y_type in NUMERIC_DTYPES else (y_column, x_column)
        cats = sub[cat_col].str.strip()
        nums = pd.to_numeric(sub[num_col].str.strip(), errors="coerce")
        valid = pd.DataFrame({"cat": cats, "num": nums}).dropna()
        agg_df = (
            valid.groupby("cat", sort=False)["num"]
            .agg(count="count", mean="mean", median="median", min="min", max="max")
            .sort_values("mean", ascending=False)
            .head(20)
        )
        grouped = [
            {
                "category": str(idx),
                "count": int(row["count"]),
                "mean": to_float(row["mean"]),
                "median": to_float(row["median"]),
                "min": to_float(row["min"]),
                "max": to_float(row["max"]),
            }
            for idx, row in agg_df.iterrows()
        ]
        return {
            "analysis_type": "relationship",
            "mode": "grouped_numeric",
            "x_column": cat_col,
            "y_column": num_col,
            "x_dtype": dtypes[cat_col],
            "y_dtype": dtypes[num_col],
            "pair_count": int(len(valid)),
            "pearson_r": None,
            "slope": None,
            "intercept": None,
            "points": [],
            "grouped": grouped,
            "crosstab": None,
        }

    # 4. Categorical x Categorical -> Cross-tabulation
    x_s = sub[x_column].str.strip()
    y_s = sub[y_column].str.strip()
    top_x = list(x_s.value_counts().head(MAX_CROSSTAB_CATS).index)
    top_y = list(y_s.value_counts().head(MAX_CROSSTAB_CATS).index)
    filtered = pd.DataFrame({"x": x_s, "y": y_s})
    filtered = filtered[filtered["x"].isin(top_x) & filtered["y"].isin(top_y)]
    ct = pd.crosstab(filtered["x"], filtered["y"]).reindex(index=top_x, columns=top_y, fill_value=0)
    return {
        "analysis_type": "relationship",
        "mode": "crosstab",
        "x_column": x_column,
        "y_column": y_column,
        "x_dtype": x_type,
        "y_dtype": y_type,
        "pair_count": int(len(sub)),
        "pearson_r": None,
        "slope": None,
        "intercept": None,
        "points": [],
        "grouped": [],
        "crosstab": {
            "row_labels": [str(v) for v in ct.index],
            "col_labels": [str(v) for v in ct.columns],
            "counts": [[int(v) for v in row] for row in ct.to_numpy()],
        },
    }


def _even_sample(df: pd.DataFrame, max_points: int) -> pd.DataFrame:
    if len(df) <= max_points:
        return df
    indices = np.linspace(0, len(df) - 1, max_points, dtype=int)
    return df.iloc[indices]
