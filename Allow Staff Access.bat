@echo off
title ChartWiz CRM - Allow Staff Access
REM Opens the Windows Firewall so staff on the same Wi-Fi can reach ChartWiz.
REM Self-elevates to administrator (needed to change the firewall).

net session >nul 2>&1
if %errorlevel% NEQ 0 (
  echo Requesting administrator permission...
  powershell -NoProfile -Command "Start-Process '%~f0' -Verb RunAs"
  exit /b
)

echo ============================================================
echo    Allowing staff to connect to ChartWiz (port 4000)
echo ============================================================
echo.

netsh advfirewall firewall delete rule name="ChartWiz CRM" >nul 2>nul
netsh advfirewall firewall add rule name="ChartWiz CRM" dir=in action=allow protocol=TCP localport=4000 profile=any
netsh advfirewall firewall add rule name="ChartWiz CRM (node)" dir=in action=allow program="%ProgramFiles%\nodejs\node.exe" enable=yes profile=any >nul 2>nul

echo.
echo Done. Staff on the same Wi-Fi can now open the Share Link and sign in.
echo (Keep this computer ON and running ChartWiz.)
echo.
pause
