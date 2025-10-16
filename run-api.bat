@echo off
setlocal

echo =====================================
echo LEI SEM5 PI - Startup Script (batch)"
echo =====================================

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

        echo [WARN] Docker Desktop executable not found. Please start Docker Desktop manually, or set SKIP_DB=1 to skip DB startup.
    )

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
)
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

echo Running the API (HTTPS launch profile) in background (no new window)...
start "" /B "%ProgramFiles%\dotnet\dotnet" run --no-build --project "%PROJECT%" --launch-profile https

REM Give the API a short grace period to start before opening the browser.
REM The ports come from Properties\launchSettings.json (https=7166, http=5137).
echo Waiting for Swagger at https://localhost:7166/swagger to become available (will wait up to ~5s)...
powershell -Command "[System.Net.ServicePointManager]::ServerCertificateValidationCallback = {param($a,$b,$c,$d) $true}; $max = 5; for($i=0; $i -lt $max; $i++) { try { $r = Invoke-WebRequest -Uri 'https://localhost:7166/swagger/index.html' -UseBasicParsing -ErrorAction Stop; if ($r.StatusCode -eq 200) { exit 0 } } catch { } Start-Sleep -Seconds 1 }; exit 1"

if %ERRORLEVEL% EQU 0 (
    echo Swagger appears ready on HTTPS; opening browser...
    start https://localhost:7166/swagger
    start http://localhost:5137/swagger
) else (
    echo Swagger did not respond on HTTPS within the timeout; opening HTTP fallback...
    start http://localhost:5137/swagger
)

echo [OK] Done.
pause
endlocal
