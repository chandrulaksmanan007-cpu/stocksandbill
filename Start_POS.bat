@echo off
title RetailPOS India
cd /d "%~dp0"

echo Checking Python dependencies...
python -c "import flask, flask_sqlalchemy, flask_jwt_extended, flask_cors, marshmallow, yaml" >nul 2>&1
if errorlevel 1 (
    echo Installing Python dependencies...
    python -m pip install -r backend\requirements.txt
    if errorlevel 1 (
        echo Failed to install Python dependencies.
        pause
        exit /b 1
    )
)

if not exist "frontend\dist\index.html" (
    echo Building lightweight frontend bundle...
    cd frontend
    if not exist "node_modules" (
        echo Installing frontend packages...
        call npm install
        if errorlevel 1 (
            echo Failed to install frontend packages. Ensure Node.js is installed.
            cd ..
            pause
            exit /b 1
        )
    )
    call npm run build
    if errorlevel 1 (
        echo Frontend build failed.
        cd ..
        pause
        exit /b 1
    )
    cd ..
)

echo Starting RetailPOS India...
python launch.py
if errorlevel 1 (
    echo.
    echo Failed to start RetailPOS. Ensure Python 3.10+ and Node.js are installed.
    pause
)
