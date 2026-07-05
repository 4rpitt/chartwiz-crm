@echo off
title ChartWiz CRM - Enable Daily Auto-Update
cd /d "%~dp0"

echo ============================================================
echo   Scheduling ChartWiz to check for updates every day at 2:00 PM.
echo   If a newer version is available online, it installs by itself.
echo   Your data is backed up automatically before every update.
echo ============================================================
echo.

schtasks /Create /TN "ChartWiz Daily Update" /TR "wscript.exe \"%~dp0_auto-update-runner.vbs\"" /SC DAILY /ST 14:00 /F

if errorlevel 1 (
  echo.
  echo [!] Could not create the schedule.
  echo     Right-click this file, choose "Run as administrator", and try again.
) else (
  echo.
  echo Done! ChartWiz will auto-update daily at 2:00 PM whenever an update exists.
  echo.
  echo   - To turn it off:  run "Disable Daily Auto-Update.bat"
  echo   - To change the time: re-run this and change 14:00 (24-hour clock).
)
echo.
pause
