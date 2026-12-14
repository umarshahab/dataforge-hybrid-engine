"""Reference DataEngine implemented with pandas/numpy.

Purpose: (1) lets the whole platform run while the Rust extension cannot be built,
(2) acts as the oracle for Rust parity tests and the baseline for benchmarks.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.services.engine.base import (
    CleanResult,
    EmptyDatasetError,
    InspectResult,
    InvalidOperationError,
    PreviewQuery,
)
from app.services.engine.cleaning_ops import apply_operations
from app.services.engine.frame import (
    NUMERIC_DTYPES,
    column_dtype,
    missing_mask,
    overview,
    read_frame,
    to_float,
)

TOP_N = 10
SAMPLE_N = 5
HIST_BINS = 10
CLEAN_SAMPLE_ROWS = 20


class PandasEngine:
    name = "pandas-reference"

    # ------------------------------------------------------------------ inspect
    def inspect(self, path: Path) -> InspectResult:
        df = read_frame(path)
        if len(df) == 0:
            raise EmptyDatasetError("The file has a header but no data rows.")
        miss = missing_mask(df)
        dtypes = [column_dtype(df[c], miss[c]) for c in df.columns]
        return InspectResult(rows=len(df), columns=df.shape[1], headers=list(df.columns), dtypes=dtypes)

    # ------------------------------------------------------------------ profile
    def profile(self, path: Path) -> dict[str, Any]:
        df = read_frame(path)
        if len(df) == 0:
            raise EmptyDatasetError("The file has a header but no data rows.")
        miss = missing_mask(df)
        n = len(df)
        columns = [self._profile_column(df[c], miss[c], n) for c in df.columns]
        ov = overview(df)
        dtype_dist: dict[str, int] = {}
        for c in columns:
            dtype_dist[c["dtype"]] = dtype_dist.get(c["dtype"], 0) + 1
        ov.update(
            {
                "memory_estimate_bytes": int(df.memory_usage(deep=True).sum()),
                "unique_rows": n - ov["duplicate_rows"],
                "duplicate_pct": round(100.0 * ov["duplicate_rows"] / n, 2),
                "dtype_distribution": dtype_dist,
            }
        )
        return {"overview": ov, "columns": columns}

    @staticmethod
    def _profile_column(s: pd.Series, m: pd.Series, n: int) -> dict[str, Any]:
        present = s[~m]
        stripped = present.str.strip()
        dtype = column_dtype(s, m)
        null_count = int(m.sum())
        non_null = n - null_count
        unique = int(present.nunique())
        counts = present.value_counts()
        top = counts.sort_index().sort_values(ascending=False, kind="stable").head(TOP_N)
        out: dict[str, Any] = {
            "name": s.name,
            "dtype": dtype,
            "non_null_count": non_null,
            "null_count": null_count,
            "null_pct": round(100.0 * null_count / n, 2),
            "unique_count": unique,
            "unique_pct": round(100.0 * unique / non_null, 2) if non_null else 0.0,
            "min": None, "max": None, "mean": None, "median": None, "std": None,
            "q25": None, "q75": None,
            "top_values": [
                {"value": str(v), "count": int(c), "pct": round(100.0 * int(c) / non_null, 2)}
                for v, c in top.items()
            ],
            "sample_values": [str(v) for v in present.drop_duplicates().head(SAMPLE_N)],
            "histogram": [],
        }  # fmt: skip
        if dtype in NUMERIC_DTYPES:
            num = pd.to_numeric(stripped, errors="coerce").dropna()
            if not num.empty:
                out.update(
                    min=to_float(num.min()), max=to_float(num.max()), mean=to_float(num.mean()),
                    median=to_float(num.median()), std=to_float(num.std(ddof=1)),
                    q25=to_float(num.quantile(0.25)), q75=to_float(num.quantile(0.75)),
                )  # fmt: skip
                bins = max(1, min(HIST_BINS, int(num.nunique())))
                counts_h, edges = np.histogram(num.to_numpy(dtype=float), bins=bins)
                out["histogram"] = [
                    {"bin_start": to_float(edges[i]), "bin_end": to_float(edges[i + 1]), "count": int(counts_h[i])}
                    for i in range(len(counts_h))
                ]
        elif dtype == "datetime" and not stripped.empty:
            dt = pd.to_datetime(stripped, errors="coerce", format="mixed").dropna()
            if not dt.empty:
                out["min"], out["max"] = str(dt.min()), str(dt.max())
        return out

    # ------------------------------------------------------------------ preview
    def preview(self, path: Path, query: PreviewQuery) -> dict[str, Any]:
        df = read_frame(path)
        miss = missing_mask(df)
        dtypes = {c: column_dtype(df[c], miss[c]) for c in df.columns}

        selected = list(df.columns) if not query.columns else query.columns
        unknown = [c for c in selected if c not in df.columns]
        if unknown:
            raise InvalidOperationError(f"Column(s) not found: {', '.join(unknown)}.")

        keep = pd.Series(True, index=df.index)
        if query.filter_column is not None:
            if query.filter_column not in df.columns:
                raise InvalidOperationError(f"Column not found: {query.filter_column}.")
            if query.filter_value:
                keep &= df[query.filter_column].str.contains(query.filter_value, case=False, regex=False)
        if query.search:
            hit = df.apply(lambda s: s.str.contains(query.search, case=False, regex=False)).any(axis=1)
            keep &= hit
        view = df.loc[keep]

        if query.sort_by is not None:
            if query.sort_by not in df.columns:
                raise InvalidOperationError(f"Column not found: {query.sort_by}.")
            col = view[query.sort_by]
            if dtypes[query.sort_by] in NUMERIC_DTYPES:
                key = pd.to_numeric(col.str.strip(), errors="coerce")
            else:
                key = col.str.lower()
            order = key.sort_values(ascending=not query.sort_desc, na_position="last", kind="stable").index
            view = view.loc[order]

        total = len(view)
        page = view.iloc[query.offset : query.offset + query.limit]
        page_miss = miss.loc[page.index]
        rows = []
        for idx in page.index:
            rows.append(
                {c: (None if page_miss.at[idx, c] else page.at[idx, c]) for c in selected}
            )
        return {
            "columns": [{"name": c, "dtype": dtypes[c]} for c in selected],
            "rows": rows,
            "total_rows": total,
        }

    # ------------------------------------------------------------------ clean
    def clean(self, src: Path, dst: Path | None, operations: list[dict[str, Any]]) -> CleanResult:
        df = read_frame(src)
        before = overview(df)
        out, op_reports = apply_operations(df, operations)
        if len(out) == 0:
            raise InvalidOperationError("The operations would remove every row; nothing to save.")
        after = overview(out)
        report = {
            "operations": op_reports,
            "rows_before": before["rows"],
            "rows_after": after["rows"],
            "rows_removed": before["rows"] - after["rows"],
            "columns_before": before["columns"],
            "columns_after": after["columns"],
            "values_changed": sum(r["values_changed"] for r in op_reports),
        }
        sample_df = out.head(CLEAN_SAMPLE_ROWS)
        sample_miss = missing_mask(sample_df)
        sample = {
            "columns": list(out.columns),
            "rows": [
                {c: (None if sample_miss.at[i, c] else sample_df.at[i, c]) for c in out.columns}
                for i in sample_df.index
            ],
        }
        if dst is not None:
            out.to_csv(dst, index=False, encoding="utf-8", lineterminator="\n")
        return CleanResult(
            report=report, rows_out=len(out), columns_out=out.shape[1], before=before, after=after, sample=sample
        )
