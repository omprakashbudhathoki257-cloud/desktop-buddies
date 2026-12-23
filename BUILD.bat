@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js LTS from https://nodejs.org then run this again. & pause & exit /b 1)
call npm install && call npm run dist || (echo Build failed. & pause & exit /b 1)
explorer dist
