@echo off
setlocal EnableDelayedExpansion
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

REM Note whether ChartWiz is up right now. The app is only ever stopped when the
REM update genuinely needs it, so that a check during working hours does not
REM interrupt somebody mid-enquiry for no reason.
set "WASRUNNING="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:"LISTENING" ^| findstr ":4000 "') do set "WASRUNNING=%%a"

echo [1/4] Checking for a newer version...
for /f %%i in ('git rev-parse HEAD 2^>nul') do set "BEFORE=%%i"

git pull >> update-log.txt 2>&1
if errorlevel 1 (
  REM npm rewrites package-lock.json during an install, which makes git refuse to
  REM pull ("local changes would be overwritten") and aborts the whole update.
  REM Program files are safe to discard - they are restored by the pull. Your
  REM database and backups are gitignored, so they are never touched here.
  echo       Tidying local file changes and retrying...
  git checkout -- . >nul 2>nul
  git pull >> update-log.txt 2>&1
)
if errorlevel 1 (
  echo.
  echo [!] Could not download updates.
  echo     Check the internet connection, and that this folder
  echo     was set up with "git clone".
  if not "%~1"=="silent" pause
  exit /b 1
)

for /f %%i in ('git rev-parse HEAD 2^>nul') do set "AFTER=%%i"

REM Nothing new: leave the app completely alone. No rebuild, no restart, and
REM nobody interrupted. This is the usual outcome of a scheduled check.
if "!BEFORE!"=="!AFTER!" (
  echo.
  echo ============================================================
  echo    Already up to date. ChartWiz was not restarted.
  echo ============================================================
  echo [%date% %time%] No change - nothing rebuilt, nothing restarted. >> update-log.txt
  if not "%~1"=="silent" pause
  exit /b 0
)

REM ---- Work out how much of the app this update actually touches -----------
REM A wording fix in a .bat file should not cost the institute a restart, and a
REM screen-only change does not need the server to go down: the browser picks up
REM the new files on its next load.
set "CHANGED=%TEMP%\chartwiz-changed.txt"
git diff --name-only !BEFORE! !AFTER! > "!CHANGED!" 2>nul

set "NEEDS_INSTALL="
set "NEEDS_DB="
set "NEEDS_BUILD="
set "NEEDS_RESTART="

findstr /i /r /c:"package.json" /c:"package-lock.json" "!CHANGED!" >nul 2>nul
if not errorlevel 1 set "NEEDS_INSTALL=1"

findstr /i /r /c:"^server/prisma/" "!CHANGED!" >nul 2>nul
if not errorlevel 1 set "NEEDS_DB=1"

REM The server runs from server\dist, so new server code only takes effect on a restart.
findstr /i /r /c:"^server/" "!CHANGED!" >nul 2>nul
if not errorlevel 1 (
  set "NEEDS_BUILD=1"
  set "NEEDS_RESTART=1"
)

findstr /i /r /c:"^client/" "!CHANGED!" >nul 2>nul
if not errorlevel 1 set "NEEDS_BUILD=1"

REM npm unpacks files that the running app holds open on Windows, and its
REM postinstall touches the database, so an install always needs the app stopped.
if defined NEEDS_INSTALL set "NEEDS_RESTART=1"

echo       Update found. Working out what it needs...
if defined NEEDS_RESTART (
  echo       This one updates ChartWiz itself - a short restart is needed.
) else (
  echo       No server changes - ChartWiz will keep running.
)

REM --- Safety backup, now that we know something is actually changing ---
if exist "server\prisma\dev.db" (
  echo [2/4] Backing up your data...
  if not exist "server\backups" mkdir "server\backups"
  powershell -NoProfile -Command "Copy-Item 'server\prisma\dev.db' ('server\backups\pre-update-' + (Get-Date -Format yyyyMMdd-HHmmss) + '.db')" 2>nul
) else (
  echo [2/4] No database yet - nothing to back up.
)

REM STOPPED, not NEEDS_RESTART, is what decides whether anything gets started again
REM later. They differ when the app was already down, and using the wrong one there
REM launches a second copy on top of a running first.
set "STOPPED="
if defined NEEDS_RESTART (
  if defined WASRUNNING (
    echo       Stopping ChartWiz...
    REM Only the process holding ChartWiz's port. Killing every node.exe would also
    REM close unrelated Node programs that happen to be running on this PC.
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:"LISTENING" ^| findstr ":4000 "') do taskkill /F /PID %%a >nul 2>nul
    timeout /t 2 >nul
    set "STOPPED=1"
  )
)

echo [3/4] Installing what changed...
if defined NEEDS_INSTALL (
  call npm install --include=dev
  if errorlevel 1 goto failed
) else (
  echo       Components unchanged - skipped.
)

if defined NEEDS_DB (
  echo       Applying database updates (your data is kept)...
  REM Checked, because it used to fail in silence. New code against an old table is
  REM not a small fault: a missing auth column takes down the login screen and the
  REM password-reset tool together, and the first anyone hears of it is somebody
  REM locked out. Better to stop here, where the message is still on screen.
  call npm run db:push --workspace server
  if errorlevel 1 (
    echo [%date% %time%] Database update FAILED - schema is behind the code. >> update-log.txt
    goto failed
  )
)

echo [4/4] Rebuilding...
if defined NEEDS_BUILD (
  call npm run build
  if errorlevel 1 goto failed
) else (
  echo       Only text and tools changed - no rebuild needed.
)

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
if defined STOPPED (
  echo    Update complete!  Starting ChartWiz CRM...
  echo ============================================================
  echo [%date% %time%] Updated and restarted. >> update-log.txt
  timeout /t 2 >nul
  start "" wscript.exe "%~dp0ChartWiz CRM.vbs"
) else (
  if defined WASRUNNING (
    echo    Update complete!  ChartWiz kept running throughout.
    echo ============================================================
    echo [%date% %time%] Updated with no restart. >> update-log.txt
    REM Nothing was stopped, so there is nothing to start. Anyone using ChartWiz
    REM right now carries on, and picks up the new screens on their next refresh.
  ) else (
    echo    Update complete!
    echo ============================================================
    echo [%date% %time%] Updated; app was not running. >> update-log.txt
    REM Somebody double-clicking Update expects to end up with the app open.
    REM A scheduled run at 8am does not, so it leaves the PC as it found it.
    if not "%~1"=="silent" start "" wscript.exe "%~dp0ChartWiz CRM.vbs"
  )
)
if not "%~1"=="silent" pause
exit /b 0

:failed
echo.
echo [X] Update did not finish. Your data is safe (backup in server\backups).
echo     See update-log.txt for details.
echo.
if defined STOPPED (
  REM This update stopped it, so put it back rather than leaving the institute with
  REM no CRM because an update failed halfway. Keyed on STOPPED and not WASRUNNING:
  REM if the failure came from a screens-only build, the app is still up and
  REM starting another would just collide on the port.
  start "" wscript.exe "%~dp0ChartWiz CRM.vbs"
)
if not "%~1"=="silent" pause
exit /b 1
