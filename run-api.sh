#!/usr/bin/env bash
set -euo pipefail

# =========================================================
# LEI SEM5 PI - Unified Startup Script (.NET + Node.js)
# =========================================================

# Setup directories
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# --- ENVIRONMENT SETUP ---
export ASPNETCORE_ENVIRONMENT=Staging
export FORCE_STAGING=1
export NODE_ENV="staging"

FORCE_PRODUCTION="${FORCE_PRODUCTION:-0}"
BIND_ALL="${BIND_ALL:-0}"
DOTNET_URLS="${DOTNET_URLS:-}"
USER_PROJECT_ARG=""
NODE_PORT=3000

# Unified Argument Parsing
POSITIONAL=()
while [[ $# -gt 0 ]]; do
  case $1 in
    production|prod)
      FORCE_PRODUCTION=1
      export NODE_ENV="production"
      shift
      ;;
    staging|stage)
      export ASPNETCORE_ENVIRONMENT=Staging
      export FORCE_STAGING=1
      export NODE_ENV="staging"
      shift
      ;;
    --bind-all|-b)
      BIND_ALL=1
      shift
      ;;
    --urls)
      shift; DOTNET_URLS="$1"; shift
      ;;
    --urls=*)
      DOTNET_URLS="${1#*=}"; shift
      ;;
    --*)
      POSITIONAL+=("$1"); shift
      ;;
    *)
      if [ -z "$USER_PROJECT_ARG" ]; then
        USER_PROJECT_ARG="$1"
      else
        POSITIONAL+=("$1")
      fi
      shift
      ;;
  esac
done
set -- "${POSITIONAL[@]:-}"

# Finalize Environment Logic
if [ "${FORCE_PRODUCTION_ENV:-}" = "1" ]; then FORCE_PRODUCTION=1; fi
if [ "$FORCE_PRODUCTION" = "1" ]; then
  export ASPNETCORE_ENVIRONMENT=Production
  export FORCE_STAGING=0
  export NODE_ENV="production"
fi

# Define Bindings
if [ "$BIND_ALL" = "1" ]; then
  export HOST="0.0.0.0"
  if [ -z "$DOTNET_URLS" ]; then
    DOTNET_URLS="http://0.0.0.0:5137;https://0.0.0.0:7166"
  fi
fi

if [ -n "$DOTNET_URLS" ]; then
  export ASPNETCORE_URLS="$DOTNET_URLS"
fi

# --- TOOL CHECKS ---
echo "Checking for required tools: dotnet, node, npm"
if ! command -v dotnet >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] dotnet or node not found."
  exit 1
fi

# --- CLEANUP PREVIOUS PROCESSES ---
echo "[INFO] Cleaning up previous instances..."
pkill -f "dotnet run" || true
pkill -f "node dist/index.js" || true
sleep 1

# =========================================================
# SECTION 1: DOTNET API
# =========================================================
echo "Configuring Dotnet API..."
dotnet dev-certs https --trust 2>/dev/null || true

# Project Discovery
PROJECT_PATH=""
if [ -z "$PROJECT_PATH" ] && [ -d "src/WebApi/Api" ]; then
  PROJECT_PATH=$(find src/WebApi/Api -maxdepth 2 -name "*.csproj" -print -quit 2>/dev/null || true)
fi
if [ -z "$PROJECT_PATH" ]; then
  PROJECT_PATH=$(find src -maxdepth 3 -name "*.csproj" -print -quit 2>/dev/null || true)
fi

echo "Found project: $PROJECT_PATH"
dotnet restore "$PROJECT_PATH"
dotnet build "$PROJECT_PATH"

LOG_DOTNET="$ROOT_DIR/api.log"
LAUNCH_ARG="--no-launch-profile --environment Staging"
DOTNET_RUN_URL_ARG=()

if [ -n "$DOTNET_URLS" ]; then
    DOTNET_RUN_URL_ARG=("--urls" "$DOTNET_URLS")
else
    DOTNET_RUN_URL_ARG=("--urls" "https://0.0.0.0:7166;http://0.0.0.0:5137")
fi

echo "Starting .NET API in background..."
# Run dotnet in background using nohup and redirect to api.log
nohup dotnet run --no-build --project "$PROJECT_PATH" "${DOTNET_RUN_URL_ARG[@]}" $LAUNCH_ARG > "$LOG_DOTNET" 2>&1 &
echo $! > "$ROOT_DIR/api.pid"

# =========================================================
# SECTION 2: NODE.JS BACKEND
# =========================================================
echo "Configuring Node.js Backend..."
NODE_DIR="$ROOT_DIR/Backend_node"
NODE_LOG="$ROOT_DIR/api-node.log"
NODE_PID_FILE="$ROOT_DIR/api-node.pid"

if [ -d "$NODE_DIR" ]; then
    pushd "$NODE_DIR" > /dev/null

    # Preparation
    if [ ! -d "node_modules" ]; then
      echo "[INFO] Installing Node dependencies..."
      npm install --quiet
    fi

    echo "[INFO] Building Node project..."
    npm run build

    echo "Starting Node API in background..."
    # CRITICAL FIX: Ensure Node runs in background and redirects to api-node.log
    nohup node dist/index.js > "$NODE_LOG" 2>&1 &
    echo $! > "$NODE_PID_FILE"

    # Health Check
    echo "[INFO] Waiting for Node API to initialize (5s)..."
    sleep 5
    if command -v curl >/dev/null 2>&1; then
      if curl -sSf "http://localhost:$NODE_PORT" >/dev/null 2>&1; then
        echo "[OK] Node Health check succeeded."
      else
        echo "[WARN] Node started but health check failed. Check api-node.log"
      fi
    fi
    popd > /dev/null
else
    echo "[WARN] Node.js project directory not found at $NODE_DIR"
fi

# --- SUMMARY ---
echo ""
echo "========================================================="
echo "All processes initiated."
echo "---------------------------------------------------------"
echo "Dotnet API: https://vs354.dei.isep.ipp.pt:7166/swagger"
echo "Log:        tail -f api.log"
echo ""
echo "Node.js:    http://vs354.dei.isep.ipp.pt:3000/docs/swagger"
echo "Log:        tail -f api-node.log"
echo "========================================================="
echo "[OK] Done."