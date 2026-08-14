@echo off
REM ==========================================================================
REM  Registers the Windows scheduled task that checks for updates.
REM
REM  The schedule lives here, in the repo, so that changing it is a push
REM  rather than a visit: "Update ChartWiz CRM.bat" re-applies this after
REM  every update, so a new schedule reaches every install by itself.
REM
REM  Change these three lines to re-time the checks:
REM    START  = first check of the day (24-hour clock)
REM    EVERY  = minutes between checks (120 = every 2 hours)
REM    WINDOW = how long the checks keep repeating, as HH:MM
REM
REM  08:00 + every 120 min for 14:30 gives checks at 08, 10, 12, 14, 16, 18,
REM  20 and 22. The window is half an hour longer than 8am-to-10pm needs so
REM  the 10:00 PM check falls safely inside it rather than exactly on its edge.
REM ==========================================================================
cd /d "%~dp0"

set "START=08:00"
set "EVERY=120"
set "WINDOW=14:30"

REM Task name kept from the older daily-only version, so this replaces that
REM schedule instead of leaving two of them running side by side.
schtasks /Create /TN "ChartWiz Daily Update" /TR "wscript.exe \"%~dp0_auto-update-runner.vbs\"" /SC DAILY /ST %START% /RI %EVERY% /DU %WINDOW% /F >nul 2>nul
exit /b %errorlevel%
