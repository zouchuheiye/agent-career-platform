@echo off
setlocal
cd /d "%~dp0"
title Agent Atlas
python launcher.py
if errorlevel 1 (
  echo.
  echo Startup failed. See the error above.
  pause
)
