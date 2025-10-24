@echo off
setlocal enabledelayedexpansion

echo =====================================
echo LEI SEM5 PI - Bootstrap Seeder Script
echo =====================================

REM Force the variable SKIP_DB=1 here, as if you had done $env:SKIP_DB = '1' in PowerShell
set "SKIP_DB=1"

REM Allow optional command-line flag: run-seeder.bat --run-db
if "%~1"=="--run-db" (
  set "SKIP_DB=0"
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
  echo [WARN] 'docker' not found in PATH - continuing ^(you can set SKIP_DB=1 to skip DB startup^).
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

echo Waiting up to 30*2 seconds for Docker to become available...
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
  echo Please start Docker Desktop manually, or run the script without --run-db to skip DB startup.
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
set "PROJECT=src\Bootstrap.Seeder\Bootstrap.Seeder.csproj"

if not exist "%PROJECT%" (
    echo [ERROR] Project not found: %PROJECT%
    echo Please ensure the path is correct.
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

echo Running the Seeder process...
dotnet run --no-build --project "%PROJECT%"
set "EXIT_CODE=!ERRORLEVEL!"

if "!EXIT_CODE!"=="0" (
    echo.
    echo [OK] Seeder process finished successfully.
) else (
    echo.
    echo [ERROR] dotnet run ^(Seeder^) failed with exit code !EXIT_CODE!.
    pause
    exit /b !EXIT_CODE!
)

REM Keep the main script window open until manually closed
pause
endlocal
