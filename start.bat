@echo off
setlocal enabledelayedexpansion
title Urban Mobility — Windows Launcher

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"
set "VENV_DIR=%BACKEND_DIR%\.venv"
set "VENV_PY=%VENV_DIR%\Scripts\python.exe"

echo.
echo ==================================================
echo   Urban Mobility — Windows Native Launcher
echo ==================================================
echo.

rem 1. Locate Python 3
set "SYS_PY="
where py >nul 2>&1 && (set "SYS_PY=py -3")
if not defined SYS_PY (
    where python >nul 2>&1 && (set "SYS_PY=python")
)
if not defined SYS_PY (
    echo [ERROR] Python 3.11+ was not found in PATH. Install from https://www.python.org/
    pause
    exit /b 1
)

rem 2. Locate Node / npm
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found in PATH. Install Node 20.19+ or 22+ from https://nodejs.org/
    pause
    exit /b 1
)

rem 3. Initialize backend\.env from template if missing (Offline Simulated Mode by default)
if not exist "%BACKEND_DIR%\.env" (
    if exist "%BACKEND_DIR%\.env.example" (
        echo [Setup] Creating backend\.env from backend\.env.example...
        copy /y "%BACKEND_DIR%\.env.example" "%BACKEND_DIR%\.env" >nul
    )
)

rem 4. Bootstrap isolated virtualenv in backend\.venv
if not exist "%VENV_PY%" (
    echo [Setup] Creating Python virtual environment in backend\.venv...
    %SYS_PY% -m venv "%VENV_DIR%"
    if errorlevel 1 (
        echo [ERROR] Failed to create Python virtual environment.
        pause
        exit /b 1
    )
    "%VENV_PY%" -m pip install --upgrade pip
    "%VENV_PY%" -m pip install -r "%BACKEND_DIR%\requirements.txt"
    if errorlevel 1 (
        echo [ERROR] Failed to install backend Python dependencies.
        pause
        exit /b 1
    )
)

rem 5. Bootstrap frontend dependencies if missing
if not exist "%FRONTEND_DIR%\node_modules" (
    echo [Setup] Installing frontend dependencies (npm ci)...
    pushd "%FRONTEND_DIR%"
    call npm ci
    if errorlevel 1 (
        popd
        echo [ERROR] Failed to install frontend dependencies.
        pause
        exit /b 1
    )
    popd
)

echo [1/2] Starting FastAPI Backend on http://localhost:8000 ...
start "Urban Mobility - Backend" /D "%BACKEND_DIR%" cmd /k ""%VENV_PY%" -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 4 /nobreak >nul

echo [2/2] Starting Vite Frontend on http://localhost:5173 ...
start "Urban Mobility - Frontend" /D "%FRONTEND_DIR%" cmd /k "npm run dev -- --host 127.0.0.1 --port 5173"

timeout /t 4 /nobreak >nul

echo.
echo Opening http://localhost:5173 in your default browser...
start "" "http://localhost:5173"

echo.
echo ==================================================
echo   Urban Mobility is running!
echo   - Frontend : http://localhost:5173
echo   - Backend  : http://localhost:8000
echo   - API Docs : http://localhost:8000/docs
echo   Close the two server windows to stop the app.
echo ==================================================
pause
endlocal
