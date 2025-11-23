#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Clean up any existing PID files and processes
if [ -f "api.pid" ] || [ -f "frontend.pid" ]; then
    echo "Found existing PID files. Stopping any running processes first..."
    # Assuming stop-all.sh exists and is executable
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
echo "Starting Backend API in background (Staging Environment)"
echo "================================"

BACKEND_SCRIPT="./run-api.sh"

if [ ! -x "$BACKEND_SCRIPT" ]; then
  echo "Error: $BACKEND_SCRIPT not found or not executable."
  exit 1
fi

# Chamada corrigida: O run-api.sh agora define Staging como padrão.
# O argumento 'staging' foi removido para evitar redundância, mas '--bind-all' é mantido
# para garantir que o Kestrel se ligue a 0.0.0.0.
nohup "$BACKEND_SCRIPT" --bind-all > "$SCRIPT_DIR/api.log" 2>&1 &
API_PID=$!
echo $API_PID > "$SCRIPT_DIR/api.pid"
echo "[INFO] Backend API started in background with PID=${API_PID}"
echo "[INFO] Backend logs: tail -f $SCRIPT_DIR/api.log"

sleep 3

echo ""
echo "================================"
echo "Services Running"
echo "================================"
echo ""
echo "Backend API:"
echo "  • https://localhost:7166/swagger"
echo ""
echo "Logs:"
echo "  • tail -f api.log"
echo ""
echo "Stop:"
echo "  • ./stop-all.sh"
