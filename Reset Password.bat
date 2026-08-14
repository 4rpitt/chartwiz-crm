@echo off
setlocal EnableDelayedExpansion
title ChartWiz CRM - Reset Password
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
echo  This sets a new password for the owner's account.
echo  You will need the RECOVERY CODE that came with ChartWiz.
echo.
echo  Your leads, students and payments are NOT touched.
echo.

if not exist "server\package.json" (
  echo  [X] This file is not in the ChartWiz folder.
  echo.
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

echo ------------------------------------------------------------
echo.
echo  Recovery code - looks like  ABCD-1234-EFGH-5678
echo  Capital or small letters both work.
echo.
set "CODE="
set /p CODE="  Recovery code: "
if "!CODE!"=="" (
  echo.
  echo  [!] Nothing typed. Nothing was changed.
  echo.
  pause
  exit /b 1
)

echo.
echo  Now choose a NEW password you will remember.
echo  At least 8 characters, must contain a letter and a number.
echo  Please avoid the "!" character.
echo.
REM Shown on screen as you type, on purpose: only the owner is ever sat at this PC,
REM and a hidden prompt makes people think the keyboard has stopped working.
set "NEWPASS="
set /p NEWPASS="  New password: "
if "!NEWPASS!"=="" (
  echo.
  echo  [!] Nothing typed. Nothing was changed.
  echo.
  pause
  exit /b 1
)

echo.
echo  Checking the recovery code...
echo.

REM The built copy needs no dev tools, so it is the reliable path on a PC that only
REM ever runs the app. It exists once the app has been updated at least once.
set "RUNNER="
if exist "server\dist\scripts\recoverAdmin.js" (
  set "RUNNER=node server\dist\scripts\recoverAdmin.js"
) else (
  if exist "node_modules\tsx" (
    set "RUNNER=call npm run recover-admin --workspace server --silent --"
  ) else (
    echo  [X] This copy of ChartWiz is not up to date enough to reset
    echo      the password. Run "Update ChartWiz CRM" first, then
    echo      double-click this file again.
    echo.
    pause
    exit /b 1
  )
)

!RUNNER! "!CODE!" "!NEWPASS!"
set "RC=!errorlevel!"

REM 3 = this install has more than one admin, so it cannot know which to change.
REM Only then is the owner asked a question he would not otherwise understand.
if "!RC!"=="3" (
  echo.
  echo ------------------------------------------------------------
  set "WHICH="
  set /p WHICH="  Type the email of the account to reset: "
  if "!WHICH!"=="" (
    echo  [!] Nothing typed. Nothing was changed.
    echo.
    pause
    exit /b 1
  )
  echo.
  !RUNNER! "!CODE!" "!NEWPASS!" --email "!WHICH!"
  set "RC=!errorlevel!"
)

if not "!RC!"=="0" (
  echo.
  echo  [X] The password was NOT changed. Read the message above.
  echo.
  pause
  exit /b 1
)

echo ============================================================
echo    DONE - you can sign in now
echo ============================================================
echo.
echo    Password:  !NEWPASS!
echo    The email to use is shown just above.
echo.
echo    Open ChartWiz from the Desktop icon and sign in.
echo.
pause
exit /b 0
