@echo off
title Stop Coaching CRM
echo Stopping Coaching CRM...
REM Stops the background server. (Closes Node processes.)
taskkill /F /IM node.exe >nul 2>nul
echo.
echo Coaching CRM has been stopped. You can close this window.
timeout /t 2 >nul
