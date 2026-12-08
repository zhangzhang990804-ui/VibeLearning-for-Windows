@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo ============================================
echo   Vibe Learning  Windows 安装程序
echo ============================================
echo.
set "NODE=%~dp0node\node.exe"
if not exist "%NODE%" (
  echo [错误] 安装包里缺少 node\node.exe，请重新解压完整的压缩包。
  pause
  exit /b 1
)
if not exist "%~dp0install-win.mjs" (
  echo [错误] 安装包里缺少 install-win.mjs。
  pause
  exit /b 1
)
"%NODE%" "%~dp0install-win.mjs"
echo.
pause
endlocal
