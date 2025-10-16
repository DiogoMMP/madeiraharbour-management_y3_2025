#!/usr/bin/env bash
set -euo pipefail

# run-api.sh - POSIX/Bash startup script equivalent of run-api.bat
# Usage:
#   ./run-api.sh           # try to start DB with docker compose if available
#   ./run-api.sh --skip-db # skip docker compose / DB startup
# Notes:
# - Opens the Swagger UI in the default browser (xdg-open/open) when available.
# - This script attempts to start systemd/docker if possible, but does not install Docker.
# - Make executable with: chmod +x run-api.sh

dotnet dev-certs https --trust

SKIP_DB=0
if [ "${1:-}" = "--skip-db" ]; then
  SKIP_DB=1
fi

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

echo "================================"
echo "LEI SEM5 PI - Startup Script (sh)"
echo "================================"

echo "Checking for required tools: docker and dotnet"

if ! command -v dotnet >/dev/null 2>&1; then
  echo "[ERROR] dotnet not found in PATH. Install the .NET SDK and try again."
  exit 1
fi

if [ "$SKIP_DB" -eq 1 ]; then
  echo "[INFO] SKIP_DB=1 detected; skipping Docker Compose step."
else
  if command -v docker >/dev/null 2>&1; then
    echo "docker found. Checking daemon connectivity..."
    if ! docker info >/dev/null 2>&1; then
      echo "[WARN] Docker daemon not reachable. Will attempt to start it if possible."
      # Try systemctl (Linux) to start docker daemon if available
      if command -v systemctl >/dev/null 2>&1; then
        echo "[INFO] Trying to start docker via systemctl..."
        sudo systemctl start docker || true
      fi

      # Wait for docker to become available up to DOCKER_WAIT_MAX seconds
      DOCKER_WAIT_MAX=120
      DOCKER_WAIT=0
      while ! docker info >/dev/null 2>&1; do
        DOCKER_WAIT=$((DOCKER_WAIT + 2))
        if [ "$DOCKER_WAIT" -ge "$DOCKER_WAIT_MAX" ]; then
          echo "[WARN] Docker did not become available after ${DOCKER_WAIT_MAX}s. Proceeding without DB."
          SKIP_DB=1
          break
        fi
        sleep 2
      done
    else
      echo "[OK] Docker daemon reachable."
    fi

    if [ "$SKIP_DB" -eq 0 ]; then
      echo "Starting PostgreSQL with Docker Compose (if not already running)..."
      if docker compose up -d; then
        echo "[OK] Docker Compose up executed."
      else
        echo "[WARN] docker compose up -d failed. Proceeding without DB."
        SKIP_DB=1
      fi
    fi
  else
    echo "[WARN] docker CLI not found; proceeding without DB (set --skip-db to skip explicitly)."
    SKIP_DB=1
  fi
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

# Pre-build to reduce runtime startup latency
echo "Building project (pre-build)..."
if ! dotnet build "$PROJECT_PATH"; then
  echo "[WARN] dotnet build failed — continuing to run (may fail)."
fi

# Start the API in background (nohup/setsid) so this script can continue polling
# Prefer nohup to detach; logs redirect to run-api.log
API_LOG="run-api.log"
rm -f "$API_LOG"

echo "Starting the API (HTTPS launch profile) in background..."
# Use setsid if available to detach properly; otherwise use nohup
if command -v setsid >/dev/null 2>&1; then
  setsid dotnet run --no-build --project "$PROJECT_PATH" --launch-profile https >"$API_LOG" 2>&1 &
  API_PID=$!
elif command -v nohup >/dev/null 2>&1; then
  nohup dotnet run --no-build --project "$PROJECT_PATH" --launch-profile https >"$API_LOG" 2>&1 &
  API_PID=$!
else
  dotnet run --no-build --project "$PROJECT_PATH" --launch-profile https >"$API_LOG" 2>&1 &
  API_PID=$!
fi

echo "API started (pid=$API_PID); logs -> $API_LOG"

# Wait for Swagger to be available (HTTPS preferred). Poll up to SWAGGER_WAIT_MAX seconds.
SWAGGER_WAIT_MAX=5
SWAGGER_WAIT=0
SWAGGER_HTTPS_URL="https://localhost:7166/swagger"
SWAGGER_HTTP_URL="http://localhost:5137/swagger"

echo "Waiting for Swagger at $SWAGGER_HTTPS_URL (timeout ${SWAGGER_WAIT_MAX}s)..."
while true; do
  # Use curl if available, otherwise use wget, otherwise try python3
  if command -v curl >/dev/null 2>&1; then
    if curl -ksSf "$SWAGGER_HTTPS_URL" >/dev/null 2>&1; then
      echo "[OK] Swagger HTTPS is available"
      OPEN_URL="$SWAGGER_HTTPS_URL"
      break
    fi
  elif command -v wget >/dev/null 2>&1; then
    if wget -qO- --no-check-certificate "$SWAGGER_HTTPS_URL" >/dev/null 2>&1; then
      echo "[OK] Swagger HTTPS is available (wget)"
      OPEN_URL="$SWAGGER_HTTPS_URL"
      break
    fi
  else
    # fallback: try python
    if command -v python3 >/dev/null 2>&1; then
      python3 - <<'PY' || true
import sys, ssl, urllib.request
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE
try:
    r = urllib.request.urlopen('"$SWAGGER_HTTPS_URL"', timeout=2, context=ctx)
    if r.getcode() == 200:
        sys.exit(0)
except:
    sys.exit(1)
PY
      if [ $? -eq 0 ]; then
        echo "[OK] Swagger HTTPS is available (python)"
        OPEN_URL="$SWAGGER_HTTPS_URL"
        break
      fi
    fi
  fi

  SWAGGER_WAIT=$((SWAGGER_WAIT+1))
  if [ "$SWAGGER_WAIT" -ge "$SWAGGER_WAIT_MAX" ]; then
    echo "[WARN] Swagger HTTPS did not respond within ${SWAGGER_WAIT_MAX}s; trying HTTP fallback"
    # test HTTP
    if command -v curl >/dev/null 2>&1; then
      if curl -sSf "$SWAGGER_HTTP_URL" >/dev/null 2>&1; then
        OPEN_URL="$SWAGGER_HTTP_URL"
        break
      fi
    elif command -v wget >/dev/null 2>&1; then
      if wget -qO- "$SWAGGER_HTTP_URL" >/dev/null 2>&1; then
        OPEN_URL="$SWAGGER_HTTP_URL"
        break
      fi
    fi

    # no swagger found; open HTTP fallback URL anyway
    OPEN_URL="$SWAGGER_HTTP_URL"
    break
  fi

  sleep 1
done

# Open the URL in the default browser
echo "Opening $OPEN_URL in the default browser..."
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$OPEN_URL" >/dev/null 2>&1 || true
elif command -v gnome-open >/dev/null 2>&1; then
  gnome-open "$OPEN_URL" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "$OPEN_URL" >/dev/null 2>&1 || true
else
  echo "Please open $OPEN_URL in your browser (no suitable open command found)."
fi

echo "Done. API pid: $API_PID"
exit 0

