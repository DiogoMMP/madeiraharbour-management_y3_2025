#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "Stopping Backend and Frontend processes..."

# Function to kill process tree
kill_process_tree() {
    local pid=$1
    local children=$(pgrep -P "$pid" 2>/dev/null || true)

    for child in $children; do
        kill_process_tree "$child"
    done

    if kill -0 "$pid" 2>/dev/null; then
        echo "[INFO] Killing process $pid"
        kill "$pid" 2>/dev/null || true
    fi
}

# Stop backend (kill the entire process tree)
if [ -f "api.pid" ]; then
    API_PID=$(cat api.pid)
    if kill -0 "$API_PID" 2>/dev/null; then
        echo "[INFO] Stopping Backend API and all child processes (PID $API_PID)..."
        kill_process_tree "$API_PID"
        # Also find and kill any remaining dotnet processes
        pkill -f "dotnet.*run" 2>/dev/null || true
        sleep 1
    fi
    rm -f api.pid
else
    echo "[INFO] No backend PID file found. Attempting to kill any dotnet processes..."
    pkill -f "dotnet.*run" 2>/dev/null || true
fi

# Stop frontend (kill the entire process tree)
if [ -f "frontend.pid" ]; then
    FRONTEND_PID=$(cat frontend.pid)
    if kill -0 "$FRONTEND_PID" 2>/dev/null; then
        echo "[INFO] Stopping Frontend and all child processes (PID $FRONTEND_PID)..."
        kill_process_tree "$FRONTEND_PID"
        # Also kill any remaining ng serve processes
        pkill -f "ng serve" 2>/dev/null || true
        sleep 1
    fi
    rm -f frontend.pid
else
    echo "[INFO] No frontend PID file found. Attempting to kill any ng serve processes..."
    pkill -f "ng serve" 2>/dev/null || true
fi

# Nuclear option: kill any remaining processes if they're still running
pkill -f "VBCSCompiler" 2>/dev/null || true
pkill -f "esbuild.*service" 2>/dev/null || true

echo "All processes stopped."