@echo off
setlocal

echo =====================================
echo LEI SEM5 PI - Startup Script (batch)"
echo =====================================

REM Trust development HTTPS certificates
dotnet dev-certs https --trust

REM Force the variable SKIP_DB=1 here, as if you had done $env:SKIP_DB = '1' in PowerShell
set "SKIP_DB=1"

REM Allow optional command-line flag: run-api.bat --skip-db
if "%~1"=="--skip-db" (
  set "SKIP_DB=1"
)

echo.
echo Checking for required tools: docker and dotnet

:: allow skipping DB startup for users without Docker (set SKIP_DB=1 to skip)
if /I "%SKIP_DB%"=="1" (
  echo [INFO] SKIP_DB=1 detected; skipping Docker Compose step.
  goto :skip_docker
)

where docker >nul 2>&1
if errorlevel 1 (
  echo [WARN] 'docker' not found in PATH - continuing (you can set SKIP_DB=1 to skip DB startup).
) 

where dotnet >nul 2>&1
if errorlevel 1 (
  echo [ERROR] 'dotnet' was not found in PATH. Please install the .NET SDK and add it to PATH.
  pause
  exit /b 1
)

REM If docker exists, check if daemon is reachable; try to start Docker Desktop/WLS if not.
docker info >nul 2>&1
if not errorlevel 1 (
  goto :docker_ready
)

echo [WARN] Docker daemon not reachable. Attempting to start docker-desktop WSL distro (if present)...
where wsl >nul 2>&1
if not errorlevel 1 (
  echo [INFO] Starting docker-desktop WSL distro (if configured)...
  wsl -d docker-desktop -- sh -c "echo starting" >nul 2>&1 || echo [INFO] Could not start docker-desktop via WSL
) else (
  echo [INFO] WSL not available on PATH.
)

REM Original script had a misplaced closing parenthesis here, removed.

echo Waiting up to %DOCKER_WAIT_MAX%*2 seconds for Docker to become available...
set "DOCKER_WAIT_MAX=30"
set /a DOCKER_WAIT=0
:wait_docker
docker info >nul 2>&1
if not errorlevel 1 (
  goto :docker_ready
)
set /a DOCKER_WAIT+=1
if %DOCKER_WAIT% GEQ %DOCKER_WAIT_MAX% (
  echo [ERROR] Docker daemon did not become available after waiting.
  echo Please start Docker Desktop manually, or run the script with SKIP_DB=1 to skip DB startup.
  pause
  exit /b 1
)
timeout /t 2 >nul
goto :wait_docker

:docker_ready
echo [OK] Docker daemon available.

echo Starting PostgreSQL with Docker Compose (if not already running)...
docker compose up -d
if errorlevel 1 (
    echo [ERROR] Failed to run 'docker compose up -d'. See Docker output above for details.
    pause
    exit /b 1
)

echo [OK] Docker Compose command completed.

:skip_docker
echo.
echo Searching for .csproj under src\WebApi (fallback to any src/*.csproj)...
set "PROJECT="
for /r src\WebApi %%f in (*.csproj) do (
    set "PROJECT=%%f"
    goto :foundProject
)
for /r src %%f in (*.csproj) do (
    set "PROJECT=%%f"
    goto :foundProject
)
:foundProject
if not defined PROJECT (
    echo [ERROR] No .csproj found under src. Please ensure the project exists.
    pause
    exit /b 1
)
echo Found project: %PROJECT%

REM Add dotnet clean before build as requested
echo Cleaning project...
dotnet clean "%PROJECT%"
if errorlevel 1 (
    echo [ERROR] dotnet clean failed.
    pause
    exit /b 1
)

echo Building project...
dotnet build "%PROJECT%"
if errorlevel 1 (
    echo [ERROR] dotnet build failed.
    pause
    exit /b 1
)

echo Running the API (HTTPS launch profile) in a new window...
start "API Process" dotnet run --no-build --project "%PROJECT%" --launch-profile https

REM Display clickable links in the console
echo.
echo The API has been started. Please access the following links:
echo https://localhost:7166/swagger
echo http://localhost:5137/swagger
echo.

echo [OK] Done.

REM Keep the main script window open until manually closed
pause
endlocal
