@echo off
setlocal enabledelayedexpansion

echo =====================================
echo LEI SEM5 PI - Startup Script (batch)
echo (Conexão Direta ao PostgreSQL)
echo =====================================

REM Trust development HTTPS certificates
dotnet dev-certs https --trust

echo.
echo Checking for required tool: dotnet...

where dotnet >nul 2>&1
if errorlevel 1 (
  echo [ERROR] 'dotnet' was not found in PATH. Please install the .NET SDK and add it to PATH.
  pause
  exit /b 1
)
echo [OK] 'dotnet' found.

echo.
echo ATTENTION: The Docker logic for database startup has been removed.
echo This script assumes the PostgreSQL database is already running and accessible.
echo Ensure your connection string in the .NET project is configured for a direct connection.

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

endlocal