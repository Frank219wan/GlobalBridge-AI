@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24.2 or later, then run this file again.
  pause
  exit /b 1
)
node "%~dp0demo\rehearse.mjs" %*
if errorlevel 1 (
  pause
  exit /b 1
)
