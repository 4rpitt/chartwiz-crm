@echo off
setlocal EnableDelayedExpansion
title ChartWiz CRM - Change Sign-in Details
cd /d "%~dp0"

REM Dev tools (tsx) are needed to run the script.
set "NODE_ENV="
set "npm_config_production=false"
set "npm_config_omit="

echo ============================================================
echo    CHARTWIZ CRM  -  Change sign-in email / password
echo ============================================================
echo.
echo  Use this when someone cannot sign in, or to change the
echo  admin's email address. Your leads and students are NOT
echo  touched - only the sign-in details.
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  [!] Node.js is not installed on this computer.
  echo      Install it once from https://nodejs.org then run this again.
  echo.
  pause
  exit /b 1
)

echo  Reading the list of accounts...
call npm run list-users --workspace server --silent
if errorlevel 1 (
  echo  [!] Could not read the accounts. Is ChartWiz installed in this folder?
  echo.
  pause
  exit /b 1
)

echo ------------------------------------------------------------
set "CURRENT="
set /p CURRENT="  Which account? Type its email exactly: "
if "!CURRENT!"=="" (
  echo  [!] No email entered. Nothing was changed.
  echo.
  pause
  exit /b 1
)

echo.
echo  Leave a line BLANK to keep it unchanged.
echo  Password: at least 8 characters, and please avoid the "!" character.
echo.
set "NEWEMAIL="
set /p NEWEMAIL="  New email address (blank = keep current): "

REM Read the password without printing it on screen.
set "NEWPASS="
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "$s=Read-Host -AsSecureString '  New password (blank = keep current)'; $b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); [Runtime.InteropServices.Marshal]::PtrToStringAuto($b)"`) do set "NEWPASS=%%p"

if "!NEWEMAIL!"=="" if "!NEWPASS!"=="" (
  echo.
  echo  [!] Nothing to change - both lines were blank.
  echo.
  pause
  exit /b 1
)

REM Build the arguments only for the parts being changed. Values are quoted so that
REM characters like & and ^ in a password reach the script instead of being treated
REM as command syntax. Avoid "!" in passwords - this script cannot pass it through.
set "ARGS="!CURRENT!""
if not "!NEWEMAIL!"=="" set "ARGS=!ARGS! --email "!NEWEMAIL!""
if not "!NEWPASS!"=="" set "ARGS=!ARGS! --password "!NEWPASS!""

echo.
echo  Applying the change...
call npm run set-login --workspace server --silent -- !ARGS!
if errorlevel 1 (
  echo.
  echo  [X] Nothing was changed. Read the message above and try again.
  echo.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo    Done. That person signs in with the new details now.
echo    They will be asked to sign in again on every device.
echo ============================================================
echo.
pause
exit /b 0
