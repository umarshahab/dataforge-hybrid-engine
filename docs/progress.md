# Progress

## Fase saat ini
Fondasi Full-Stack Core (Database, Engine Contract + Pandas Reference, FastAPI API, React Frontend) selesai dan terverifikasi.

### Selesai
- **Fase 0 (Environment)**: `.venv` Python 3.15.2 di root, `backend/pyproject.toml`, `.env.example`, `.gitignore`, `.vscode/settings.json` (Antigravity-compatible), `scripts/{setup,build-rust,dev-backend,dev-frontend,test-all}.ps1`.
- **Database & Migrations**: SQLAlchemy models (`datasets`, `dataset_columns`, `processing_jobs`, `cleaning_operations`, `profiling_results`), Alembic `0001_initial_schema` (PostgreSQL-ready + SQLite dev fallback).
- **Engine Contract & Reference**: `DataEngine` protocol + `PandasEngine` (inspect, profile, paginated preview, 10 cleaning operations, dry-run & before/after snapshots).
- **FastAPI Backend**: Health, Dashboard (`/summary`, `/activity`), Datasets (`/upload`, list, detail, delete, download, preview), Profiling (`POST/GET /profile`, `/statistics`), Cleaning (`POST /clean`, `/cleaning-history`), Jobs (`/jobs`, `/jobs/{id}`), Settings (`/settings`).
- **React Frontend**: ThemeContext (dark/light), ToastContext, AppLayout + Sidebar + Header, Dashboard (charts + metrics + empty state), Datasets (upload dropzone with progress, search/filter/sort/pagination, delete confirm), Dataset Explorer (paginated preview, column picker, search, sort, filter), Data Profiling (overview + 6 charts + column table), Data Cleaning (10-op pipeline builder, dry-run preview, execute confirm, history), Processing History, Settings.
- **Sample Datasets**: `numeric.csv`, `categorical.csv`, `mixed.csv`, `missing_values.csv`, `duplicates.csv`, `empty.csv`, `header_only.csv`, `malformed.csv` di `data/samples/`.
- **Docs**: `docs/architecture.md`, `docs/api-documentation.md`, `docs/development-guide.md`.

### Hasil Test Terbaru
- Backend (`pytest backend/tests -q`): **62 passed** (unit & API integration tests).
- Frontend (`npm run build`): **sukses** (`dist/` built via Vite 8.4.2).
- End-to-End Proxy (`http://localhost:5173/api`): upload, list, preview, profile, clean dry-run + execute, cleaning-history, jobs, dashboard, settings, delete cleanup terverifikasi via `httpx`.
- Yang belum diuji: rendering visual UI di browser interaktif, PostgreSQL live instance (belum tersedia di mesin), serta build/test Rust native (`link.exe` belum terpasang).

### Dependency & Versi Utama
- Python: `fastapi 0.168.0`, `pydantic 2.14.4`, `pydantic-settings 2.16.4`, `sqlalchemy 2.1.10`, `alembic 1.20.1`, `psycopg 3.3.10`, `pandas 3.1.2`, `numpy 2.5.5`, `scipy 1.18.1`, `scikit-learn 1.10.0`, `maturin 1.16.0`.
- Frontend: `react ^19.3.1`, `react-dom ^19.3.1`, `react-router-dom ^7.18.7`, `axios ^1.22.0`, `recharts ^3.11.3`, `tailwindcss ^4.3.5`, `@tailwindcss/vite ^4.3.5`, `vite ^8.4.2`.

### Kendala Terbuka
1. **MSVC `link.exe` tidak ditemukan** → `cargo build`/`cargo test`/`maturin develop` belum bisa dijalankan sampai Visual Studio C++ Build Tools ("Desktop development with C++") dipasang.
2. **PostgreSQL lokal belum terdeteksi** → saat ini memakai fallback SQLite (`data/dataforge.db`) jika `DATABASE_URL` kosong.

### Langkah Berikutnya
1. Mulai modul pembelajaran & source code **Rust Engine** (`rust-engine/` + `docs/rust-fundamentals.md`) secara bertahap (atau pasang MSVC Build Tools terlebih dahulu agar bisa langsung compile & `cargo test`).
2. Tambah modul **Analytics (EDA & statistik lanjutan)** dan **Machine Learning (Scikit-learn)** beserta halamannya di frontend.
