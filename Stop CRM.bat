@echo off
title Stop ChartWiz CRM
echo Stopping ChartWiz CRM...
REM Stops only the process listening on ChartWiz's port, so other Node programs
REM running on this PC are left alone.
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:"LISTENING" ^| findstr ":4000 "') do taskkill /F /PID %%a >nul 2>nul
echo.
echo ChartWiz CRM has been stopped. You can close this window.
timeout /t 2 >nul
