@echo off
title ChartWiz CRM - Update
cd /d "%~dp0"

REM Ensure dev tools (TypeScript/Vite) install even if launched from the app.
set "NODE_ENV="
set "npm_config_production=false"
set "npm_config_omit="

echo ============================================================
echo    CHARTWIZ CRM  -  Update to the latest version
echo    Your data is safe. A backup is taken first.
echo ============================================================
echo.

REM --- Stop the running app so files can be rebuilt and the port is free ---
REM Only the process holding ChartWiz's port is stopped. Killing every node.exe would
REM also close unrelated Node programs that happen to be running on this PC.
echo [1/5] Stopping ChartWiz if it is running...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:"LISTENING" ^| findstr ":4000 "') do taskkill /F /PID %%a >nul 2>nul
timeout /t 2 >nul

REM --- Safety backup of the database before anything changes ---
if exist "server\prisma\dev.db" (
  echo       Backing up your data...
  if not exist "server\backups" mkdir "server\backups"
  powershell -NoProfile -Command "Copy-Item 'server\prisma\dev.db' ('server\backups\pre-update-' + (Get-Date -Format yyyyMMdd-HHmmss) + '.db')" 2>nul
)

echo [2/5] Downloading the latest version...
git pull
if errorlevel 1 (
  REM npm rewrites package-lock.json during an install, which makes git refuse to
  REM pull ("local changes would be overwritten") and aborts the whole update.
  REM Program files are safe to discard - they are restored by the pull. Your
  REM database and backups are gitignored, so they are never touched here.
  echo       Tidying local file changes and retrying...
  git checkout -- . >nul 2>nul
  git pull
)
if errorlevel 1 (
  echo.
  echo [!] Could not download updates.
  echo     Check the internet connection, and that this folder
  echo     was set up with "git clone".
  if not "%~1"=="silent" pause
  exit /b 1
)

echo [3/5] Updating components...
call npm install --include=dev
if errorlevel 1 goto failed

echo [4/5] Applying any database updates (your data is kept)...
call npm run db:push --workspace server

echo [5/5] Rebuilding the app...
call npm run build
if errorlevel 1 goto failed

REM Re-apply the update schedule, but only where auto-update is already switched
REM on - checking first is what keeps "Disable Daily Auto-Update" from being
REM quietly undone by the next update.
REM
REM This is what lets the check times be changed from here: without it, a new
REM schedule would sit in the repo doing nothing until somebody walked over to
REM that PC and double-clicked Enable.
schtasks /Query /TN "ChartWiz Daily Update" >nul 2>nul
if not errorlevel 1 (
  call "_apply-schedule.bat"
  if errorlevel 1 (
    echo [!] Could not refresh the update schedule - keeping the existing one. >> update-log.txt
  ) else (
    echo Update schedule refreshed. >> update-log.txt
  )
)

echo.
echo ============================================================
echo    Update complete!  Starting ChartWiz CRM...
echo ============================================================
timeout /t 2 >nul
start "" wscript.exe "%~dp0ChartWiz CRM.vbs"
exit /b 0

:failed
echo.
echo [X] Update did not finish. Your data is safe (backup in server\backups).
echo     See update-log.txt for details.
echo.
if not "%~1"=="silent" pause
exit /b 1
