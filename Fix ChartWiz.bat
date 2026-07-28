@echo off
setlocal EnableDelayedExpansion
title ChartWiz CRM - Check and Repair
cd /d "%~dp0"

REM Dev tools (TypeScript/Vite) are needed to rebuild.
set "NODE_ENV="
set "npm_config_production=false"
set "npm_config_omit="

set "LOG=repair-log.txt"
echo ============================================================ > "%LOG%"
echo  ChartWiz repair run: %date% %time% >> "%LOG%"
echo ============================================================ >> "%LOG%"

cls
echo ============================================================
echo    CHARTWIZ CRM  -  Check and Repair
echo ============================================================
echo.
echo  Use this when ChartWiz does not open.
echo.
echo  Your leads, students and payments are NOT touched. This only
echo  reinstalls the program files and rebuilds the app.
echo.
echo  A copy of everything printed here is saved to repair-log.txt
echo.
echo ------------------------------------------------------------
echo  CHECKING
echo ------------------------------------------------------------

set "PROBLEM=0"

REM ---------- 1. Node.js ----------
where node >nul 2>nul
if errorlevel 1 (
  echo  [X] Node.js is NOT installed.
  echo      This is why ChartWiz will not open.
  echo.
  echo      Fix: install Node.js ^(the "LTS" version^) from
  echo           https://nodejs.org
  echo      then run this again.
  echo  [X] Node.js missing >> "%LOG%"
  echo.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node --version 2^>nul') do set "NODEV=%%v"
echo  [OK] Node.js !NODEV!
echo  [OK] Node.js !NODEV! >> "%LOG%"

REM ---------- 2. Program files ----------
if not exist "node_modules" (
  echo  [!] Program files are missing ^(node_modules^).
  echo  [!] node_modules missing >> "%LOG%"
  set "PROBLEM=1"
) else (
  echo  [OK] Program files present
)

if not exist "server\dist\server.js" (
  echo  [!] The app was never built, or the build was interrupted.
  echo  [!] server\dist\server.js missing >> "%LOG%"
  set "PROBLEM=1"
) else (
  echo  [OK] Server build present
)

if not exist "client\dist\index.html" (
  echo  [!] The screen files are missing ^(client build^).
  echo  [!] client\dist\index.html missing >> "%LOG%"
  set "PROBLEM=1"
) else (
  echo  [OK] Screen files present
)

REM ---------- 3. Database ----------
if not exist "server\prisma\dev.db" (
  echo  [!] No database file yet - it will be created.
  echo  [!] dev.db missing >> "%LOG%"
) else (
  echo  [OK] Your data file is there
)

REM ---------- 4. Is it already running? ----------
set "INUSE="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:"LISTENING" ^| findstr ":4000 "') do set "INUSE=%%a"
if defined INUSE (
  echo  [OK] ChartWiz is ALREADY running ^(process !INUSE!^)
  echo       Open this address in your browser:  http://localhost:4000
  echo  [OK] already running, pid !INUSE! >> "%LOG%"
) else (
  echo  [--] ChartWiz is not running right now
)

echo.
if "!PROBLEM!"=="0" (
  echo  Everything needed is present.
  echo.
  echo  If ChartWiz still does not open, the server is probably
  echo  failing at startup. Choose Y below to rebuild and then
  echo  start it in a VISIBLE window so the real error is shown.
) else (
  echo  Something is missing. A repair will fix it.
)

echo.
echo ------------------------------------------------------------
set "GO="
set /p GO="  Repair now? This takes a few minutes. (Y/N): "
if /i not "!GO!"=="Y" (
  echo  Nothing was changed.
  echo.
  pause
  exit /b 0
)

REM ---------- Back up the data before touching anything ----------
echo.
echo  [1/4] Backing up your data...
if exist "server\prisma\dev.db" (
  if not exist "server\backups" mkdir "server\backups"
  powershell -NoProfile -Command "Copy-Item 'server\prisma\dev.db' ('server\backups\pre-repair-' + (Get-Date -Format yyyyMMdd-HHmmss) + '.db')" 2>nul
  echo        Saved to server\backups
) else (
  echo        No database yet - nothing to back up.
)

REM ---------- Stop only ChartWiz ----------
echo  [2/4] Stopping ChartWiz if it is running...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:"LISTENING" ^| findstr ":4000 "') do taskkill /F /PID %%a >nul 2>nul
timeout /t 2 >nul

REM ---------- Reinstall + rebuild ----------
echo  [3/4] Reinstalling program files ^(needs internet^)...
call npm install --include=dev >> "%LOG%" 2>&1
if errorlevel 1 (
  echo.
  echo  [X] Could not reinstall the program files.
  echo      The most common cause is no internet connection.
  echo      Details are in repair-log.txt
  echo.
  pause
  exit /b 1
)

echo  [4/4] Rebuilding the app...
call npm run build >> "%LOG%" 2>&1
if errorlevel 1 (
  echo.
  echo  [X] The rebuild failed. Details are in repair-log.txt
  echo      Send that file to whoever maintains ChartWiz.
  echo.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo    Repair finished.
echo ============================================================
echo.
echo  ChartWiz will now start in a VISIBLE window so you can see
echo  any error. Keep that window open while you use the app.
echo.
echo  If it starts correctly, your browser opens automatically at
echo  http://localhost:4000
echo.
pause

set NODE_ENV=production
set OPEN_BROWSER=true
node server\dist\server.js

REM Only reached if the server exits - i.e. it failed to stay running.
echo.
echo ============================================================
echo  ChartWiz stopped unexpectedly. The error is printed above.
echo  Copy it (or send repair-log.txt) to whoever maintains this.
echo ============================================================
echo.
pause
