# DataForge Architecture

## 1. High-Level Layers
- **Frontend (`frontend/`)**: React 19 + Vite 8 + Tailwind CSS v4 + Recharts + Axios + React Router v7. Dev server on port 5173 proxies `/api/*` to FastAPI (`127.0.0.1:8000`).
- **Backend (`backend/`)**: FastAPI + Pydantic v2 + SQLAlchemy 2 + Alembic. Organized by route → dependency → service → `DataEngine` contract + ORM/storage.
- **Data Engine (`backend/app/services/engine/`)**:
  - `DataEngine` protocol defines `inspect`, `profile`, `preview`, and `clean`.
  - Current implementation: `PandasEngine` (`pandas-reference`), used both to run the platform today and as the parity/benchmark oracle once the Rust PyO3 extension is linked.
- **Rust Engine (`rust-engine/`, pending MSVC `link.exe`)**: Will implement the native CSV/profiling/cleaning functions exported via PyO3 + Maturin into `.venv`.

## 2. Database & Storage Rules
- **PostgreSQL** is the production metadata database (`DATABASE_URL` in `.env`). When `DATABASE_URL` is empty in development, `Settings.effective_database_url` falls back to local SQLite (`data/dataforge.db`).
- **Alembic** (`backend/migrations/`) manages schema revisions (`0001_initial_schema`). Tables: `datasets`, `dataset_columns`, `processing_jobs`, `cleaning_operations`, `profiling_results`.
- **Filesystem (`data/uploads/`, `data/processed/`)**:
  - Datasets are stored under server-generated UUID filenames (`<uuid>.csv`); user filenames are display metadata only and sanitized against path traversal.
  - Uploads stream to `.part` temporary files with size limits and SHA-256 hashing before atomic `os.replace`.
  - Cleaning never mutates original files; outputs are written as new `kind="processed"` datasets linked via `parent_id`.
- **Failure consistency**: On upload/cleaning failure, temporary/committed files are discarded; on deletion, database metadata is removed before the file on disk.

## 3. Type Inference & Missing Values
- Missing tokens (case-insensitive, trimmed): `""`, `"na"`, `"n/a"`, `"nan"`, `"null"`.
- Non-missing trimmed values are classified in order: `empty` → `boolean` → `string` (leading-zero numeric codes) → `integer` → `float` → `datetime` (ISO-8601) → `string`.
- Numeric statistics (`min`, `max`, `mean`, `median`, `std`, `q25`, `q75`, histogram) are computed only for `integer` and `float` columns.
