@echo off
title ChartWiz CRM - Disable Daily Auto-Update
schtasks /Delete /TN "ChartWiz Daily Update" /F >nul 2>nul
echo.
echo Daily auto-update has been turned off.
echo (You can still update anytime from Settings -> Update Now.)
echo.
pause
