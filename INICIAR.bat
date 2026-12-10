@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js 22.12+ ou 24 LTS e tente novamente.
  pause
  exit /b 1
)
call npm.cmd ci
if errorlevel 1 goto failed
call npm.cmd run dev -- --open
if errorlevel 1 goto failed
exit /b 0

:failed
echo Falha ao iniciar o NEXUS AI. Consulte a mensagem acima.
pause
exit /b 1
