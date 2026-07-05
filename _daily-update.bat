@echo off
REM ==========================================================================
REM  Runs daily via Windows Task Scheduler. Updates ChartWiz ONLY if a newer
REM  version is available online (otherwise it does nothing). Kept silent.
REM ==========================================================================
cd /d "%~dp0"
set "NODE_ENV="
set "npm_config_production=false"
set "npm_config_omit="

REM Need git + a cloned repo to check for updates.
where git >nul 2>nul || exit /b 0
if not exist ".git" exit /b 0

git fetch origin main >nul 2>&1
if errorlevel 1 (
  echo [%date% %time%] No internet / fetch failed - skipping. >> daily-update-log.txt
  exit /b 0
)

for /f %%i in ('git rev-parse HEAD 2^>nul') do set "LOCAL=%%i"
for /f %%i in ('git rev-parse origin/main 2^>nul') do set "REMOTE=%%i"

if "%REMOTE%"=="" exit /b 0
if /i "%LOCAL%"=="%REMOTE%" (
  echo [%date% %time%] Already up to date. >> daily-update-log.txt
  exit /b 0
)

echo [%date% %time%] Update available - updating now... >> daily-update-log.txt
call "Update ChartWiz CRM.bat" silent
echo [%date% %time%] Update finished. >> daily-update-log.txt
exit /b 0
