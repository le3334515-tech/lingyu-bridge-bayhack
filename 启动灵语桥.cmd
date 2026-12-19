@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo 直接共读请打开 release\公网共读入口.html，按 Ctrl+C 仅关闭本机账号服务。
set "LINGYU_NODE=node"
if exist "%~dp0runtime\node.exe" set "LINGYU_NODE=%~dp0runtime\node.exe"
"%LINGYU_NODE%" serve.mjs --warm
if errorlevel 1 pause
endlocal
