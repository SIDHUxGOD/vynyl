@echo off
title Vynyl - Test Server
color 0A

echo ================================================
echo   VYNYL - Test Server
echo ================================================
echo.
echo Your PC's IPs:
ipconfig | findstr /c:"IPv4"
echo.
echo ================================================
echo   INSTRUCTIONS:
echo   1. Make sure PHONE and PC are on SAME WiFi
echo   2. Install Vynyl.apk on your phone
echo   3. Open the app - it connects automatically!
echo.
echo   App loads from: http://192.168.1.9:3001
echo   (If that doesn't work, try the other IP shown above)
echo ================================================
echo.

set PORT=3001
set DATABASE_DIR=C:\Users\LENOVO\Documents\vynyl\vynyl\data\vynyl-db

cd /d C:\Users\LENOVO\Documents\vynyl\vynyl\artifacts\api-server
echo Starting server on port 3001...
node --max-http-header-size=65536 ./dist/index.mjs
