@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo LightMatch - Connect OpenUI
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Please reopen this file after installing Node.js.
  goto finish
)
call :checkkey
if not errorlevel 1 goto ready
echo Keep this window open while you sign in with Thesys in your browser.
set "cli=..\openui-starter\node_modules\@openuidev\cli\dist\index.js"
if exist "%cli%" (
  node "%cli%" generate-api-key --name LightMatch --file .env.local --no-telemetry
) else (
  call npx --yes @openuidev/cli@latest generate-api-key --name LightMatch --file .env.local --no-telemetry
)
call :checkkey
if not errorlevel 1 goto ready
echo SETUP INCOMPLETE - no key was saved. Check for an error above.
goto finish
:ready
echo KEY SAVED - Restart LightMatch and send a request. OpenUI live confirms a response.
:finish
pause
exit /b
:checkkey
node -e "const fs=require('node:fs');process.exit(fs.existsSync('.env.local') && require('node:util').parseEnv(fs.readFileSync('.env.local','utf8')).THESYS_API_KEY?.trim() ? 0 : 1)"
exit /b %errorlevel%
