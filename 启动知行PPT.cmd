@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title ZhiXing PPT Studio
where node.exe >nul 2>nul
if errorlevel 1 (
 echo 请先安装 Node.js 24 或更新版本。
 pause
 exit /b 1
)
if not exist "node_modules\pptxgenjs\package.json" (
 echo 首次运行，正在安装依赖…
 call npm.cmd ci --no-audit --no-fund
 if errorlevel 1 (
  echo 安装失败，请检查网络后重试。
  pause
  exit /b 1
 )
)
echo 知行 PPT 工作台
echo 浏览器将自动打开。如需手动访问，请使用下方显示的本机地址。
echo 运行期间请保留本窗口，关闭窗口会停止本次启动的服务。
node server.cjs --open
if errorlevel 1 pause
