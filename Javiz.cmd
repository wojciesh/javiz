@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build.ps1"
if errorlevel 1 (
  echo Sprawdz JDK 21 lub nowszy i dostepnosc SnakeYAML.
  pause
  exit /b 1
)
if "%~1"=="" (
  start "" javaw -cp "out;out\snakeyaml-2.5.jar;." javiz.Main
) else (
  start "" javaw -cp "out;out\snakeyaml-2.5.jar;." javiz.Main --project "%~1"
)
