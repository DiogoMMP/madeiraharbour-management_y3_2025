@echo off
setlocal enabledelayedexpansion

echo =====================================
echo LEI SEM5 PI - Startup Script (batch)
echo (Dotnet API + Node.js Backend)
echo =====================================

REM Trust development HTTPS certificates
dotnet dev-certs https --trust

echo.
echo [1/2] Checking for required tool: dotnet...
where dotnet >nul 2>&1
if errorlevel 1 (
  echo [ERROR] 'dotnet' was not found in PATH. Please install the .NET SDK.
  pause
  exit /b 1
)
echo [OK] 'dotnet' found.

echo.
echo [2/2] Checking for required tool: npm...
where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] 'npm' was not found in PATH. Please install Node.js.
  pause
  exit /b 1
)
echo [OK] 'npm' found.

echo.
echo ---------------------------------------------------------
echo SECTION: DOTNET API
echo ---------------------------------------------------------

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
    echo [ERROR] No .csproj found under src.
    pause
    exit /b 1
)
echo Found dotnet project: %PROJECT%

REM Add dotnet clean before build
echo Cleaning dotnet project...
dotnet clean "%PROJECT%"
if errorlevel 1 (
    echo [ERROR] dotnet clean failed.
    pause
    exit /b 1
)

echo Building dotnet project...
dotnet build "%PROJECT%"
if errorlevel 1 (
    echo [ERROR] dotnet build failed.
    pause
    exit /b 1
)

echo Starting Dotnet API in a new window...
start "Dotnet API Process" dotnet run --no-build --project "%PROJECT%" --launch-profile https

echo.
echo ---------------------------------------------------------
echo SECTION: NODE.JS BACKEND
echo ---------------------------------------------------------

echo Searching for folder 'Backend_node' recursively...
set "NODE_DIR="

REM 1. Check if it exists in the current directory first (most likely)
if exist "Backend_node\package.json" (
    set "NODE_DIR=%CD%\Backend_node"
    goto :foundNode
)

REM 2. If not, search recursively in the whole project structure
for /d /r . %%d in (Backend_node) do (
    if exist "%%d\package.json" (
        set "NODE_DIR=%%d"
        goto :foundNode
    )
)

:foundNode
if not defined NODE_DIR (
    echo.
    echo [WARNING] Folder 'Backend_node' NOT found.
    echo Debug info:
    echo - Looking for a folder named exactly: Backend_node
    echo - Must contain: package.json
    echo - Searched inside: %CD% and subdirectories.
    echo.
    pause
) else (
    echo Found Node project at: !NODE_DIR!

    echo Starting Node.js backend in a new window...
    REM Using 'pushd' to change directory to where package.json is
    pushd "!NODE_DIR!"

    REM 'cmd /k' keeps the window open.
    start "Node.js Backend Process" cmd /k "npm run start"

    REM Return to previous directory
    popd
)

echo.
echo =========================================================
echo All processes initiated.
echo Please check the newly opened windows for logs.
echo.
echo Dotnet Links:
echo https://localhost:7166/swagger
echo http://localhost:5137/swagger
echo.
echo Node.js:
echo http://localhost:3000/docs/swagger
echo =========================================================
echo [OK] Done.

endlocal