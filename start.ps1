<#
.SYNOPSIS
    Urban Mobility — Windows PowerShell Launcher
.DESCRIPTION
    Bootstraps backend/.venv and frontend/node_modules on first run, launches FastAPI
    and Vite side-by-side, opens http://localhost:5173, and stops both cleanly on Ctrl+C.
#>

$ErrorActionPreference = "Stop"

$RootDir     = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir  = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$VenvDir     = Join-Path $BackendDir ".venv"
$VenvPy      = Join-Path $VenvDir "Scripts\python.exe"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Urban Mobility — Windows PowerShell Launcher" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# 1. Check prerequisites
$PyCmd = if (Get-Command py -ErrorAction SilentlyContinue) { "py" } elseif (Get-Command python -ErrorAction SilentlyContinue) { "python" } else { $null }
if (-not $PyCmd) { throw "Python 3.11+ not found in PATH. Install from https://www.python.org/" }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw "Node.js / npm not found in PATH. Install Node 20.19+ or 22+ from https://nodejs.org/" }

# 2. Initialize backend/.env if absent
$EnvFile = Join-Path $BackendDir ".env"
$EnvTpl  = Join-Path $BackendDir ".env.example"
if (-not (Test-Path $EnvFile) -and (Test-Path $EnvTpl)) {
    Write-Host "[Setup] Initializing backend/.env from template (Offline Simulated Mode)..."
    Copy-Item $EnvTpl $EnvFile
}

# 3. Bootstrap Python virtual environment
if (-not (Test-Path $VenvPy)) {
    Write-Host "[Setup] Creating virtual environment in backend/.venv..."
    if ($PyCmd -eq "py") { & py -3 -m venv $VenvDir } else { & python -m venv $VenvDir }
    & $VenvPy -m pip install --upgrade pip
    & $VenvPy -m pip install -r (Join-Path $BackendDir "requirements.txt")
}

# 4. Bootstrap frontend node_modules
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[Setup] Installing frontend dependencies (npm ci)..."
    Push-Location $FrontendDir
    try { npm ci } finally { Pop-Location }
}

# 5. Launch backend & frontend processes with clean teardown
$BackendProc = $null
$FrontendProc = $null
try {
    Write-Host "[1/2] Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Green
    $BackendProc = Start-Process -FilePath $VenvPy -ArgumentList "-m","uvicorn","main:app","--host","127.0.0.1","--port","8000","--reload" -WorkingDirectory $BackendDir -PassThru -NoNewWindow

    Start-Sleep -Seconds 3

    Write-Host "[2/2] Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
    $NpmExe = (Get-Command npm.cmd -ErrorAction SilentlyContinue)?.Source
    if (-not $NpmExe) { $NpmExe = "npm" }
    $FrontendProc = Start-Process -FilePath $NpmExe -ArgumentList "run","dev","--","--host","127.0.0.1","--port","5173" -WorkingDirectory $FrontendDir -PassThru -NoNewWindow

    Start-Sleep -Seconds 3
    Start-Process "http://localhost:5173"

    Write-Host "`nUrban Mobility is running (Frontend :5173 | Backend :8000 | Docs :8000/docs)." -ForegroundColor Yellow
    Write-Host "Press Ctrl+C to stop both servers." -ForegroundColor Yellow

    Wait-Process -Id $BackendProc.Id, $FrontendProc.Id
} finally {
    Write-Host "`n[Urban Mobility] Shutting down servers..."
    if ($BackendProc -and -not $BackendProc.HasExited) { Stop-Process -Id $BackendProc.Id -Force -ErrorAction SilentlyContinue }
    if ($FrontendProc -and -not $FrontendProc.HasExited) { Stop-Process -Id $FrontendProc.Id -Force -ErrorAction SilentlyContinue }
}
