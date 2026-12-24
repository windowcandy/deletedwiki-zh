@echo off
chcp 65001 >nul
setlocal
set "HERE=%~dp0"
set "GAME_DIR=%~1"
if not defined GAME_DIR goto :skip_trim_arg
if "%GAME_DIR:~-1%"=="\" set "GAME_DIR=%GAME_DIR:~0,-1%"
:skip_trim_arg
if not defined GAME_DIR if exist "%ProgramFiles(x86)%\Steam\steamapps\common\Deleted Wiki Clean Up the Lost Files\Deleted Wiki.exe" set "GAME_DIR=%ProgramFiles(x86)%\Steam\steamapps\common\Deleted Wiki Clean Up the Lost Files"
if not defined GAME_DIR for %%D in (C D E F G H) do if exist "%%D:\Steam\steamapps\common\Deleted Wiki Clean Up the Lost Files\Deleted Wiki.exe" set "GAME_DIR=%%D:\Steam\steamapps\common\Deleted Wiki Clean Up the Lost Files"
if not defined GAME_DIR for %%D in (C D E F G H) do if exist "%%D:\Program Files (x86)\Steam\steamapps\common\Deleted Wiki Clean Up the Lost Files\Deleted Wiki.exe" set "GAME_DIR=%%D:\Program Files (x86)\Steam\steamapps\common\Deleted Wiki Clean Up the Lost Files"
if not defined GAME_DIR (
  echo.
  echo Deleted Wiki folder was not found automatically.
  echo Drag the game folder onto this .bat file, or type its full path below.
  echo The folder must contain "Deleted Wiki.exe".
  set /p "GAME_DIR=Game folder: "
)
if not defined GAME_DIR goto :fail
set "GAME_DIR=%GAME_DIR:"=%"
if not defined GAME_DIR goto :fail
if "%GAME_DIR:~-1%"=="\" set "GAME_DIR=%GAME_DIR:~0,-1%"
if not defined GAME_DIR goto :fail
if not exist "%GAME_DIR%\Deleted Wiki.exe" goto :fail
echo.
echo Game folder:
echo   "%GAME_DIR%"
echo Close the game before continuing.
set "ELECTRON_RUN_AS_NODE=1"
"%GAME_DIR%\Deleted Wiki.exe" "%HERE%patch\restore.cjs" "%GAME_DIR%"
set "RC=%ERRORLEVEL%"
set "ELECTRON_RUN_AS_NODE="
echo.
if "%RC%"=="0" (echo Finished.) else (echo [ERROR] Failed with code %RC%. See the message above.)
if not "%DW_ZH_NOPAUSE%"=="1" pause
exit /b %RC%

:fail
echo.
echo [ERROR] Deleted Wiki.exe not found.
echo Drag the game folder onto this .bat file, or type the folder that contains Deleted Wiki.exe.
if not "%DW_ZH_NOPAUSE%"=="1" pause
exit /b 1
