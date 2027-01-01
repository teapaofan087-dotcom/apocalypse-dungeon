@echo off
chcp 65001 >nul
cd /d "%~dp0"
if "%1"=="--server" (
  echo Starting local server on http://127.0.0.1:8765/ ...
  start "" "http://127.0.0.1:8765/"
  node server.mjs
) else (
  start "" "%~dp0index.html"
)
