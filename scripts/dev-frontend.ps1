# Jalankan Vite frontend dev server dari direktori frontend/.
$ErrorActionPreference = "Continue"  # stderr dari tool native bukan error; cek $LASTEXITCODE
$Root = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js tidak ditemukan di PATH."
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "npm tidak ditemukan di PATH."
}
if (-not (Test-Path "$FrontendDir\package.json")) {
    throw "frontend\package.json tidak ditemukan."
}

$busy = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($busy) {
    Write-Host "Port 5173 sudah dipakai oleh PID $($busy.OwningProcess). Tutup proses lama terlebih dahulu (contoh: Stop-Process -Id $($busy.OwningProcess) -Force)." -ForegroundColor Red
    exit 1
}

Push-Location $FrontendDir
try {
    if (-not (Test-Path "$FrontendDir\node_modules")) {
        Write-Host "== Installing frontend dependencies..." -ForegroundColor Cyan
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install gagal." }
    }
    npm run dev
    if ($LASTEXITCODE -ne 0) { throw "Vite dev server gagal." }
} finally {
    Pop-Location
}
