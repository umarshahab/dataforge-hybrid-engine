# Jalankan semua suite test yang tersedia dari root proyek.
$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) { throw ".venv tidak ditemukan. Jalankan .\scripts\setup.ps1 terlebih dahulu." }

Write-Host "== Backend pytest" -ForegroundColor Cyan
Push-Location $Root
try {
    & $VenvPython -m pytest backend/tests -q
    if ($LASTEXITCODE -ne 0) { throw "Backend pytest gagal." }
} finally { Pop-Location }

Write-Host "== Frontend production build" -ForegroundColor Cyan
Push-Location "$Root\frontend"
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Frontend build gagal." }
} finally { Pop-Location }

if (Test-Path "$Root\rust-engine\Cargo.toml") {
    Write-Host "== Rust cargo test" -ForegroundColor Cyan
    Push-Location "$Root\rust-engine"
    try {
        cargo test
        if ($LASTEXITCODE -ne 0) { throw "cargo test gagal." }
    } finally { Pop-Location }
} else {
    Write-Host "== Rust cargo test: dilewati (rust-engine/Cargo.toml belum dibuat)" -ForegroundColor Yellow
}

Write-Host "Semua pengecekan selesai." -ForegroundColor Green
