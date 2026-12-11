@echo off
rem Double-click to install or upgrade the DTEK monitor. Everything it does is
rem logged to dtek-monitor-install-<time>.log in this folder.
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
echo.
pause
