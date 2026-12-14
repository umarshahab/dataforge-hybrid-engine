# Build ekstensi Rust ke .venv lewat Maturin.
$ErrorActionPreference = "Continue"  # stderr dari tool native bukan error; cek $LASTEXITCODE
$Root = Split-Path -Parent $PSScriptRoot
$VenvDir = Join-Path $Root ".venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"
if (-not (Test-Path $VenvPython)) { throw ".venv tidak ditemukan. Jalankan .\scripts\setup.ps1 terlebih dahulu." }
if (-not (Test-Path "$Root\rust-engine\Cargo.toml")) { throw "rust-engine\Cargo.toml belum ada (Rust Engine dibuat di Fase 2)." }

# VIRTUAL_ENV memastikan maturin memakai interpreter .venv
$env:VIRTUAL_ENV = $VenvDir
$env:PATH = "$VenvDir\Scripts;$env:PATH"
Push-Location "$Root\rust-engine"
try {
    & $VenvPython -m maturin develop @args
    if ($LASTEXITCODE -ne 0) { throw "maturin develop gagal" }
} finally { Pop-Location }
& $VenvPython -c "import rust_engine; print('Rust Engine Ready')"

