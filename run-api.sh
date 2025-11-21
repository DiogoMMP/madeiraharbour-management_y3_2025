#!/usr/bin/env bash
set -euo pipefail

#
# run-api.sh - Startup script running backend API in background
# Usage:
#   ./run-api.sh [--skip-db]

# Force skipping DB startup (like the .bat script)
SKIP_DB=1

# Allow command-line override
if [[ "${1:-}" == "--skip-db" ]]; then
  SKIP_DB=1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "================================"
echo "LEI SEM5 PI - Startup Script (sh, background)"
echo "================================"

echo "Checking for required tools: dotnet"

if ! command -v dotnet >/dev/null 2>&1; then
  echo "[ERROR] dotnet not found in PATH. Install the .NET SDK and try again."
  exit 1
fi

# Trust development HTTPS certificates (equivalent to .bat)
echo "Trusting development HTTPS certificates..."
dotnet dev-certs https --trust 2>/dev/null || echo "[WARN] Could not trust dev certs (may require GUI prompt or sudo)"

# Skipping Docker/DB startup
if [[ "$SKIP_DB" -eq 1 ]]; then
  echo "[INFO] SKIP_DB=1 detected; skipping Docker Compose step."
else
  # Docker logic would go here if needed
  echo "[INFO] Checking for Docker..."
  if command -v docker >/dev/null 2>&1; then
    if docker info >/dev/null 2>&1; then
      echo "[OK] Docker daemon available."
      echo "Starting PostgreSQL with Docker Compose..."
      docker compose up -d || {
        echo "[ERROR] Failed to run 'docker compose up -d'"
        exit 1
      }
      echo "[OK] Docker Compose command completed."
    else
      echo "[WARN] Docker found but daemon not running. Start Docker manually or use SKIP_DB=1"
    fi
  else
    echo "[WARN] Docker not found. Skipping database startup."
  fi
fi

# Find the project .csproj (prefer src/WebApi)
PROJECT_PATH=""
if [ -d "src/WebApi" ]; then
  PROJECT_PATH=$(find src/WebApi -maxdepth 3 -name "*.csproj" -print -quit 2>/dev/null || true)
fi
if [ -z "$PROJECT_PATH" ] && [ -d "src" ]; then
  PROJECT_PATH=$(find src -maxdepth 3 -name "*.csproj" -print -quit 2>/dev/null || true)
fi

if [ -z "$PROJECT_PATH" ]; then
  echo "[ERROR] Could not find any .csproj under src or src/WebApi."
  exit 1
fi

echo "Found project: $PROJECT_PATH"

# Restore, clean, build
echo "Restoring packages..."
if ! dotnet restore "$PROJECT_PATH"; then
  echo "[ERROR] dotnet restore failed. Exiting."
  exit 1
fi

echo "Cleaning project..."
if ! dotnet clean "$PROJECT_PATH"; then
  echo "[WARN] dotnet clean failed, continuing..."
fi

echo "Building project..."
if ! dotnet build "$PROJECT_PATH"; then
  echo "[ERROR] dotnet build failed. Exiting."
  exit 1
fi

# -------------------------------
# Start the API in background
# -------------------------------
echo "Starting the API (HTTPS launch profile) in background..."

LOG_FILE="$ROOT_DIR/api.log"

# Run dotnet in background using nohup
# Note: --urls argument may not work with --launch-profile, so remove one or the other
nohup dotnet run --no-build --project "$PROJECT_PATH" --launch-profile https \
  > "$LOG_FILE" 2>&1 &

API_PID=$!

# IMPORTANT: Don't save PID here since start-all.sh will save it
echo "[INFO] API process started with PID=${API_PID}"
echo "[INFO] Logs are being written to $LOG_FILE"

# If run directly (not from start-all.sh), save the PID
if [ ! -f "$ROOT_DIR/api.pid" ]; then
    echo $API_PID > "$ROOT_DIR/api.pid"
    echo "[INFO] PID saved to $ROOT_DIR/api.pid"
fi


echo ""
echo "The API is running in the background."
echo "Access the following links:"
echo "  https://localhost:7166/swagger"
echo "  http://localhost:5137/swagger"
echo ""
echo "[OK] Done."