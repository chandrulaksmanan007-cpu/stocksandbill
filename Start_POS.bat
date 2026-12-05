@echo off
title RetailPOS India
cd /d "%~dp0"

if not exist "frontend\dist\index.html" (
    echo Building lightweight frontend bundle...
    cd frontend
    call npm run build
    cd ..
)

echo Starting RetailPOS India...
python launch.py
if errorlevel 1 (
    echo.
    echo Failed to start RetailPOS. Ensure Python 3.10+ and requirements are installed.
    pause
)
