"""Makes dist/Ideaspace-Windows.zip from dist/Ideaspace.exe (build.bat runs it after the build), with a short
"Start here" note and the licence, and prints the SHA-256 of both files for the release notes."""
import hashlib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
START = r"""IDEASPACE for Windows 10/11
===========================

1. Make sure you EXTRACTED this zip first
   (right-click the zip > Extract All > Extract).
   Apps can't run from inside a zip.
2. Double-click Ideaspace.exe.
3. If Windows says "Windows protected your PC", click
   More info > Run anyway. (The app isn't code-signed yet.)
4. When Ideaspace asks to install or update, choose Yes.
   From then on open it from the Start menu or desktop shortcut,
   and Windows won't ask again.

Ideaspace opens in its own window, and its icon sits in the
tray near the clock: Open, Start with Windows, Open data
folder, Quit.

Your work is saved on this PC in %APPDATA%\Ideaspace:
boards.json (boards) and tools.json (maps, outlines, pages,
slides).

Help: https://github.com/souldraft/ideaspace/issues
Website: https://souldraft.github.io/ideaspace/
"""
exe, out = ROOT / "dist" / "Ideaspace.exe", ROOT / "dist" / "Ideaspace-Windows.zip"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.write(exe, "Ideaspace/Ideaspace.exe")
    z.writestr("Ideaspace/Start here.txt", START.replace("\n", "\r\n"))
    z.writestr("Ideaspace/LICENSE.txt", (ROOT / "LICENSE").read_text(encoding="utf-8").replace("\n", "\r\n"))
for f in (exe, out):
    print(hashlib.sha256(f.read_bytes()).hexdigest(), f.name, f.stat().st_size)
