#!/bin/bash

# =====================================
# LEI SEM5 PI - Bootstrap Seeder Script
# =====================================

# Enable immediate exit on error
set -e

# Variables
PROJECT="src/Bootstrap.Seeder/Bootstrap.Seeder.csproj"
SKIP_DB="1" # Default: skip Docker Compose

# Function to display error messages and exit
error_exit() {
    echo ""
    echo "[ERROR] $1" 1>&2
    exit 1
}

# -------------------------------------
# 1. Argument Processing
# -------------------------------------

# Allow optional command-line flag: run-seeder.sh --run-db
if [ "$1" == "--run-db" ]; then
    SKIP_DB="0"
    echo "[INFO] --run-db argument detected. Database will be started."
fi

echo ""
echo "Checking for required tools: docker and dotnet..."

# -------------------------------------
# 2. Tool Check
# -------------------------------------

# Check for dotnet
if ! command -v dotnet &> /dev/null; then
    error_exit "'dotnet' was not found in PATH. Please install the .NET SDK."
fi
echo "[OK] 'dotnet' found."

# -------------------------------------
# 3. Docker Compose Management
# -------------------------------------

# allow skipping DB startup for users without Docker (set SKIP_DB=1 to skip)
if [ "$SKIP_DB" == "1" ]; then
    echo "[INFO] SKIP_DB=1 detected; skipping Docker Compose step."
    # Corresponds to goto :skip_docker in the original script
else
    # Check for docker
    if ! command -v docker &> /dev/null; then
        echo "[WARN] 'docker' not found in PATH - continuing (you can set SKIP_DB=1 to skip DB startup)."
    else
        echo "[OK] 'docker' found."
        
        # Check if Docker daemon is reachable
        if ! docker info &> /dev/null; then
            echo "[WARN] Docker daemon not reachable. Attempting to wait for it to become available..."
            
            DOCKER_WAIT_MAX=30
            DOCKER_WAIT=0
            echo "Waiting up to $DOCKER_WAIT_MAX seconds for Docker to become available..."
            
            while [ $DOCKER_WAIT -lt $DOCKER_WAIT_MAX ]; do
                if docker info &> /dev/null; then
                    echo "[OK] Docker daemon available."
                    break
                fi
                sleep 2 # Using 2 seconds as in the original script's timeout /t 2
                DOCKER_WAIT=$((DOCKER_WAIT + 1))
            done
            
            if [ $DOCKER_WAIT -ge $DOCKER_WAIT_MAX ]; then
                error_exit "Docker daemon did not become available after waiting. Please start Docker Desktop/daemon manually, or run the script without --run-db to skip DB startup."
            fi
        else
            echo "[OK] Docker daemon available."
        fi

        echo "Starting PostgreSQL with Docker Compose (if not already running)..."
        # Use 'docker compose' (new CLI)
        if ! docker compose up -d; then
            error_exit "Failed to run 'docker compose up -d'. See Docker output above for details."
        fi
        echo "[OK] Docker Compose command completed."
    fi
fi

# -------------------------------------
# 4. .NET Project Processing
# -------------------------------------

echo ""
# Check if project file exists (using -f for file check, though the original checked for a directory implicitly)
if [ ! -f "$PROJECT" ]; then
    error_exit "Project not found: $PROJECT. Please ensure the path is correct."
fi
echo "Found project: $PROJECT"

# Add dotnet clean before build as requested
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

# The original script ended with 'pause'. 
# In a non-interactive shell, the script ends here. 
# For an interactive experience, you can uncomment the line below.
# read -p "Press [Enter] to exit..."
