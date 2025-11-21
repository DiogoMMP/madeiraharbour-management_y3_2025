#!/usr/bin/env bash
set -euo pipefail

# -------------------------------
# Combined startup script: backend + frontend (both in background)
# -------------------------------

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Clean up any existing PID files and processes
if [ -f "api.pid" ] || [ -f "frontend.pid" ]; then
    echo "Found existing PID files. Stopping any running processes first..."
    ./stop-all.sh 2>/dev/null || true
    sleep 2
fi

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

# Run backend in background, redirect output to log in current directory
nohup "$BACKEND_SCRIPT" > "$SCRIPT_DIR/api.log" 2>&1 &
API_PID=$!
echo $API_PID > "$SCRIPT_DIR/api.pid"
echo "[INFO] Backend API started in background with PID=${API_PID}"
echo "[INFO] Backend logs can be found in $SCRIPT_DIR/api.log"

# Wait a moment for backend to initialize
sleep 2

# -------------------------------
# Frontend
# -------------------------------
echo ""
echo "================================"
echo "Starting Frontend in background"
echo "================================"

FRONTEND_DIR="frontend"

if [ -d "$FRONTEND_DIR" ]; then
  if ! command -v npm >/dev/null 2>&1; then
    echo "Error: npm not found in PATH. Please install Node.js and npm."
    exit 2
  fi

  # Start frontend in background, save log in parent directory
  cd "$FRONTEND_DIR"
  nohup npm start > "$SCRIPT_DIR/frontend.log" 2>&1 &
  FRONTEND_PID=$!
  cd "$SCRIPT_DIR"

  echo $FRONTEND_PID > "$SCRIPT_DIR/frontend.pid"
  echo "[INFO] Frontend started in background with PID=${FRONTEND_PID}"
  echo "[INFO] Frontend logs can be found in $SCRIPT_DIR/frontend.log"
else
  echo "Error: frontend directory not found. Expected './frontend'"
  exit 1
fi

echo ""
echo "================================"
echo "Both backend and frontend are running in background."
echo "================================"
echo ""
echo "Access your application at:"
echo "  Frontend: http://localhost:4200"
echo "  Backend API: https://localhost:7166/swagger"
echo ""
echo "To view logs:"
echo "  tail -f api.log"
echo "  tail -f frontend.log"
echo ""
echo "To stop all services:"
echo "  ./stop-all.sh"