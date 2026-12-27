@echo off
chcp 65001 >nul
title VS Youtube Video Donusturucu - Kurulum
echo ============================================
echo    VS Youtube Video Donusturucu - Kurulum
echo ============================================
echo.
set "PS1=%~dp0scripts\kurulum.ps1"
if not exist "%PS1%" set "PS1=%~dp0kurulum.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
echo.
echo Pencereyi kapatmak icin bir tusa bas...
pause >nul
