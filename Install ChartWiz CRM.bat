@echo off
setlocal
title ChartWiz CRM - Installer
color 0b

echo ============================================================
echo    CHARTWIZ CRM  -  Installer  (run this once)
echo ============================================================
echo.

REM --- 1. Node.js check ---
where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is not installed.
  echo     Install it from  https://nodejs.org  (click the LTS button),
  echo     then run this file again.
  echo.
  pause
  exit /b 1
)

REM --- 2. Git check ---
where git >nul 2>nul
if errorlevel 1 (
  echo [!] Git is not installed.
  echo     Install it from  https://git-scm.com/download/win  (keep defaults),
  echo     then run this file again.
  echo.
  pause
  exit /b 1
)

REM --- 3. Already installed? ---
if exist "C:\ChartWiz\server\package.json" (
  echo ChartWiz is already installed at C:\ChartWiz.
  echo To open it, use the "ChartWiz CRM" icon on the Desktop.
  echo To update it, run "Update ChartWiz CRM" inside C:\ChartWiz.
  echo.
  pause
  exit /b 0
)

REM --- 4. Ask for the read-only access token ---
echo Paste the ACCESS TOKEN you were given (it starts with github_pat_ )
echo and press Enter:
set /p TOKEN=Token:
if "%TOKEN%"=="" (
  echo No token entered. Please run again and paste the token.
  pause
  exit /b 1
)

echo.
echo Downloading ChartWiz to C:\ChartWiz ...
git clone https://%TOKEN%@github.com/4rpitt/chartwiz-crm.git C:\ChartWiz
if errorlevel 1 (
  echo.
  echo [X] Download failed. The token may be wrong or expired.
  echo     Ask for a new token and try again.
  pause
  exit /b 1
)

echo.
echo Setting up the app (this takes a few minutes)...
cd /d "C:\ChartWiz"
call setup.bat
exit /b 0
