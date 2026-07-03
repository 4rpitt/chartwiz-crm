@echo off
title ChartWiz CRM - Disable Auto-Start
powershell -NoProfile -Command "Remove-Item ([Environment]::GetFolderPath('Startup')+'\ChartWiz Engine.lnk') -ErrorAction SilentlyContinue"
echo.
echo Auto-start turned off. ChartWiz will no longer start on its own.
echo (It still opens normally from the ChartWiz CRM desktop icon.)
echo.
timeout /t 3 >nul
