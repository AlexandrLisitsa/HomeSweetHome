@echo off
rem Double-click to remove the DTEK monitor. Logged to
rem dtek-monitor-uninstall-<time>.log in this folder.
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" -Uninstall %*
echo.
pause
