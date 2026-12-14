# Setup DataForge. Idempoten: tidak menghapus apa pun.
# Pemakaian: .\scripts\setup.ps1 [-PythonVersion 3.15]
param([string]$PythonVersion = "3.15")
$ErrorActionPreference = "Continue"  # stderr dari tool native bukan error; cek $LASTEXITCODE
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv\Scripts\python.exe"

Write-Host "== Python" -ForegroundColor Cyan
py --list
if (-not (Test-Path $VenvPython)) {
    py "-$PythonVersion" --version
    if ($LASTEXITCODE -ne 0) { throw "Python $PythonVersion tidak ditemukan. Jalankan 'py --list' dan pakai -PythonVersion." }
    py "-$PythonVersion" -m venv (Join-Path $Root ".venv")
    if ($LASTEXITCODE -ne 0) { throw "Gagal membuat .venv" }
} else { Write-Host ".venv sudah ada, dilewati." }

Write-Host "== Dependency backend" -ForegroundColor Cyan
& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -e "$Root\backend[dev]"
if ($LASTEXITCODE -ne 0) { throw "Instalasi dependency backend gagal" }

if (-not (Test-Path "$Root\.env")) { Copy-Item "$Root\.env.example" "$Root\.env"; Write-Host ".env dibuat dari .env.example" }

Write-Host "== Rust" -ForegroundColor Cyan
rustc --version; cargo --version
& $VenvPython -m maturin --version
Write-Host "Setup selesai." -ForegroundColor Green

