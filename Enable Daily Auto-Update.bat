@echo off
title ChartWiz CRM - Enable Auto-Update
cd /d "%~dp0"

echo ============================================================
echo   Scheduling ChartWiz to check for updates every 2 hours,
echo   from 8:00 AM to 8:00 PM, every day.
echo.
echo   A check costs nothing when there is no update - it only
echo   installs when a newer version is actually available.
echo   Your data is backed up automatically before every update.
echo ============================================================
echo.

REM The schedule itself lives in _apply-schedule.bat, which the updater also
REM re-runs, so re-timing the checks only ever needs changing in one place.
call "_apply-schedule.bat"

if errorlevel 1 (
  echo [!] Could not create the schedule.
  echo     Right-click this file, choose "Run as administrator", and try again.
) else (
  echo Done! ChartWiz checks for updates every 2 hours, 8:00 AM to 8:00 PM.
  echo.
  REM ^& and ^> are escaped: unescaped, cmd reads them as "run another command"
  REM and "write to a file" instead of printing them.
  echo   - You can also turn this on or off inside ChartWiz, without
  echo     this file: Settings, then Database ^& Backup, under
  echo     Software Update.
  echo   - To turn it off here: run "Disable Daily Auto-Update.bat"
  echo   - To see what it did: open daily-update-log.txt
  echo.
  echo   Note: an update installs as soon as it is found, so ChartWiz may
  echo   restart for a minute or two during the day. Nobody is signed out.
)
echo.
pause
