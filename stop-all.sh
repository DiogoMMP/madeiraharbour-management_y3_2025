#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "Stopping Backend and Frontend processes..."

# Stop backend
if [ -f "api.pid" ]; then
    API_PID=$(cat api.pid)
    if kill -0 "$API_PID" >/dev/null 2>&1; then
        echo "[INFO] Stopping Backend API (PID $API_PID)..."
        kill "$API_PID"
    fi
    rm -f api.pid
else
    echo "[INFO] No backend PID file found."
fi

# Stop frontend
if [ -f "frontend.pid" ]; then
    FRONTEND_PID=$(cat frontend.pid)
    if kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
        echo "[INFO] Stopping Frontend (PID $FRONTEND_PID)..."
        kill "$FRONTEND_PID"
    fi
    rm -f frontend.pid
else
    echo "[INFO] No frontend PID file found."
fi

echo "All processes stopped."
