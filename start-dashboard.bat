@echo off
cd /d "%~dp0"
start "Serveur imprimante 3D" /D "%~dp0" cmd /k node server.js

for /l %%i in (1,1,15) do (
	powershell -NoProfile -Command "try { $connection = Test-NetConnection -ComputerName 127.0.0.1 -Port 3000 -WarningAction SilentlyContinue; if (-not $connection.TcpTestSucceeded) { exit 1 } } catch { exit 1 }" >nul 2>&1
	if not errorlevel 1 goto server_ready
	timeout /t 1 /nobreak >nul
)

echo Le serveur n'a pas demarre sur le port 3000.
pause
exit /b 1

:server_ready
start "" "%~dp0dashboard.html"
