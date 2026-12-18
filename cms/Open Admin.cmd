@echo off
rem Starts the portfolio admin panel and opens it in the browser.
rem Keep this window open while you edit; close it when you are done.
title Portfolio Admin (close this window to stop the admin)
cd /d "%~dp0.."

rem Already running? Just open the page again.
curl -s -o nul http://localhost:5173/admin && (
  start "" http://localhost:5173/admin
  exit /b
)

if not exist node_modules (
  echo Installing what the admin panel needs, this happens only once...
  call npm install || goto :failed
)

echo Starting the admin panel. It opens in your browser in a moment.
echo Keep this window open while you edit. Close it when you are done.
echo.
call npm run admin
if errorlevel 1 goto :failed
exit /b

:failed
echo.
echo Something went wrong. Take a screenshot of this window.
pause
