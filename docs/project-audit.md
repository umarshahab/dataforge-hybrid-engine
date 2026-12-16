# Project Audit — DataForge Hybrid Engine

Tanggal audit: 2026-12-16
Workspace: `D:\dataforge-hybrid-engine` (`main...origin/main` @ `cbcbf20`)

## 1. Status Modul

| Modul | Status | Kondisi aktual | Kekurangan | Langkah berikutnya |
|---|---|---|---|---|
| Rust Engine | BLOCKED | Direktori `rust-engine/` ada namun masih kosong (`Cargo.toml` dan `src/` belum dibuat). `rustc 1.100.1` & `cargo 1.100.1` terpasang, `cargo check` pada lib crate tanpa proc-macro berhasil (0.15s), tetapi `cargo run`/`cargo test` gagal karena `linker 'link.exe' not found`. | Belum ada kode CSV reader/profiler/cleaner/stats di Rust; `link.exe` (MSVC C++ Build Tools) belum terpasang sehingga binary & test tidak bisa di-link. | Pasang Visual Studio Build Tools ("Desktop development with C++") agar `cargo test` berjalan, lalu mulai implementasi bertahap di `rust-engine/`. |
| PyO3 Integration | BLOCKED | `maturin 1.16.0` terpasang di `.venv`, `scripts/build-rust.ps1` tersedia, dan `backend/app/services/engine/__init__.py` mengekspos `rust_engine_status()` secara jujur (`available: false`). | `rust-engine/pyproject.toml` dan modul `rust_engine` belum ada; build `.pyd` terhalang tidak adanya MSVC `link.exe`. | Buat `rust-engine/pyproject.toml` & `src/lib.rs` serta build via `maturin develop` setelah MSVC tersedia. |
| FastAPI Backend | TESTED | `backend/app/main.py`, `core/`, `schemas/`, `services/`, `api/routes/{datasets,system}.py` berjalan dengan error handling standar dan Alembic lifespan, termasuk `POST /api/datasets/{id}/analytics`. | Belum memiliki endpoint Machine Learning (`/ml/*`). | Tambah endpoint `/api/ml/*` saat masuk tahap Machine Learning. |
| Database | TESTED | Model SQLAlchemy (`datasets`, `dataset_columns`, `processing_jobs`, `cleaning_operations`, `profiling_results`) + Alembic `0001_initial_schema` teruji pada SQLite fallback (`data/dataforge.db`). | PostgreSQL (`psql`/`pg_ctl`/service) belum tersedia di mesin lokal; tabel `ml_models` & `ml_experiments` belum dibuat. | Uji migrasi pada PostgreSQL saat instance tersedia; tambah tabel ML saat masuk tahap Machine Learning. |
| Dataset Management | TESTED | Upload `.csv` streaming `.part` + SHA-256 + sanitasi path + batas ukuran, listing (search/filter/sort/pagination), detail, paginated preview (`Dataset Explorer`), download, delete. | Hanya mendukung CSV (XLSX/Parquet/JSON belum diimplementasikan). | Pertahankan cakupan CSV hingga fondasi Analytics/ML & Rust Engine stabil. |
| Profiling | TESTED | `ProfilingService` + `PandasEngine` (reference) menghasilkan overview (rows, cols, missing, duplicates, completeness, memory estimate) & statistik per kolom (dtype, null/unique, min/max/mean/median/std/quartiles, histogram, top values). | Masih dieksekusi oleh `PandasEngine`, belum memakai Rust native engine. | Hubungkan ke `RustEngine` setelah PyO3 aktif, lalu jalankan parity test. |
| Cleaning | TESTED | `CleaningService` + `cleaning_ops.py` mendukung 10 operasi, `dry_run` preview, before/after snapshot, output non-destruktif ke `data/processed/`, dan `cleaning-history`. | Masih dieksekusi oleh `PandasEngine`, belum memakai Rust native engine. | Hubungkan ke `RustEngine` setelah PyO3 aktif, lalu jalankan parity test. |
| Analytics | TESTED | `backend/app/analytics/analyzer.py`, `schemas/analytics.py`, `services/analytics_service.py`, `POST /api/datasets/{id}/analytics`, dan halaman React `Analytics` terhubung penuh (EDA summary, korelasi Pearson/Spearman + heatmap, distribusi + histogram + box plot, outlier IQR/Z-score, grouping/agregasi, cross-column scatter/trend/grouped/crosstab). | Belum ada integrasi statistik deskriptif berbasis Rust Engine (masih memakai pandas/numpy/scipy). | Opsional: tambah visualisasi interaktif lanjutan atau lanjut ke modul Machine Learning. |
| Machine Learning | NOT STARTED | `scikit-learn 1.10.0` sudah terpasang di `.venv` dan `data/models/.gitkeep` tersedia, namun belum ada kode ML. | Belum ada `backend/app/ml/`, model DB `ml_models`/`ml_experiments`, endpoint `/api/ml/*`, halaman `MachineLearning`, dan test. | Kerjakan setelah modul Data Analytics selesai dan teruji. |
| Frontend | IMPLEMENTED | React 19 + Vite 8 + Tailwind v4 + Recharts + Axios terpasang (`node_modules/` & `package-lock.json`). Halaman Dashboard, Datasets, Explorer, Profiling, Cleaning, Analytics, Processing History, Settings terhubung ke API dan `npm run build` sukses. | Halaman `MachineLearning` belum dibuat (sesuai aturan tanpa dead UI); rendering visual interaktif di browser belum diuji oleh agent. | Tambah halaman `MachineLearning` setelah endpoint `/api/ml/*` tersedia; lakukan inspeksi UI browser. |
| Testing | TESTED | `.\scripts\test-all.ps1` lulus: 70 test `pytest` (termasuk 8 test integration Analytics) dan `vite build` (301ms). E2E proxy `http://localhost:5173/api` untuk Analytics terverifikasi. | `cargo test` dilewati karena `rust-engine/Cargo.toml` dan `link.exe` belum ada; test ML belum ada; PostgreSQL live belum diuji. | Tambah unit & integration test ML pada tahap berikutnya; pasang MSVC untuk mengaktifkan `cargo test`. |

## 2. Verifikasi Toolchain & Environment
- **Python**: `.venv` di root (`Python 3.15.2`), `maturin 1.16.0`, `fastapi 0.168.0`, `pandas 3.1.2`, `numpy 2.5.5`, `scipy 1.18.1`, `scikit-learn 1.10.0`, `sqlalchemy 2.1.10`, `alembic 1.20.1`.
- **Node.js**: `v26.13.0`, `npm 11.20.0`.
- **Rust**: `rustc 1.100.1`, `cargo 1.100.1`, target `x86_64-pc-windows-msvc`. **Kendala**: `link.exe` (MSVC C++ Build Tools) tidak ditemukan.
- **Database**: PostgreSQL lokal tidak terdeteksi; `.env` menggunakan `DATABASE_URL=` kosong sehingga memakai SQLite development fallback (`data/dataforge.db`).
- **Dokumen root**: `README.md` masih berisi 1 baris (`# dataforge-hybrid-engine`).

## 3. Prioritas Implementasi Berikutnya
1. **Unblocked:** Modul **Machine Learning** (`backend/app/ml/`, tabel `ml_models` & `ml_experiments` + migrasi Alembic, endpoint `/api/ml/*`, dan halaman React `MachineLearning`).
2. **Setelah MSVC Build Tools (`link.exe`) terpasang:** Modul **Rust Engine** (`rust-engine/`) dan **PyO3 Integration** (`maturin develop`).
