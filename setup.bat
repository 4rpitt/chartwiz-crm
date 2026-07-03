@echo off
title ChartWiz CRM - First Time Setup
cd /d "%~dp0"

REM Ensure dev tools (TypeScript/Vite) are installed for building.
set "NODE_ENV="
set "npm_config_production=false"
set "npm_config_omit="

echo ============================================================
echo    CHARTWIZ CRM  -  First time setup
echo    This runs only once and may take a few minutes.
echo    Please keep this window open until it finishes.
echo ============================================================
echo.

REM --- Check Node.js is installed ---
where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is not installed on this computer.
  echo.
  echo     Please install it once from:  https://nodejs.org
  echo     Choose the "LTS" version, install it, then run this again.
  echo.
  pause
  exit /b 1
)

REM --- Ensure the server config exists (created from the template on first run) ---
if not exist "server\.env" copy "server\.env.example" "server\.env" >nul

echo [1/3] Installing components...
call npm install --include=dev
if errorlevel 1 goto failed

echo.
echo [2/3] Building the application...
call npm run build
if errorlevel 1 goto failed

echo.
echo [3/3] Creating a desktop shortcut + auto-start (opens instantly)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d=[Environment]::GetFolderPath('Desktop'); $w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut($d+'\ChartWiz CRM.lnk'); $s.TargetPath='%~dp0ChartWiz CRM.vbs'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0icon.ico'; $s.Save()" 2>nul

REM Auto-start the engine at Windows login so the app always opens fast.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut([Environment]::GetFolderPath('Startup')+'\ChartWiz Engine.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%~dp0_autostart.vbs\"'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Save()" 2>nul

echo.
echo ============================================================
echo    Setup complete!  Starting ChartWiz CRM...
echo    From now on, just double-click the "ChartWiz CRM"
echo    icon on your Desktop.
echo ============================================================
timeout /t 3 >nul

start "" wscript.exe "%~dp0ChartWiz CRM.vbs"
exit /b 0

:failed
echo.
echo [X] Setup did not complete. Please take a screenshot of this
echo     window and send it for help.
echo.
pause
exit /b 1
