@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22 || major===22 && minor>=12 ? 0 : 1)" 2>nul
if errorlevel 1 (
  echo Install Node.js 22.12 or newer from https://nodejs.org/ and try again.
  goto finish
)
if not exist "node_modules\.bin\vite.cmd" (
  echo Installing the packages listed in package-lock.json...
  call npm.cmd ci
  if errorlevel 1 goto finish
)
echo Starting LightMatch. Leave this window open while you use the app.
call npm.cmd run build
if errorlevel 1 goto finish
call npm.cmd run preview -- --port 4173 --open
:finish
pause
