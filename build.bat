@echo off
rem Builds dist\SaveMe.exe (Windows 10/11, 64-bit). Needs Python 3.10+ (https://www.python.org/downloads/).
cd /d "%~dp0"
where python >nul 2>nul || (echo Python is not installed. Install it from https://www.python.org/downloads/ and run this again. & pause & exit /b 1)
echo Installing build tools...
python -m pip install --quiet --disable-pip-version-check pyinstaller pystray pillow || goto :fail
python desktop\make_icon.py || goto :fail
echo Running self-test...
python desktop\SaveMe.py --selftest || goto :fail
echo Building SaveMe.exe...
python -m PyInstaller --noconfirm --clean --onefile --noconsole --name SaveMe --icon desktop\icon.ico --add-data "app\index.html;app" --distpath dist --workpath build desktop\SaveMe.py || goto :fail
echo.
echo Done: %~dp0dist\SaveMe.exe
certutil -hashfile dist\SaveMe.exe SHA256 | findstr /v "hash"
pause
exit /b 0
:fail
echo Build failed.
pause
exit /b 1
