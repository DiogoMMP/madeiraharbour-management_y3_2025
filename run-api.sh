#!/usr/bin/env bash
set -euo pipefail

#
# run-api.sh - Startup script running backend API in background
# (Conexão Direta ao PostgreSQL)
# Usage:
#   ./run-api-nodocker.sh
#

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# Parse optional arguments and environment overrides
# - If user passes 'production' as the first arg, run in Production
# - If user passes '--bind-all', we will bind Kestrel to 0.0.0.0 for external access
# - If user passes '--urls' or --urls="...", forward it to dotnet run and export ASPNETCORE_URLS
# - Alternatively, set FORCE_PRODUCTION=1 or BIND_ALL=1 in the environment before calling the script
# We'll also collect a user project arg (the first non-flag token) separately later
FORCE_PRODUCTION="${FORCE_PRODUCTION:-0}"
FORCE_DEVELOPMENT="${FORCE_DEVELOPMENT:-0}"
FORCE_STAGING="${FORCE_STAGING:-0}"
BIND_ALL="${BIND_ALL:-0}"
DOTNET_URLS="${DOTNET_URLS:-}"
# We'll also collect a user project arg (the first non-flag token) separately later
USER_PROJECT_ARG=""

# Iterate args to detect keywords and --urls. We also capture the first non-flag as USER_PROJECT_ARG
POSITIONAL=()
while [[ $# -gt 0 ]]; do
  case $1 in
    production|prod)
      FORCE_PRODUCTION=1
      shift
      ;;
    staging)
      FORCE_STAGING=1
      shift
      ;;
    dev|development)
      FORCE_DEVELOPMENT=1
      shift
      ;;
    --bind-all|-b)
      BIND_ALL=1
      shift
      ;;
    --urls)
      # support: --urls "http://0.0.0.0:5137"
      shift
      DOTNET_URLS="$1"
      shift
      ;;
    --urls=*)
      DOTNET_URLS="${1#*=}"
      shift
      ;;
    --*)
      # unknown flag, keep for later if needed
      POSITIONAL+=("$1")
      shift
      ;;
    *)
      # first non-flag token is treated as USER_PROJECT_ARG if not set
      if [ -z "$USER_PROJECT_ARG" ]; then
        USER_PROJECT_ARG="$1"
      else
        POSITIONAL+=("$1")
      fi
      shift
      ;;
  esac
done

# restore positional params if needed
set -- "${POSITIONAL[@]:-}"

# Allow environment overrides to take precedence
if [ -n "${FORCE_PRODUCTION_ENV:-}" ] && [ "${FORCE_PRODUCTION_ENV}" = "1" ]; then
  FORCE_PRODUCTION=1
fi
if [ -n "${BIND_ALL_ENV:-}" ] && [ "${BIND_ALL_ENV}" = "1" ]; then
  BIND_ALL=1
fi
if [ -n "${DOTNET_URLS_ENV:-}" ] && [ -n "${DOTNET_URLS_ENV}" ]; then
  DOTNET_URLS="${DOTNET_URLS_ENV}"
fi

# ===== NEW: determine ASPNETCORE_ENVIRONMENT =====
# Priority (highest first): explicit env var > explicit flags (production/staging/dev) > default to Production
if [ "$FORCE_PRODUCTION" = "1" ]; then
  export ASPNETCORE_ENVIRONMENT=Production
elif [ "$FORCE_DEVELOPMENT" = "1" ]; then
  export ASPNETCORE_ENVIRONMENT=Development
elif [ "$FORCE_STAGING" = "1" ]; then
  export ASPNETCORE_ENVIRONMENT=Staging
else
  # If user already set ASPNETCORE_ENVIRONMENT externally, keep it. Otherwise default to Production
  if [ -z "${ASPNETCORE_ENVIRONMENT+x}" ] || [ -z "${ASPNETCORE_ENVIRONMENT}" ]; then
    export ASPNETCORE_ENVIRONMENT=Production
  fi
fi

# If FORCE_PRODUCTION was set earlier in original script, keep compatibility (no-op now)
# if [ "$FORCE_PRODUCTION" = "1" ]; then
#   export ASPNETCORE_ENVIRONMENT=Production
# fi

# If BIND_ALL is set and the user didn't supply explicit URLs, set default URLs
if [ "$BIND_ALL" = "1" ] && [ -z "$DOTNET_URLS" ]; then
  DOTNET_URLS="http://0.0.0.0:5137;https://0.0.0.0:7166"
fi

# If DOTNET_URLS present, export ASPNETCORE_URLS so both env and dotnet run receive it
if [ -n "$DOTNET_URLS" ]; then
  export ASPNETCORE_URLS="$DOTNET_URLS"
fi

# Prepare array for passing --urls to dotnet run (avoid unbound variable with set -u)
DOTNET_RUN_URL_ARG=()

echo "[INFO] ASPNETCORE_ENVIRONMENT=${ASPNETCORE_ENVIRONMENT}"
if [ -n "${ASPNETCORE_URLS+x}" ] && [ -n "${ASPNETCORE_URLS}" ]; then
  echo "[INFO] ASPNETCORE_URLS=${ASPNETCORE_URLS}"
fi

echo "================================"
echo "LEI SEM5 PI - Startup Script (sh, background)"
echo "(Conexão Direta ao PostgreSQL)"
echo "================================"

echo "Checking for required tools: dotnet"

if ! command -v dotnet >/dev/null 2>&1; then
  echo "[ERROR] dotnet not found in PATH. Install the .NET SDK and try again."
  exit 1
fi

# Trust development HTTPS certificates (equivalent to .bat)
echo "Trusting development HTTPS certificates..."
dotnet dev-certs https --trust 2>/dev/null || echo "[WARN] Could not trust dev certs (may require GUI prompt or sudo)"

echo ""
echo "ATTENTION: The Docker logic for database startup has been removed."
echo "This script assumes the PostgreSQL database is already running and accessible."
echo "Ensure your connection string in the .NET project is configured for a direct connection."
echo ""

# Allow an optional argument to force the project to run (path or keyword: api|integration)
USER_PROJECT_ARG="${1:-}"
if [ -n "$USER_PROJECT_ARG" ]; then
  echo "[INFO] User requested project arg: $USER_PROJECT_ARG"
fi

# Find the project .csproj (prefer src/WebApi/Api)
PROJECT_PATH=""
# If user specified an explicit path to a .csproj, prefer it
if [ -n "$USER_PROJECT_ARG" ] && [[ "$USER_PROJECT_ARG" == *.csproj ]]; then
  if [ -f "$USER_PROJECT_ARG" ]; then
    PROJECT_PATH="$USER_PROJECT_ARG"
  else
    echo "[WARN] Provided .csproj path does not exist: $USER_PROJECT_ARG"
  fi
fi

# If user specified 'api' or 'integration' choose accordingly
if [ -z "$PROJECT_PATH" ] && [ -n "$USER_PROJECT_ARG" ]; then
  case "$USER_PROJECT_ARG" in
    api)
      PROJECT_PATH=$(find src/WebApi/Api -maxdepth 2 -name "*.csproj" -print -quit 2>/dev/null || true)
      ;;
    integration)
      PROJECT_PATH=$(find src/WebApi/Integration -maxdepth 2 -name "*.csproj" -print -quit 2>/dev/null || true)
      ;;
    *)
      # no-op, continue with discovery
      ;;
  esac
fi

# Prefer the Api project explicitly if no user override
if [ -z "$PROJECT_PATH" ] && [ -d "src/WebApi/Api" ]; then
  PROJECT_PATH=$(find src/WebApi/Api -maxdepth 2 -name "*.csproj" -print -quit 2>/dev/null || true)
fi

# If not found, prefer any project under src/WebApi that is not an Integration test project
if [ -z "$PROJECT_PATH" ] && [ -d "src/WebApi" ]; then
  PROJECT_PATH=$(find src/WebApi -maxdepth 3 -type f -name "*.csproj" ! -path "*/Integration/*" -print -quit 2>/dev/null || true)
fi

# Final fallback: pick any .csproj under src
if [ -z "$PROJECT_PATH" ] && [ -d "src" ]; then
  PROJECT_PATH=$(find src -maxdepth 3 -name "*.csproj" -print -quit 2>/dev/null || true)
fi

if [ -z "$PROJECT_PATH" ]; then
  echo "[ERROR] Could not find any .csproj under src or src/WebApi. You can pass a path or 'api'/'integration' as the first argument to this script to select a project explicitly."
  exit 1
fi

# If the selected project looks like an Integration project, warn the user
if echo "$PROJECT_PATH" | grep -qi "integration"; then
  echo "[WARN] Selected project appears to be an Integration test project: $PROJECT_PATH"
  echo "[WARN] Integration projects often do not start the public API endpoints. If you expected the API, consider running the Api project instead:"
  echo "       ./run-api.sh api"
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

# Determine if the project contains launchSettings.json so we can safely pass --launch-profile
PROJECT_DIR="$(dirname "$PROJECT_PATH")"
LAUNCH_FILE="$PROJECT_DIR/Properties/launchSettings.json"

LAUNCH_ARG=""
if [ -f "$LAUNCH_FILE" ]; then
  echo "[INFO] Found launchSettings: $LAUNCH_FILE"
  # Only use launch profile when the environment is Development and the environment was not forced via flags
  if [ "$ASPNETCORE_ENVIRONMENT" = "Development" ]; then
    echo "[INFO] Using launch profile for Development run"
    LAUNCH_ARG="--launch-profile https"
  else
    echo "[INFO] Skipping launch profile because ASPNETCORE_ENVIRONMENT=$ASPNETCORE_ENVIRONMENT"
    LAUNCH_ARG=""
  fi
else
  echo "[WARN] launchSettings.json not found at $LAUNCH_FILE. Starting without --launch-profile."
  LAUNCH_ARG=""
fi

# If ASPNETCORE_URLS (or DOTNET_URLS) is explicitly set (or BIND_ALL used), do not use the launch profile
# because launchSettings' applicationUrl (localhost) can override network bindings.
if [ -n "${ASPNETCORE_URLS+x}" ] && [ -n "${ASPNETCORE_URLS}" ]; then
  echo "[INFO] ASPNETCORE_URLS is set; ignoring launch profile to avoid localhost-only binding"
  LAUNCH_ARG=""
fi

# If DOTNET_URLS is set, prefer passing it explicitly to dotnet run
if [ -n "$DOTNET_URLS" ]; then
  DOTNET_RUN_URL_ARG=("--urls" "$DOTNET_URLS")
fi

# Run dotnet in background using nohup
# If DOTNET_RUN_URL_ARG is set, include it; otherwise run without --urls to allow launch profile in Dev
if [ ${#DOTNET_RUN_URL_ARG[@]} -gt 0 ]; then
  nohup env ASPNETCORE_ENVIRONMENT="$ASPNETCORE_ENVIRONMENT" dotnet run --no-build --project "$PROJECT_PATH" "${DOTNET_RUN_URL_ARG[@]}" $LAUNCH_ARG \
    > "$LOG_FILE" 2>&1 &
else
  nohup env ASPNETCORE_ENVIRONMENT="$ASPNETCORE_ENVIRONMENT" dotnet run --no-build --project "$PROJECT_PATH" $LAUNCH_ARG \
    > "$LOG_FILE" 2>&1 &
fi

API_PID=$!

# Save the PID for potential later use (e.g., by a stop script)
echo $API_PID > "$ROOT_DIR/api.pid"
echo "[INFO] PID saved to $ROOT_DIR/api.pid"

echo "[INFO] API process started with PID=${API_PID}"
echo "[INFO] Logs are being written to $LOG_FILE"

# Wait up to 20s for Kestrel to report 'Now listening on' in the log and capture the listening URLs
echo "[INFO] Waiting for Kestrel to report listening URLs in the log (up to 20s)..."
LISTEN_MSG=""
for _ in $(seq 1 20); do
  if grep -E "Now listening on|Now listening on:|Now listening on https?://" "$LOG_FILE" >/dev/null 2>&1; then
    LISTEN_MSG=$(grep -E "Now listening on" -m 1 "$LOG_FILE" 2>/dev/null || true)
    break
  fi
  sleep 1
done

if [ -n "$LISTEN_MSG" ]; then
  echo "[INFO] Detected server bind message: $LISTEN_MSG"
else
  echo "[WARN] Could not detect Kestrel listening message in $LOG_FILE. Check the log for details: tail -n 200 $LOG_FILE"
fi

# Quick health checks for expected swagger endpoints
PROBE_OK=false
for url in "https://localhost:7166/swagger" "http://localhost:5137/swagger"; do
  if command -v curl >/dev/null 2>&1; then
    if curl -sSf -k "$url" >/dev/null 2>&1; then
      echo "[INFO] Health check succeeded: $url"
      PROBE_OK=true
      break
    else
      echo "[DEBUG] Health check failed for $url"
    fi
  else
    echo "[WARN] 'curl' not available to run health checks. Inspect $LOG_FILE manually."
    break
  fi
done

if [ "$PROBE_OK" = false ]; then
  echo "[WARN] Health checks failed for default swagger endpoints. Possible causes: app didn't bind to expected ports, it's still starting, or it's using different URLs. Inspect $LOG_FILE and ensure the API project exposes swagger at /swagger."
  echo "[INFO] To debug: tail -f $LOG_FILE"
fi

echo ""
echo "The API is running in the background."
echo "Access the following links:"
echo "  https://localhost:7166/swagger"
echo "  http://localhost:5137/swagger"
echo ""
echo "[OK] Done."
