#!/usr/bin/env bash
#
# run-api.sh - Startup script running backend API in background
# Usage:
#   ./run-api.sh

# Force skipping DB startup (like the .bat script)
SKIP_DB=1

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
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
dotnet dev-certs https --trust || echo "[WARN] Could not trust dev certs (requires GUI prompt)"

# Skipping Docker/DB startup
if [ "$SKIP_DB" -eq 1 ]; then
  echo "[INFO] SKIP_DB=1 detected; skipping Docker Compose step."
fi

# Find the project .csproj (prefer src/WebApi)
PROJECT_PATH=""
if [ -d "src/WebApi" ]; then
  PROJECT_PATH=$(find src/WebApi -maxdepth 3 -name "*.csproj" -print -quit || true)
fi
if [ -z "$PROJECT_PATH" ]; then
  PROJECT_PATH=$(find src -maxdepth 3 -name "*.csproj" -print -quit || true)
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
dotnet clean "$PROJECT_PATH" --force || echo "[WARN] dotnet clean failed, continuing..."

echo "Building project..."
if ! dotnet build "$PROJECT_PATH"; then
  echo "[ERROR] dotnet build failed. Exiting."
  exit 1
fi

# -------------------------------
# Start the API in background
# -------------------------------
echo "Starting the API (HTTPS launch profile) in background..."

URL_ARGS="http://localhost:5137;https://localhost:7166"
LOG_FILE="$ROOT_DIR/api.log"

# Run dotnet in background using nohup
nohup dotnet run --no-build --project "$PROJECT_PATH" --launch-profile https --urls "$URL_ARGS" \
  > "$LOG_FILE" 2>&1 &

API_PID=$!
echo "[INFO] API started in background with PID=${API_PID}"
echo "[INFO] Logs are being written to $LOG_FILE"

echo ""
echo "The API is running in the background."
echo "Access the following links:"
echo "https://localhost:7166/swagger"
echo "http://localhost:5137/swagger"
echo ""
