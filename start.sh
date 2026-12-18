#!/usr/bin/env bash
# ==============================================================================
# Urban Mobility — Cross-Platform Launcher for macOS & Linux
# Bootstraps backend/.venv and frontend/node_modules automatically on first run.
# ==============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="${ROOT_DIR}/backend"
FRONTEND_DIR="${ROOT_DIR}/frontend"
VENV_DIR="${BACKEND_DIR}/.venv"

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "[Urban Mobility] Shutting down servers..."
  if [ -n "${BACKEND_PID}" ] && kill -0 "${BACKEND_PID}" 2>/dev/null; then
    kill "${BACKEND_PID}" 2>/dev/null || true
  fi
  if [ -n "${FRONTEND_PID}" ] && kill -0 "${FRONTEND_PID}" 2>/dev/null; then
    kill "${FRONTEND_PID}" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
  echo "[Urban Mobility] Stopped cleanly."
}

trap cleanup INT TERM EXIT

echo "=================================================="
echo "  Urban Mobility — macOS / Linux Launcher"
echo "=================================================="

# 1. Verify prerequisites
if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 is required (Python 3.11+)." >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: Node.js / npm is required (Node 20.19+ or 22+)." >&2
  exit 1
fi

# 2. Initialize backend/.env from template if missing (defaults to Offline Simulated Mode)
if [ ! -f "${BACKEND_DIR}/.env" ] && [ -f "${BACKEND_DIR}/.env.example" ]; then
  echo "[Setup] Creating backend/.env from backend/.env.example (Offline Simulated Mode by default)..."
  cp "${BACKEND_DIR}/.env.example" "${BACKEND_DIR}/.env"
fi

# 3. Bootstrap isolated Python virtualenv in backend/.venv
if [ ! -x "${VENV_DIR}/bin/python" ]; then
  echo "[Setup] Creating Python virtual environment in backend/.venv..."
  python3 -m venv "${VENV_DIR}"
  "${VENV_DIR}/bin/pip" install --upgrade pip
  "${VENV_DIR}/bin/pip" install -r "${BACKEND_DIR}/requirements.txt"
fi

# 4. Bootstrap frontend dependencies if missing
if [ ! -d "${FRONTEND_DIR}/node_modules" ]; then
  echo "[Setup] Installing frontend dependencies (npm ci)..."
  (cd "${FRONTEND_DIR}" && npm ci)
fi

# 5. Start FastAPI backend
echo "[1/2] Starting FastAPI backend on http://localhost:8000 ..."
(
  cd "${BACKEND_DIR}"
  "${VENV_DIR}/bin/python" -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
) &
BACKEND_PID=$!

sleep 3

# 6. Start Vite frontend
echo "[2/2] Starting Vite frontend on http://localhost:5173 ..."
(
  cd "${FRONTEND_DIR}"
  npm run dev -- --host 127.0.0.1 --port 5173
) &
FRONTEND_PID=$!

sleep 2

# 7. Open browser (macOS `open`, Linux `xdg-open`)
if command -v open >/dev/null 2>&1; then
  open "http://localhost:5173" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
fi

echo ""
echo "=================================================="
echo "  Urban Mobility is running!"
echo "  - Frontend : http://localhost:5173"
echo "  - Backend  : http://localhost:8000"
echo "  - API Docs : http://localhost:8000/docs"
echo "  Press Ctrl+C to stop both servers."
echo "=================================================="

wait "${BACKEND_PID}" "${FRONTEND_PID}"
