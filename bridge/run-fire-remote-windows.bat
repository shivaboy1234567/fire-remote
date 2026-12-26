@echo off
setlocal enabledelayedexpansion
title Fire Remote - Windows PC Bridge
color 0b

echo ================================================================
echo           FIRE REMOTE - WINDOWS PC BRIDGE LAUNCHER
echo      Control Fire TV with your physical mouse & keyboard
echo ================================================================
echo.

:: 1. Check Node.js
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please download and install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: 2. Check for ADB
echo [*] Checking for Android Debug Bridge (ADB)...
where adb >nul 2>&1
if %ERRORLEVEL% neq 0 (
    if not exist "platform-tools\adb.exe" (
        echo [!] ADB not found on system. Downloading official Google Android Platform-Tools...
        powershell -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile 'platform-tools.zip'"
        echo [*] Extracting platform-tools...
        powershell -Command "Expand-Archive -Path 'platform-tools.zip' -DestinationPath '.' -Force"
        del platform-tools.zip
    )
    set "PATH=%CD%\platform-tools;%PATH%"
    echo [OK] ADB successfully initialized from local platform-tools!
) else (
    echo [OK] System ADB detected!
)

:: 3. Test ADB daemon
echo [*] Starting ADB server daemon...
adb start-server

:: 4. Start Fire Remote App
echo.
echo ================================================================
echo  Starting Fire Remote Server on http://localhost:3000 ...
echo  Keep this console window open while using Fire Remote.
echo ================================================================
echo.

start "" "http://localhost:3000"
npm run dev
pause
