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

REM This runs hidden, so a failed update is invisible and can leave the app
REM unbuildable - which shows up later as "ChartWiz will not open". Record what
REM actually happened instead of always claiming success.
if errorlevel 1 (
  echo [%date% %time%] UPDATE FAILED - see update-log.txt. App may not start; run "Fix ChartWiz.bat". >> daily-update-log.txt
  echo The automatic update on %date% at %time% did not finish.> "UPDATE-FAILED-README.txt"
  echo.>> "UPDATE-FAILED-README.txt"
  echo Double-click "Fix ChartWiz.bat" to repair the app.>> "UPDATE-FAILED-README.txt"
  echo Your leads, students and payments are safe.>> "UPDATE-FAILED-README.txt"
  exit /b 1
)

if exist "UPDATE-FAILED-README.txt" del "UPDATE-FAILED-README.txt" >nul 2>nul
echo [%date% %time%] Update finished successfully. >> daily-update-log.txt
exit /b 0
