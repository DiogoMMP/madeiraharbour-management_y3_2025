#!/usr/bin/env bash
set -euo pipefail

# Get the script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "Stopping all Backend processes (.NET + Node.js)..."

# Function to kill a process and all its children recursively
kill_process_tree() {
    local pid=$1
    local children=$(pgrep -P "$pid" 2>/dev/null || true)

    for child in $children; do
        kill_process_tree "$child"
    done

    if kill -0 "$pid" 2>/dev/null; then
        echo "[INFO] Killing process $pid"
        kill -9 "$pid" 2>/dev/null || true
    fi
}

# ---------------------------------------------------------
# Stop .NET Backend API
# ---------------------------------------------------------
if [ -f "api-dotnet.pid" ]; then
    API_PID=$(cat api-dotnet.pid)
    if kill -0 "$API_PID" 2>/dev/null; then
        echo "[INFO] Stopping .NET API and its process tree (PID $API_PID)..."
        kill_process_tree "$API_PID"
        sleep 1
    fi
    rm -f api-dotnet.pid
else
    echo "[INFO] No .NET API PID file found. Cleaning up any remaining dotnet processes..."
fi
# Ensure all dotnet run instances are gone
pkill -f "dotnet.*run" 2>/dev/null || true

# ---------------------------------------------------------
# Stop Node.js Backend
# ---------------------------------------------------------
if [ -f "api-node.pid" ]; then
    NODE_PID=$(cat api-node.pid)
    if kill -0 "$NODE_PID" 2>/dev/null; then
        echo "[INFO] Stopping Node.js Backend and its process tree (PID $NODE_PID)..."
        kill_process_tree "$NODE_PID"
        sleep 1
    fi
    rm -f api-node.pid
else
    echo "[INFO] No Node.js PID file found. Cleaning up any remaining node processes..."
fi
# Ensure all node processes related to your project are gone
pkill -f "node.*index.js" 2>/dev/null || true
pkill -f "node.*server.js" 2>/dev/null || true

# ---------------------------------------------------------
# Nuclear option: Clean up build artifacts and compilers
# ---------------------------------------------------------
echo "[INFO] Running final cleanup of compilers and background services..."
pkill -f "VBCSCompiler" 2>/dev/null || true
pkill -f "tsc" 2>/dev/null || true

echo "All services stopped successfully."