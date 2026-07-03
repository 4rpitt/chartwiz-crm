@echo off
title ChartWiz CRM - Enable Auto-Start
cd /d "%~dp0"

echo ============================================================
echo   Making ChartWiz start automatically when this PC turns on,
echo   so the app opens instantly (no waiting).
echo ============================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\ChartWiz Engine.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%~dp0_autostart.vbs\"'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Save()" 2>nul

REM Start it now too, so it's ready immediately (hidden, no window).
start "" wscript.exe "%~dp0_autostart.vbs"

echo.
echo Done! ChartWiz now runs in the background and opens instantly.
echo (To turn this off, run "Disable Auto-Start.bat".)
echo.
timeout /t 3 >nul
