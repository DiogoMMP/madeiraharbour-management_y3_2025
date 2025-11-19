#!/usr/bin/env bash
set -euo pipefail

# -------------------------------
# Combined startup script: backend + frontend (both in background)
# -------------------------------

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# -------------------------------
# Backend
# -------------------------------
echo "================================"
echo "Starting Backend API in background"
echo "================================"

BACKEND_SCRIPT="./run-api.sh"

if [ ! -x "$BACKEND_SCRIPT" ]; then
  echo "Error: $BACKEND_SCRIPT not found or not executable."
  exit 1
fi

# Run backend in background
nohup "$BACKEND_SCRIPT" > api.log 2>&1 &
API_PID=$!
echo $API_PID > api.pid   # save PID to file
echo "[INFO] Backend API started in background with PID=${API_PID}"
echo "[INFO] Backend logs can be found in $SCRIPT_DIR/api.log"

# -------------------------------
# Frontend
# -------------------------------
echo ""
echo "================================"
echo "Starting Frontend in background"
echo "================================"

FRONTEND_DIR="frontend"

if [ -d "$FRONTEND_DIR" ]; then
  cd "$FRONTEND_DIR"
  if ! command -v npm >/dev/null 2>&1; then
    echo "Error: npm not found in PATH. Please install Node.js and npm."
    exit 2
  fi

  # Start frontend in background
  nohup npm start > frontend.log 2>&1 &
  FRONTEND_PID=$!
  echo $FRONTEND_PID > ../frontend.pid
  echo "[INFO] Frontend started in background with PID=${FRONTEND_PID}"
  echo "[INFO] Frontend logs can be found in $SCRIPT_DIR/frontend.log"

  cd ..
else
  echo "Error: frontend directory not found. Expected './frontend'"
  exit 1
fi

echo ""
echo "Both backend and frontend are running in background."
echo "Use ./stop-all.sh to stop them."
