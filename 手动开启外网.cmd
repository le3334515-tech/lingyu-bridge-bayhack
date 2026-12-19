@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "LINGYU_NODE=node"
if exist "%~dp0runtime\node.exe" set "LINGYU_NODE=%~dp0runtime\node.exe"
"%LINGYU_NODE%" serve.mjs --share
if errorlevel 1 pause
endlocal
