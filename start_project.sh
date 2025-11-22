#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Clean up any existing PID files and processes
if [ -f "api.pid" ] || [ -f "frontend.pid" ]; then
    echo "Found existing PID files. Stopping any running processes first..."
    ./stop-all.sh 2>/dev/null || true
    sleep 2
fi

# Kill any orphaned processes
pkill -f "ng serve" || true
pkill -f "dotnet run" || true
sleep 1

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

nohup "$BACKEND_SCRIPT" > "$SCRIPT_DIR/api.log" 2>&1 &
API_PID=$!
echo $API_PID > "$SCRIPT_DIR/api.pid"
echo "[INFO] Backend API started in background with PID=${API_PID}"
echo "[INFO] Backend logs: tail -f $SCRIPT_DIR/api.log"

sleep 3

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
    echo "Error: npm not found. Please install Node.js and npm."
    exit 2
  fi

  cd "$FRONTEND_DIR"

  # Clear Angular cache
  rm -rf .angular/cache 2>/dev/null || true

  # Start with proper options
  nohup ng serve --host 0.0.0.0 --port 4200 --poll 2000 > "$SCRIPT_DIR/frontend.log" 2>&1 &
  FRONTEND_PID=$!
  cd "$SCRIPT_DIR"

  echo $FRONTEND_PID > "$SCRIPT_DIR/frontend.pid"
  echo "[INFO] Frontend started with PID=${FRONTEND_PID}"
  echo "[INFO] Frontend logs: tail -f $SCRIPT_DIR/frontend.log"

  echo ""
  echo "[INFO] Waiting for Angular compilation (this may take 30-60 seconds)..."

  for i in {1..60}; do
    if grep -q "Watch mode enabled" "$SCRIPT_DIR/frontend.log" 2>/dev/null; then
      echo "✓ Frontend compilation complete!"
      break
    fi
    if [ $i -eq 60 ]; then
      echo "⚠ Frontend is still compiling. Check: tail -f frontend.log"
    fi
    sleep 1
    echo -n "."
  done
  echo ""

else
  echo "Error: frontend directory not found"
  exit 1
fi

echo ""
echo "================================"
echo "Services Running"
echo "================================"
echo ""
echo "Frontend URLs:"
echo "  • http://localhost:4200"
echo "  • http://192.168.5.51:4200"
echo "  • http://primary.udom51.dei.isep.ipp.pt:4200"
echo ""
echo "Backend API:"
echo "  • https://localhost:7166/swagger"
echo ""
echo "Logs:"
echo "  • tail -f api.log"
echo "  • tail -f frontend.log"
echo ""
echo "Stop:"
echo "  • ./stop-all.sh"