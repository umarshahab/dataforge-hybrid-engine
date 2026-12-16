# Progress

## Tahap Saat Ini
**Data Analytics (Module F)** selesai diimplementasikan (Backend + API + Frontend + Integration Tests) setelah audit workspace dan verifikasi toolchain.

### Tahap yang Sudah Selesai
- **Fase 0 & Fondasi**: `.venv` Python 3.15.2 di root, `backend/pyproject.toml`, `.env.example`, `.gitignore`, `.vscode/settings.json`, `scripts/{setup,build-rust,dev-backend,dev-frontend,test-all}.ps1`.
- **Database & Migrations**: SQLAlchemy models (`datasets`, `dataset_columns`, `processing_jobs`, `cleaning_operations`, `profiling_results`), Alembic `0001_initial_schema` (PostgreSQL-ready + SQLite dev fallback).
- **Engine Contract & Reference**: `DataEngine` protocol + `PandasEngine` (inspect, profile, paginated preview, 10 cleaning operations, dry-run & before/after snapshots).
- **FastAPI Backend**: Health, Dashboard (`/summary`, `/activity`), Datasets (`/upload`, list, detail, delete, download, preview), Profiling (`POST/GET /profile`, `/statistics`), Cleaning (`POST /clean`, `/cleaning-history`), Analytics (`POST /analytics`), Jobs (`/jobs`, `/jobs/{id}`), Settings (`/settings`).
- **Data Analytics (Baru — 2026-12-16)**:
  - `backend/app/analytics/analyzer.py`: `run_eda_summary` (deskriptif numerik + IQR/skew/kurtosis + kategorikal), `run_correlation` (Pearson/Spearman matrix + top pairs), `run_distribution` (histogram + box plot summary atau frekuensi kategorikal), `run_outliers` (IQR & Z-score), `run_groupby` (count/sum/mean/median/min/max), `run_relationship` (scatter + linregress, trend datetime, grouped numeric, crosstab).
  - `backend/app/schemas/analytics.py`, `backend/app/services/analytics_service.py` (tercatat sebagai `ProcessingJob` `operation="analytics"`), route `POST /api/datasets/{dataset_id}/analytics`.
  - Frontend: `frontend/src/services/analytics.js`, `components/analytics/{CorrelationHeatmap,AnalyticsViews}.jsx`, `pages/Analytics/AnalyticsPage.jsx`, navigasi Sidebar & Header, serta tombol quick-action Analytics di Dashboard/Datasets/Explorer.
- **React Frontend (Core + Analytics)**: ThemeContext (dark/light), ToastContext, AppLayout, Dashboard, Datasets, Dataset Explorer, Data Profiling, Data Cleaning, Analytics, Processing History, Settings.
- **Dokumentasi**: `docs/project-audit.md`, `docs/architecture.md`, `docs/api-documentation.md`, `docs/development-guide.md`.

### Keputusan Teknis Penting
- `Rust Engine` dan `PyO3 Integration` ditandai **BLOCKED** untuk build/test/linking karena MSVC `link.exe` belum tersedia (walau `cargo check` untuk lib crate tanpa proc-macro berhasil diuji). Pekerjaan dilanjutkan ke modul **Data Analytics** yang tidak terhalang kompilasi C++.
- Setiap operasi Analytics mencatat `ProcessingJob` (`operation="analytics"`) sehingga histori dan dashboard aktivitas tetap konsisten.
- Semua input/kolom Analytics divalidasi tipenya di backend (mis. menolak korelasi/outlier pada kolom non-numerik dengan HTTP `422`).

### Test yang Dijalankan & Hasil
- `.\scripts\test-all.ps1`:
  - `pytest backend/tests -q`: **70 passed** (62 existing + 8 test baru di `backend/tests/test_analytics_api.py`).
  - `npm run build` di `frontend/`: **berhasil** (`dist/` via Vite 8.4.2, 725 modules transformed).
  - `cargo test`: **dilewati** (`rust-engine/Cargo.toml` belum dibuat).
- E2E Vite Proxy (`http://localhost:5173/api`): menguji `POST /datasets/{id}/analytics` untuk `eda_summary`, `correlation`, `distribution`, `outliers`, `groupby`, `relationship` (scatter & trend), cek `/jobs?operation=analytics`, dan cleanup `DELETE`.

### Kendala Terbuka
1. **MSVC `link.exe` tidak ditemukan** → `cargo build`/`cargo test`/`maturin develop` terhalang sampai Visual Studio Build Tools ("Desktop development with C++") dipasang.
2. **PostgreSQL lokal belum terdeteksi** → berjalan di SQLite development fallback (`data/dataforge.db`).
3. **UI Browser interaktif** belum diuji secara visual oleh agent.
4. **`README.md`** masih 1 baris placeholder (`# dataforge-hybrid-engine`).

### Tahap Berikutnya
1. **Unblocked:** Modul **Machine Learning (Module G)** — `backend/app/ml/`, tabel DB `ml_models` & `ml_experiments` + migrasi Alembic `0002`, endpoint `/api/ml/*` (classification, regression, clustering, evaluasi, prediksi), dan halaman React `MachineLearning`.
2. **Jika MSVC sudah dipasang:** mulai fondasi & pembelajaran bertahap **Rust Engine (`rust-engine/`)** + **PyO3 Integration**.
