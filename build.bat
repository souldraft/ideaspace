@echo off
rem Builds dist\Ideaspace.exe (Windows 10/11, 64-bit). Needs Python 3.10+ (https://www.python.org/downloads/).
cd /d "%~dp0"
where python >nul 2>nul || (echo Python is not installed. Install it from https://www.python.org/downloads/ and run this again. & pause & exit /b 1)
echo Installing build tools...
python -m pip install --quiet --disable-pip-version-check pyinstaller pystray pillow || goto :fail
copy /y brand\ideaspace.ico desktop\icon.ico >nul || goto :fail
echo Running self-test...
python desktop\Ideaspace.py --selftest || goto :fail
echo Building Ideaspace.exe...
python -m PyInstaller --noconfirm --clean --onefile --noconsole --name Ideaspace --icon desktop\icon.ico --add-data "app\index.html;app" --add-data "app\css;app\css" --add-data "app\js;app\js" --add-data "app\vendor;app\vendor" --distpath dist --workpath build desktop\Ideaspace.py || goto :fail
echo.
echo Done: %~dp0dist\Ideaspace.exe
certutil -hashfile dist\Ideaspace.exe SHA256 | findstr /v "hash"
pause
exit /b 0
:fail
echo Build failed.
pause
exit /b 1
