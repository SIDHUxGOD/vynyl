@echo off
title Vynyl - Starting...

echo ========================================
echo   Starting Vynyl Music App...
echo ========================================
echo.

REM Kill any existing processes on ports 3000 and 3001
echo Cleaning up old processes...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3001"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000"') do taskkill /F /PID %%a >nul 2>&1
timeout /t 1 /nobreak >nul

REM Start API Server
echo [1/2] Starting API Server on port 3001...
set PORT=3001
set DATABASE_DIR=C:\Users\LENOVO\Documents\vynyl\vynyl\data\vynyl-db
start "Vynyl API" cmd /k "cd /d C:\Users\LENOVO\Documents\vynyl\vynyl\artifacts\api-server && node --max-http-header-size=65536 ./dist/index.mjs"

REM Wait for API to start
echo Waiting for API server...
timeout /t 5 /nobreak >nul

REM Start Frontend
echo [2/2] Starting Frontend on port 3000...
echo.
echo ========================================
echo   App is running!
echo   Frontend: http://localhost:3000
echo   API:      http://localhost:3001
echo ========================================
echo.

cd /d C:\Users\LENOVO\Documents\vynyl\vynyl\artifacts\vynyl
set PORT=3000
set BASE_PATH=/
node --max-http-header-size=65536 .\node_modules\vite\bin\vite.js --host
