@echo off
echo Executing run-api.bat...
call run-api.bat

echo Navigating to the frontend directory and executing npm run start:local (uses local backend)...
cd frontend
call npm run start:local
cd ..

echo Script finished.
pause
