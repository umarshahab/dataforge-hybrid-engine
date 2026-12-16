# DataForge API

Base URL (dev): `http://127.0.0.1:8000/api` · Interactive docs: `/api/docs` · OpenAPI: `/api/openapi.json`.
Source of truth for shapes: `backend/app/schemas/*.py` (Pydantic). This file summarizes behaviour.

## Conventions
- Errors always look like `{"error": {"code": str, "message": str, "details": any|null}}`.
  Codes: `not_found` (404), `validation_failed` (422, engine/business rule), `request_invalid` (422, bad params; `details` = list of `{loc, message}`), `payload_too_large` (413), `conflict` (409), `internal_error` (500).
- Lists are paginated: `{items, total, page, page_size}`; `page` ≥ 1, `page_size` ≤ 100 (preview ≤ 200).
- Datetimes are ISO-8601 UTC. IDs are UUIDs. Internal storage paths are never returned.
- Execution is **synchronous**: a profile/clean request returns when the work is done; a job row is recorded for it.

## Endpoints (all implemented and tested)
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{status, version, time}` |
| GET | `/dashboard/summary` | totals, success rate, recent datasets, format distribution, growth |
| GET | `/dashboard/activity` | recent jobs, per-day activity, per-operation avg duration |
| POST | `/datasets/upload` | multipart field `file` (.csv only, ≤ `max_upload_mb`). 201 → DatasetDetail |
| GET | `/datasets` | query: `search, file_format, kind(original\|processed), status(ready\|profiled), sort_by(created_at\|original_filename\|file_size\|row_count\|column_count), sort_dir, page, page_size` |
| GET | `/datasets/{id}` | DatasetDetail (+ `columns[]`, `profiled_at`) |
| DELETE | `/datasets/{id}` | 204. Processed children are kept (their `parent_id` becomes null) |
| GET | `/datasets/{id}/download` | the stored CSV as attachment |
| GET | `/datasets/{id}/preview` | query: `page, page_size(≤200), columns (repeat param), search, sort_by, sort_dir, filter_column, filter_value`. Rows are `{column: string \| null}`; `null` = missing cell. Sorting is numeric for numeric columns |
| POST | `/datasets/{id}/profile` | runs profiling (creates a job) → ProfileOut |
| GET | `/datasets/{id}/profile` | latest stored profile, 404 if never profiled |
| GET | `/datasets/{id}/statistics` | numeric descriptive stats (profiles on demand if needed) |
| POST | `/datasets/{id}/clean` | body `CleanRequest`; `dry_run: true` previews without saving → CleanResponse |
| GET | `/datasets/{id}/cleaning-history` | cleanings where this dataset was the source or the result |
| POST | `/datasets/{id}/analytics` | body `AnalyticsRequest` (`eda_summary`, `correlation`, `distribution`, `outliers`, `groupby`, `relationship`) → AnalyticsResponse |
| GET | `/jobs` | query: `status, operation(upload\|profile\|clean\|analytics), dataset_id, sort_by, sort_dir, page, page_size` |
| GET | `/jobs/{id}` | JobOut |
| GET | `/settings` | app/env/db/engine/storage status (no secrets, no paths) |

Not implemented yet (do **not** build UI for them): machine learning (`/ml/*`).

## Cleaning request
```json
{ "dry_run": false, "output_name": "optional.csv",
  "operations": [ {"type": "trim_whitespace", "columns": null}, ... ] }
```
Operations run in order. `type` values and parameters:
- `remove_duplicates` `{subset?: string[], keep?: "first"|"last"}`
- `remove_empty_rows` `{}`
- `trim_whitespace` `{columns?: string[]}`
- `drop_columns` `{columns: string[]}`
- `rename_columns` `{mapping: {old: new}}`
- `normalize_column_names` `{}`
- `handle_missing` `{strategy: drop_rows|drop_columns|mean|median|mode|constant|ffill|bfill, columns?: string[], value?: string}` (`constant` requires `value`; mean/median need numeric columns)
- `convert_type` `{column, to: integer|float|string|boolean|datetime}` (unconvertible values become missing; counted in `details.invalid_values`)
- `filter_rows` `{column, operator: eq|ne|gt|gte|lt|lte|contains|not_contains|is_missing|not_missing, value?}` — **keeps** matching rows
- `replace_values` `{find, replace?, columns?, match?: exact|contains}`

Response (`CleanResponse`): `report` (per-operation rows/columns/values changed + `details`), `before`/`after` snapshots (rows, columns, missing_cells, duplicate_rows, completeness_pct), `sample` (first 20 rows of the result), and — when not a dry run — the new `dataset` (kind `processed`, `parent_id` = source) and `job_id`. The original file is never modified.

## Data model notes
- Missing cell tokens (case-insensitive, trimmed): empty, `NA`, `N/A`, `NaN`, `null`.
- Column dtypes: `integer, float, boolean, datetime (ISO-8601 only), string, empty`.
- Dataset `status`: `ready` → `profiled`. `kind`: `original` | `processed`.
- Job `status`: `pending, running, completed, failed, cancelled` (currently only running/completed/failed occur). `operation`: `upload, profile, clean, analytics`.
