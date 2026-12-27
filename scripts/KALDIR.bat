@echo off
chcp 65001 >nul
title VS Youtube Video Donusturucu - Kaldirma
echo ============================================
echo    VS Youtube Video Donusturucu - Kaldirma
echo ============================================
echo.
set "PS1=%~dp0scripts\kaldir.ps1"
if not exist "%PS1%" set "PS1=%~dp0kaldir.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
echo.
echo Pencereyi kapatmak icin bir tusa bas...
pause >nul
