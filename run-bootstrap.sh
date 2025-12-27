#!/bin/bash

# =====================================
# LEI SEM5 PI - Bootstrap Seeder Script
# (Conexão Direta ao PostgreSQL)
# =====================================

# Enable immediate exit on error
set -e

# Variables
PROJECT="src/Bootstrap.Seeder/Bootstrap.Seeder.csproj"

# Function to display error messages and exit
error_exit() {
    echo ""
    echo "[ERROR] $1" 1>&2
    exit 1
}

# -------------------------------------
# 1. Tool Check
# -------------------------------------

echo ""
echo "Checking for required tool: dotnet..."

# Check for dotnet
if ! command -v dotnet &> /dev/null; then
    error_exit "'dotnet' was not found in PATH. Please install the .NET SDK."
fi
echo "[OK] 'dotnet' found."

# -------------------------------------
# 2. Database Connection Check (Placeholder)
# -------------------------------------

echo ""
echo "ATTENTION: This script assumes the PostgreSQL database is already running and accessible."
echo "The original script's Docker logic has been removed."
echo "Ensure your connection string in the .NET project is configured for a direct connection."
# A verificação de conexão real exigiria credenciais e ferramentas como 'psql', 
# o que não é ideal para um script genérico. Apenas avisamos o utilizador.

# -------------------------------------
# 3. .NET Project Processing
# -------------------------------------

echo ""
# Check if project file exists
if [ ! -f "$PROJECT" ]; then
    error_exit "Project not found: $PROJECT. Please ensure the path is correct."
fi
echo "Found project: $PROJECT"

# Add dotnet clean before build
echo "Cleaning project..."
if ! dotnet clean "$PROJECT"; then
    error_exit "dotnet clean failed."
fi

echo "Building project..."
if ! dotnet build "$PROJECT"; then
    error_exit "dotnet build failed."
fi

echo "Running the Seeder process..."
# Capture the exit code of dotnet run
if dotnet run --no-build --project "$PROJECT"; then
    EXIT_CODE=0
else
    EXIT_CODE=$?
fi

if [ $EXIT_CODE -eq 0 ]; then
    echo ""
    echo "[OK] Seeder process finished successfully."
else
    echo ""
    error_exit "dotnet run (Seeder) failed with exit code $EXIT_CODE."
fi

# -------------------------------------
# 4. Run Node.js bootstrap (MongoDB)
# -------------------------------------

echo ""
echo "Running the Node.js bootstrap (MongoDB)..."

# Check for npm
if ! command -v npm &> /dev/null; then
    error_exit "'npm' was not found in PATH. Please install Node.js (npm)."
fi

# Run the Node bootstrap by changing into Backend_node and running npm there (subshell)
# This mirrors the Windows batch approach (cd into Backend_node then run npm)
if (cd Backend_node && npm run seed:mongo); then
    echo ""
    echo "[OK] Node.js bootstrap (MongoDB) finished successfully."
else
    error_exit "Node.js bootstrap failed."
fi

# Make the script executable
chmod +x /home/ubuntu/run-seeder-direct.sh
