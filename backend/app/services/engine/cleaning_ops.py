"""Cleaning operations on a string DataFrame.

Every handler: (df, params) -> (new_df, values_changed, details). They never mutate `df`.
Rows removed / columns removed are derived by the caller from the shapes.
"""

from __future__ import annotations

import re
from typing import Any, Callable

import numpy as np
import pandas as pd

from app.services.engine.base import InvalidOperationError
from app.services.engine.frame import (
    NUMERIC_DTYPES,
    column_dtype,
    series_missing,
)

Handler = Callable[[pd.DataFrame, dict[str, Any]], tuple[pd.DataFrame, int, dict[str, Any]]]


def _require_columns(df: pd.DataFrame, cols: list[str]) -> None:
    unknown = [c for c in cols if c not in df.columns]
    if unknown:
        raise InvalidOperationError(f"Column(s) not found: {', '.join(unknown)}.")


def _targets(df: pd.DataFrame, cols: list[str] | None) -> list[str]:
    if cols is None:
        return list(df.columns)
    _require_columns(df, cols)
    return list(cols)


def _fmt_number(v: float, integer_like: bool) -> str:
    if integer_like and float(v).is_integer():
        return str(int(v))
    return format(float(v), ".10g")


# --------------------------------------------------------------------------- handlers
def trim_whitespace(df, p):
    out, changed = df.copy(), 0
    for c in _targets(df, p.get("columns")):
        new = out[c].str.strip()
        changed += int((new != out[c]).sum())
        out[c] = new
    return out, changed, {}


def remove_empty_rows(df, p):
    all_missing = df.apply(series_missing).all(axis=1)
    return df.loc[~all_missing].reset_index(drop=True), 0, {}


def remove_duplicates(df, p):
    subset = p.get("subset")
    if subset is not None:
        _require_columns(df, subset)
    out = df.drop_duplicates(subset=subset, keep=p.get("keep", "first")).reset_index(drop=True)
    return out, 0, {"subset": subset, "keep": p.get("keep", "first")}


def drop_columns(df, p):
    cols = p["columns"]
    _require_columns(df, cols)
    out = df.drop(columns=cols)
    if out.shape[1] == 0:
        raise InvalidOperationError("Cannot drop every column.")
    return out, 0, {"dropped": cols}


def rename_columns(df, p):
    mapping: dict[str, str] = p["mapping"]
    _require_columns(df, list(mapping))
    new_names = [mapping.get(c, c) for c in df.columns]
    if any(not n.strip() for n in new_names):
        raise InvalidOperationError("Column names cannot be empty.")
    if len(set(new_names)) != len(new_names):
        raise InvalidOperationError("Renaming would create duplicate column names.")
    out = df.copy()
    out.columns = new_names
    return out, len(mapping), {"mapping": mapping}


def slugify_name(name: str) -> str:
    s = re.sub(r"[^0-9a-zA-Z]+", "_", name.strip().lower()).strip("_")
    if not s:
        s = "column"
    if s[0].isdigit():
        s = f"col_{s}"
    return s


def normalize_column_names(df, p):
    seen: dict[str, int] = {}
    new_names: list[str] = []
    for c in df.columns:
        base = slugify_name(c)
        n = seen.get(base, 0) + 1
        seen[base] = n
        new_names.append(base if n == 1 else f"{base}_{n}")
    changed = sum(1 for a, b in zip(df.columns, new_names, strict=True) if a != b)
    out = df.copy()
    out.columns = new_names
    return out, changed, {"mapping": dict(zip(df.columns, new_names, strict=True))}


def handle_missing(df, p):
    strategy = p["strategy"]
    miss = df.apply(series_missing)
    explicit = p.get("columns")
    cols = _targets(df, explicit)

    if strategy == "drop_rows":
        out = df.loc[~miss[cols].any(axis=1)].reset_index(drop=True)
        return out, 0, {"columns": cols}

    if strategy == "drop_columns":
        to_drop = [c for c in cols if miss[c].any()]
        out = df.drop(columns=to_drop)
        if out.shape[1] == 0:
            raise InvalidOperationError("Dropping columns with missing values would remove every column.")
        return out, 0, {"dropped": to_drop}

    out = df.copy()
    changed = 0
    skipped: list[str] = []

    if strategy in ("mean", "median"):
        dtypes = {c: column_dtype(df[c], miss[c]) for c in cols}
        if explicit is not None:
            bad = [c for c in cols if dtypes[c] not in NUMERIC_DTYPES]
            if bad:
                raise InvalidOperationError(
                    f"Strategy '{strategy}' needs numeric columns; not numeric: {', '.join(bad)}."
                )
        for c in cols:
            if dtypes[c] not in NUMERIC_DTYPES:
                continue
            if not miss[c].any():
                continue
            num = pd.to_numeric(df.loc[~miss[c], c].str.strip(), errors="coerce").dropna()
            fill = num.mean() if strategy == "mean" else num.median()
            out.loc[miss[c], c] = _fmt_number(fill, dtypes[c] == "integer" and strategy == "median")
            changed += int(miss[c].sum())
        return out, changed, {"columns": [c for c in cols if dtypes[c] in NUMERIC_DTYPES]}

    if strategy == "mode":
        for c in cols:
            if not miss[c].any():
                continue
            present = df.loc[~miss[c], c]
            if present.empty:
                skipped.append(c)
                continue
            counts = present.value_counts()
            top = counts[counts == counts.max()].index.sort_values()[0]
            out.loc[miss[c], c] = top
            changed += int(miss[c].sum())
        return out, changed, {"columns": cols, "skipped_all_missing": skipped}

    if strategy == "constant":
        value = p.get("value")
        if value is None:
            raise InvalidOperationError("Strategy 'constant' requires a value.")
        for c in cols:
            out.loc[miss[c], c] = value
            changed += int(miss[c].sum())
        return out, changed, {"columns": cols, "value": value}

    if strategy in ("ffill", "bfill"):
        for c in cols:
            s = df[c].mask(miss[c])
            filled = s.ffill() if strategy == "ffill" else s.bfill()
            target = miss[c] & filled.notna()
            out.loc[target, c] = filled[target]
            changed += int(target.sum())
        return out, changed, {"columns": cols}

    raise InvalidOperationError(f"Unknown missing-value strategy: {strategy}.")


_BOOL_MAP = {
    "true": "true", "t": "true", "yes": "true", "y": "true", "1": "true",
    "false": "false", "f": "false", "no": "false", "n": "false", "0": "false",
}  # fmt: skip


def convert_type(df, p):
    col, to = p["column"], p["to"]
    _require_columns(df, [col])
    s = df[col]
    miss = series_missing(s)
    vals = s.where(~miss).str.strip()
    result = s.copy()
    invalid = pd.Series(False, index=s.index)

    if to == "string":
        return df.copy(), 0, {"column": col, "to": to, "invalid_values": 0}

    if to in ("integer", "float"):
        num = pd.to_numeric(vals, errors="coerce")
        if to == "integer":
            ok = num.notna() & np.isfinite(num) & (num == np.floor(num))
            conv = num.where(ok).map(lambda v: str(int(v)) if pd.notna(v) else v)
        else:
            ok = num.notna() & np.isfinite(num)
            conv = num.where(ok).map(lambda v: repr(float(v)) if pd.notna(v) else v)
    elif to == "boolean":
        conv = vals.str.lower().map(_BOOL_MAP)
        ok = conv.notna()
    elif to == "datetime":
        dt = pd.to_datetime(vals, errors="coerce", format="mixed")
        ok = dt.notna()
        has_time = ok & ((dt.dt.hour != 0) | (dt.dt.minute != 0) | (dt.dt.second != 0))
        fmt_date = dt.dt.strftime("%Y-%m-%d")
        fmt_full = dt.dt.strftime("%Y-%m-%d %H:%M:%S")
        conv = fmt_date.where(~has_time, fmt_full)
    else:
        raise InvalidOperationError(f"Unknown target type: {to}.")

    invalid = ~miss & ~ok
    result = s.copy()
    result[ok] = conv[ok]
    result[invalid] = ""
    out = df.copy()
    out[col] = result
    changed = int(((result != s) & ~miss & ok).sum())
    return out, changed, {"column": col, "to": to, "invalid_values": int(invalid.sum())}


def filter_rows(df, p):
    col, op, value = p["column"], p["operator"], p.get("value")
    _require_columns(df, [col])
    s = df[col]
    miss = series_missing(s)

    if op == "is_missing":
        keep = miss
    elif op == "not_missing":
        keep = ~miss
    else:
        if value is None:
            raise InvalidOperationError(f"Operator '{op}' requires a value.")
        present = ~miss
        stripped = s.str.strip()
        if op == "contains":
            keep = present & s.str.contains(value, case=False, regex=False)
        elif op == "not_contains":
            keep = present & ~s.str.contains(value, case=False, regex=False)
        else:
            numeric_col = column_dtype(s, miss) in NUMERIC_DTYPES
            try:
                num_value = float(value)
            except ValueError:
                num_value = None
            if numeric_col and num_value is not None:
                left = pd.to_numeric(stripped, errors="coerce")
                right = num_value
            else:
                if op in ("gt", "gte", "lt", "lte") and not numeric_col:
                    raise InvalidOperationError(
                        f"Operator '{op}' needs a numeric column and a numeric value."
                    )
                left, right = stripped, value.strip()
            cmp = {
                "eq": left == right, "ne": left != right,
                "gt": left > right, "gte": left >= right,
                "lt": left < right, "lte": left <= right,
            }  # fmt: skip
            if op not in cmp:
                raise InvalidOperationError(f"Unknown operator: {op}.")
            keep = present & cmp[op]
    return df.loc[keep].reset_index(drop=True), 0, {"column": col, "operator": op, "value": value}


def replace_values(df, p):
    find, repl, match = p["find"], p.get("replace", ""), p.get("match", "exact")
    out, changed = df.copy(), 0
    for c in _targets(df, p.get("columns")):
        if match == "exact":
            hit = out[c] == find
            out.loc[hit, c] = repl
            changed += int(hit.sum())
        else:
            hit = out[c].str.contains(find, regex=False)
            new = out[c].str.replace(find, repl, regex=False)
            changed += int(hit.sum())
            out[c] = new
    return out, changed, {"find": find, "replace": repl, "match": match}


HANDLERS: dict[str, Handler] = {
    "trim_whitespace": trim_whitespace,
    "remove_empty_rows": remove_empty_rows,
    "remove_duplicates": remove_duplicates,
    "drop_columns": drop_columns,
    "rename_columns": rename_columns,
    "normalize_column_names": normalize_column_names,
    "handle_missing": handle_missing,
    "convert_type": convert_type,
    "filter_rows": filter_rows,
    "replace_values": replace_values,
}

DESCRIPTIONS = {
    "trim_whitespace": "Trim leading/trailing whitespace",
    "remove_empty_rows": "Remove rows where every cell is missing",
    "remove_duplicates": "Remove duplicate rows",
    "drop_columns": "Drop columns",
    "rename_columns": "Rename columns",
    "normalize_column_names": "Normalize column names to snake_case",
    "handle_missing": "Handle missing values",
    "convert_type": "Convert column type",
    "filter_rows": "Keep only rows matching a condition",
    "replace_values": "Replace values",
}


def apply_operations(df: pd.DataFrame, operations: list[dict[str, Any]]):
    """Apply operations in order. Returns (final_df, per-operation reports)."""
    reports: list[dict[str, Any]] = []
    current = df
    for op in operations:
        kind = op.get("type")
        handler = HANDLERS.get(kind)
        if handler is None:
            raise InvalidOperationError(f"Unknown cleaning operation: {kind}.")
        rows_before, cols_before = current.shape
        current, changed, details = handler(current, op)
        reports.append(
            {
                "type": kind,
                "description": DESCRIPTIONS[kind],
                "rows_before": rows_before,
                "rows_after": current.shape[0],
                "rows_removed": rows_before - current.shape[0],
                "columns_before": cols_before,
                "columns_after": current.shape[1],
                "values_changed": changed,
                "details": details,
            }
        )
    return current, reports
