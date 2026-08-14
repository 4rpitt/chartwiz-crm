@echo off
setlocal EnableDelayedExpansion
title ChartWiz CRM - Forgot Password
cd /d "%~dp0"

REM Dev tools may be needed if the app was never rebuilt.
set "NODE_ENV="
set "npm_config_production=false"
set "npm_config_omit="

cls
echo ============================================================
echo    CHARTWIZ CRM  -  Forgot your password?
echo ============================================================
echo.
echo  This gives you a SIGN-IN CODE. Use it like a password to
echo  get in, then choose a new password inside ChartWiz.
echo.
echo  The code only works on THIS computer, and only for the
echo  next 30 minutes.
echo.
echo  Your leads, students and payments are NOT touched.
echo.

if not exist "server\package.json" (
  echo  [X] This file is not in the ChartWiz folder.
  echo      Move it into C:\ChartWiz and double-click it again.
  echo.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo  [X] Node.js is not installed on this computer.
  echo      Install it once from https://nodejs.org then run this again.
  echo.
  pause
  exit /b 1
)

REM The built copy needs no dev tools, so it is the reliable path on a PC that only
REM ever runs the app. It exists once the app has been updated at least once.
set "RUNNER="
if exist "server\dist\scripts\issueLoginCode.js" (
  set "RUNNER=node server\dist\scripts\issueLoginCode.js"
) else (
  if exist "node_modules\tsx" (
    set "RUNNER=call npm run login-code --workspace server --silent --"
  ) else (
    echo  [X] This copy of ChartWiz is not up to date enough yet.
    echo      Run "Update ChartWiz CRM" first, then double-click
    echo      this file again.
    echo.
    pause
    exit /b 1
  )
)

echo  Creating your sign-in code...

!RUNNER!
set "RC=!errorlevel!"

REM 3 = this install has more than one admin, so it cannot know which to use.
REM Only then is the owner asked a question he would not otherwise understand.
if "!RC!"=="3" (
  echo ------------------------------------------------------------
  set "WHICH="
  set /p WHICH="  Type the email you sign in with: "
  if "!WHICH!"=="" (
    echo.
    echo  [!] Nothing typed. No code was created.
    echo.
    pause
    exit /b 1
  )
  echo.
  !RUNNER! --email "!WHICH!"
  set "RC=!errorlevel!"
)

if not "!RC!"=="0" (
  echo.
  echo  [X] No sign-in code was created. Read the message above.
  echo.
  pause
  exit /b 1
)

echo ------------------------------------------------------------
echo.
echo   WHAT TO DO NOW
echo.
echo   1. Open ChartWiz using the Desktop icon.
echo   2. Type the code above where the password goes.
echo   3. Once you are in: Settings, then Change Password.
echo   4. Put the code in "current password" and pick your new one.
echo.
echo   Keep this window open until you have signed in.
echo.
pause
exit /b 0
