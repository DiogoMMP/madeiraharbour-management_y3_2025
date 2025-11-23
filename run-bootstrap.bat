@echo off
setlocal enabledelayedexpansion

echo =====================================
echo LEI SEM5 PI - Bootstrap Seeder Script
echo (Conexão Direta ao PostgreSQL)
echo =====================================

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
echo ATTENTION: This script assumes the PostgreSQL database is already running and accessible.
echo The original script's Docker logic has been removed.
echo Ensure your connection string in the .NET project is configured for a direct connection.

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

endlocal