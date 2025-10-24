#!/usr/bin/env bash
#
# run-api.sh - POSIX/Bash startup script equivalent of run-api.bat
# Usage:
#   ./run-api.sh           # try to start DB with docker compose if available
#   ./run-api.sh --skip-db # skip docker compose / DB startup
# Notes:
# - This script attempts to start systemd/docker if possible, but does not install Docker.
# - Make executable with: chmod +x run-api.sh

# IMPORTANT: Ensure this script has Unix-style line endings (LF).
# If you are editing this file on Windows, use an editor that supports Unix line endings (e.g., VS Code, Notepad++).
# You can convert it using: sed -i 's/\r$//' run-api-corrected.sh

# Trust development HTTPS certificates
# For WSL/Linux, dotnet dev-certs https --trust might require browser-specific steps or not integrate fully.
# If issues persist, consider manually importing the certificate into your browser\'s trust store.
dotnet dev-certs https --trust || true # Allow this command to fail without stopping the script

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
      # Attempt to stop and remove existing containers to free up ports
      echo "[INFO] Attempting to stop and remove existing Docker Compose containers to free port 5433..."
      docker compose down -v || true # Use -v to remove named volumes, ensuring a clean state
      
      # Also try to kill any process holding port 5433 directly if docker compose down doesn't work
      if lsof -i :5433 -t >/dev/null; then
        echo "[WARN] Port 5433 is still in use after docker compose down. Attempting to kill process..."
        kill -9 $(lsof -i :5433 -t) || true
        sleep 2 # Give some time for the port to be released
      fi

      if docker compose up -d; then
        echo "[OK] Docker Compose up executed."
      else
        echo "[WARN] docker compose up -d failed. Proceeding without DB. Check if port 5433 is in use or try restarting Docker."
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

# Add dotnet clean before build as requested
echo "Cleaning project..."
# Use --force to try and resolve NETSDK1064 issues during clean/restore
# Also explicitly run dotnet restore before clean and build to ensure packages are present
if ! dotnet restore "$PROJECT_PATH"; then
  echo "[ERROR] dotnet restore failed. Exiting."
  exit 1
fi

if ! dotnet clean "$PROJECT_PATH" --force; then
  echo "[WARN] dotnet clean failed. Continuing with build, but issues might persist."
fi

echo "Building project..."
if ! dotnet build "$PROJECT_PATH"; then
  echo "[ERROR] dotnet build failed. Exiting."
  exit 1
fi

# Start the API in a new terminal window
echo "Starting the API (HTTPS launch profile) in a new terminal window..."
# Use a common terminal emulator to open a new window.
# The \'exec bash\' ensures the new terminal stays open after the dotnet process exits.
# If none of these are found, a warning will be printed.
(xterm -e "dotnet run --no-build --project \"$PROJECT_PATH\" --launch-profile https; exec bash" &) || \
(gnome-terminal -- bash -c "dotnet run --no-build --project \"$PROJECT_PATH\" --launch-profile https; exec bash" &) || \
(konsole --noclose -e "dotnet run --no-build --project \"$PROJECT_PATH\" --launch-profile https; exec bash" &) || \
(echo "[WARN] No suitable terminal emulator found to open new window. API might not start.")

# Display clickable links in the console
echo ""
echo "The API has been started. Please access the following links:"
echo "https://localhost:7166/swagger"
echo "http://localhost:5137/swagger"
echo ""

echo "[OK] Done."

# Keep the main script window open until manually closed
read -p "read -p ‘Press Enter to exit...’"
