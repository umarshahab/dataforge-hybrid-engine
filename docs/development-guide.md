# Development Guide

## Environment (satu `.venv` di root)
Python: 3.15.2 (3.13 tidak terpasang; semua wheel dependency tersedia untuk 3.15, diverifikasi via `pip --dry-run`).

Setup pertama kali (idempoten, tidak menghapus apa pun):
```powershell
cd D:\dataforge-hybrid-engine
.\scripts\setup.ps1
```

Terminal baru:
```powershell
cd D:\dataforge-hybrid-engine
.\.venv\Scripts\Activate.ps1
python -c "import sys; print(sys.executable)"   # harus .venv\Scripts\python.exe
```
Jika aktivasi diblokir: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (atau pakai script di `scripts/` yang memanggil `.venv` langsung, tanpa aktivasi).

## Editor: Google Antigravity
Seluruh pengembangan dilakukan di Google Antigravity (VS Code-compatible), memakai integrated terminal (PowerShell).
Konfigurasi workspace ada di `.vscode/settings.json` (format yang dibaca Antigravity):
interpreter Python → `.venv`, terminal default "DataForge" yang mengaktifkan `.venv` otomatis, dan `rust-analyzer` diarahkan ke `rust-engine/Cargo.toml`.
Ekstensi yang dibutuhkan (pasang lewat panel Extensions Antigravity): Python, rust-analyzer. Setelah mengubah settings, buka ulang terminal; bila interpreter belum terdeteksi, jalankan "Python: Select Interpreter" dan pilih `.venv`.

## Build Rust (Fase 5+)
```powershell
.\scripts\build-rust.ps1      # maturin develop dari rust-engine/, memakai .venv
```

## Backend (Fase 6+)
```powershell
.\scripts\dev-backend.ps1     # uvicorn app.main:app --app-dir backend
```
Catatan: modul yang dipakai adalah `app.main:app` dengan `--app-dir backend` (bukan `backend.app.main`), karena `backend/` adalah root package-nya.

## Frontend (Fase 7+)
```powershell
cd frontend; npm install; npm run dev
```

## Dependency
- Python: `backend/pyproject.toml` (extra `dev` = pytest, httpx, maturin).
- Rust: `rust-engine/Cargo.toml` + `Cargo.lock` (di-commit).
- Frontend: `frontend/package.json` + lock npm.
