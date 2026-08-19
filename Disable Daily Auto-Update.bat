@echo off
title ChartWiz CRM - Disable Daily Auto-Update
schtasks /Delete /TN "ChartWiz Daily Update" /F >nul 2>nul
echo.
echo Daily auto-update has been turned off.
echo.
REM ^> and ^& are escaped so they print instead of redirecting output to a
REM file called "Update" - which is what this line used to do.
echo (You can turn it back on inside ChartWiz: Settings -^> Database ^& Backup,
echo  or update whenever you like from Settings -^> Update Now.)
echo.
pause
