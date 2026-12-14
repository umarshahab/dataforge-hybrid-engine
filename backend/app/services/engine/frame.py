"""Shared dataframe helpers: loading, missing-value detection, type inference.

Design: every cell is loaded as a *string* (no implicit pandas coercion). Types are inferred
explicitly with the rules below, so behaviour is predictable and documentable.

Missing tokens (case-insensitive, after trimming): "", "na", "n/a", "nan", "null".
Type rules on non-missing, trimmed values (first match wins):
  empty    -> no non-missing values
  boolean  -> all in {true, false}
  string   -> any numeric-looking value with leading zeros (e.g. zip codes "00123")
  integer  -> all match [+-]?digits
  float    -> all match decimal / scientific notation
  datetime -> all match ISO-8601 (YYYY-MM-DD, optional HH:MM[:SS[.f]])
  string   -> otherwise
Limitations: non-ISO dates stay "string"; the whole file is read in memory.
"""

from __future__ import annotations

import csv
import math
from pathlib import Path
from typing import Any

import pandas as pd

from app.services.engine.base import EmptyDatasetError, MalformedDatasetError

MISSING_TOKENS = frozenset({"", "na", "n/a", "nan", "null"})

BOOL_RE = r"(?i)(true|false)"
INT_RE = r"[+-]?\d+"
FLOAT_RE = r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?"
DATE_RE = r"\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?"
LEADING_ZERO_RE = r"[+-]?0\d"

NUMERIC_DTYPES = ("integer", "float")


def read_headers(path: Path) -> list[str]:
    try:
        with open(path, encoding="utf-8-sig", newline="") as fh:
            reader = csv.reader(fh)
            for row in reader:
                if row and any(cell.strip() for cell in row):
                    headers = row
                    break
            else:
                raise EmptyDatasetError("The file is empty.")
    except UnicodeDecodeError as exc:
        raise MalformedDatasetError("The file is not valid UTF-8 text.") from exc
    except csv.Error as exc:
        raise MalformedDatasetError(f"The file is not valid CSV: {exc}") from exc
    if any(not h.strip() for h in headers):
        raise MalformedDatasetError("The header contains an empty column name.")
    if len(set(headers)) != len(headers):
        dups = sorted({h for h in headers if headers.count(h) > 1})
        raise MalformedDatasetError(f"Duplicate column names in header: {', '.join(dups)}.")
    return headers


def read_frame(path: Path) -> pd.DataFrame:
    """Read a CSV fully as strings. Raises Engine errors with user-readable messages."""
    headers = read_headers(path)
    try:
        df = pd.read_csv(
            path,
            dtype=str,
            keep_default_na=False,
            na_filter=False,
            encoding="utf-8-sig",
            skip_blank_lines=True,
            on_bad_lines="error",
        )
    except pd.errors.EmptyDataError as exc:
        raise EmptyDatasetError("The file is empty.") from exc
    except pd.errors.ParserError as exc:
        raise MalformedDatasetError(f"The file is not valid CSV: {exc}") from exc
    except UnicodeDecodeError as exc:
        raise MalformedDatasetError("The file is not valid UTF-8 text.") from exc
    df = df.fillna("")
    if list(df.columns) != headers:  # defensive: pandas must not rename anything
        raise MalformedDatasetError("Could not read the header reliably.")
    return df


def missing_mask(df: pd.DataFrame) -> pd.DataFrame:
    return df.apply(series_missing)


def series_missing(s: pd.Series) -> pd.Series:
    return s.str.strip().str.lower().isin(MISSING_TOKENS)


def infer_dtype(values: pd.Series) -> str:
    """`values` must be non-missing, already stripped."""
    if values.empty:
        return "empty"
    if values.str.fullmatch(BOOL_RE).all():
        return "boolean"
    if values.str.match(LEADING_ZERO_RE).any():
        return "string"
    if values.str.fullmatch(INT_RE).all():
        return "integer"
    if values.str.fullmatch(FLOAT_RE).all():
        return "float"
    if values.str.fullmatch(DATE_RE).all():
        return "datetime"
    return "string"


def column_dtype(s: pd.Series, miss: pd.Series | None = None) -> str:
    miss = series_missing(s) if miss is None else miss
    return infer_dtype(s[~miss].str.strip())


def to_float(x: Any) -> float | None:
    """JSON-safe float (None for NaN/inf/None)."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) else None


def overview(df: pd.DataFrame) -> dict[str, Any]:
    rows, cols = df.shape
    miss = missing_mask(df)
    missing_cells = int(miss.to_numpy().sum()) if cols else 0
    total = rows * cols
    return {
        "rows": rows,
        "columns": cols,
        "missing_cells": missing_cells,
        "duplicate_rows": int(df.duplicated().sum()) if rows else 0,
        "completeness_pct": round(100.0 * (1 - missing_cells / total), 2) if total else 100.0,
    }
