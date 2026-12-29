@echo off
setlocal
cd /d "%~dp0"
if not exist "out" mkdir "out"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /codepage:65001 /win32manifest:tools\FolderPicker.manifest /out:out\FolderPicker.exe tools\FolderPicker.cs
if errorlevel 1 exit /b 1
javac --release 21 -encoding UTF-8 -d out src\javiz\*.java
if errorlevel 1 (
  echo Wymagany jest JDK 21 lub nowszy.
  pause
  exit /b 1
)
if "%~1"=="" (
  start "" javaw -cp "out;." javiz.Main
) else (
  start "" javaw -cp "out;." javiz.Main --project "%~1"
)
