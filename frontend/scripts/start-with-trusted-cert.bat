@echo off
setlocal

REM Export ASP.NET Core dev cert to PEM and start frontend with NODE_EXTRA_CA_CERTS set
set PFX=%USERPROFILE%\.aspnet\https\aspnetcore-devcert.pfx
set PEM=%USERPROFILE%\.aspnet\https\aspnetcore-devcert.cert.pem
set PW=1234

n:: ensure dotnet dev cert exists and export it to the pfx path (if not already)
dotnet dev-certs https -ep "%PFX%" -p %PW% >nul 2>&1
if errorlevel 1 (
  echo [WARN] could not export dev cert to %PFX%
)

n:: run the PowerShell script to generate PEM from PFX
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0export-devcert.ps1" -PfxPath "%PFX%" -Password "%PW%" -OutPem "%PEM%"
if errorlevel 1 (
  echo [ERROR] Failed to generate PEM certificate.
  pause
  exit /b 1
)

n:: Start frontend with Node trusting the PEM certificate
set NODE_EXTRA_CA_CERTS=%PEM%
echo NODE_EXTRA_CA_CERTS=%NODE_EXTRA_CA_CERTS%
cd ..
npm start
endlocal

