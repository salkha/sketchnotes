@echo off
title Boardnotes
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo Boardnotes needs Python 3.8 or newer. Install it from python.org,
  echo tick "Add Python to PATH" during setup, then open this file again.
  pause
  exit /b 1
)

python server.py
if errorlevel 1 pause
