# Jalankan FastAPI dengan Python dari .venv (dijalankan dari root proyek).
$ErrorActionPreference = "Continue"  # stderr dari tool native bukan error; cek $LASTEXITCODE
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) { throw ".venv tidak ditemukan. Jalankan .\scripts\setup.ps1 terlebih dahulu." }
if (-not (Test-Path "$Root\backend\app\main.py")) { throw "backend\app\main.py belum ada." }

$busy = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($busy) {
    Write-Host "Port 8000 sudah dipakai oleh PID $($busy.OwningProcess). Tutup proses lama terlebih dahulu (contoh: Stop-Process -Id $($busy.OwningProcess) -Force)." -ForegroundColor Red
    exit 1
}

Push-Location $Root
try {
    # --app-dir backend => modul 'app.main:app'; --reload-dir agar tidak memantau .venv/node_modules/data
    & $VenvPython -m uvicorn app.main:app --app-dir backend --reload --reload-dir "$Root\backend\app" --host 127.0.0.1 --port 8000
    if ($LASTEXITCODE -ne 0) { throw "Backend server berhenti dengan exit code $LASTEXITCODE." }
} finally { Pop-Location }
