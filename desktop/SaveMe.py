"""Save Me desktop (Windows).

Runs Save Me on your PC:
  * a tiny web server on http://127.0.0.1:47123 (only this PC can reach it) that serves the app
    and keeps your boards in %APPDATA%\\Save Me\\boards.json
  * opens the app in its own window (Microsoft Edge / Chrome "app" window, or your default browser)
  * a tray icon near the clock: Open Save Me, Start with Windows, Open data folder, Quit
The browser "Save Me" bookmark button saves into the desktop app while it is running.

Run:   python SaveMe.py            (or the built SaveMe.exe)
Test:  python SaveMe.py --selftest
"""
import json
import os
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

APP_NAME = "Save Me"
VERSION = "1.3.0"
HOST, PORT = "127.0.0.1", 47123
ORIGIN = f"http://{HOST}:{PORT}"
MAX_BODY = 200 * 1024 * 1024  # 200 MB of boards (images included)

BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
APP_HTML = BASE_DIR / "app" / "index.html"
DATA_DIR = Path(os.environ.get("APPDATA", Path.home())) / APP_NAME
DATA_FILE = DATA_DIR / "boards.json"
BACKUP_FILE = DATA_DIR / "boards.backup.json"

_lock = threading.Lock()
_rev = 0


def message_box(text, title=APP_NAME, error=False):
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, title, 0x10 if error else 0x40)
    except Exception:
        print(text)


def read_state():
    with _lock:
        try:
            return DATA_FILE.read_bytes()
        except FileNotFoundError:
            return None


def write_state(body: bytes):
    global _rev
    json.loads(body)  # refuse anything that is not valid JSON
    with _lock:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if DATA_FILE.exists():
            shutil.copyfile(DATA_FILE, BACKUP_FILE)
        tmp = DATA_FILE.with_suffix(".tmp")
        tmp.write_bytes(body)
        os.replace(tmp, DATA_FILE)  # atomic: a crash never leaves a half-written file
        _rev += 1
        return _rev


class Handler(BaseHTTPRequestHandler):
    server_version = "SaveMe/" + VERSION

    def log_message(self, *args):
        pass

    def _allowed(self, api=False):
        # Only this PC, and only pages served by Save Me itself (blocks DNS-rebinding and other websites).
        if self.headers.get("Host") not in (f"{HOST}:{PORT}", f"localhost:{PORT}"):
            return False
        origin = self.headers.get("Origin")
        if origin and origin not in (ORIGIN, f"http://localhost:{PORT}"):
            return False
        if api and self.headers.get("X-SaveMe") != "1":  # custom header = browsers force a CORS check first
            return False
        return True

    def _send(self, code, body=b"", ctype="text/plain; charset=utf-8", extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0].split("#")[0]
        if not self._allowed(api=path in ("/api/state", "/api/rev")):
            return self._send(403, b"Forbidden")
        if path == "/api/ping":
            return self._send(200, json.dumps({"app": "saveme", "version": VERSION}).encode(), "application/json")
        if path == "/api/rev":
            return self._send(200, str(_rev).encode())
        if path == "/api/state":
            data = read_state()
            if data is None:
                return self._send(204, extra={"X-Rev": str(_rev)})
            return self._send(200, data, "application/json", {"X-Rev": str(_rev)})
        if path in ("/", "/index.html"):
            return self._send(200, APP_HTML.read_bytes(), "text/html; charset=utf-8")
        return self._send(404, b"Not found")

    def do_PUT(self):
        if self.path != "/api/state" or not self._allowed(api=True):
            return self._send(403, b"Forbidden")
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return self._send(413, b"Too large")
        try:
            rev = write_state(self.rfile.read(n))
        except ValueError:
            return self._send(400, b"Not JSON")
        except OSError as e:
            return self._send(500, str(e).encode())
        return self._send(200, b"ok", extra={"X-Rev": str(rev)})

    def do_OPTIONS(self):  # never grant CORS to other websites
        self._send(403, b"Forbidden")


def already_running():
    try:
        with urlopen(Request(ORIGIN + "/api/ping", headers={"Host": f"{HOST}:{PORT}"}), timeout=1.5) as r:
            return json.load(r).get("app") == "saveme"
    except Exception:
        return False


def find_browser():
    candidates = []
    for env in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA"):
        root = os.environ.get(env)
        if root:
            candidates += [Path(root) / "Microsoft/Edge/Application/msedge.exe",
                           Path(root) / "Google/Chrome/Application/chrome.exe"]
    return next((str(p) for p in candidates if p.exists()), None)


def open_window():
    exe = find_browser()
    if exe:
        profile = DATA_DIR / "window"
        subprocess.Popen([exe, f"--app={ORIGIN}/", f"--user-data-dir={profile}", "--window-size=1280,820",
                          "--no-first-run", "--no-default-browser-check"], close_fds=True)
    else:
        webbrowser.open(ORIGIN + "/")


# ---- Start with Windows (HKCU\...\Run) ----
RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"


def _launch_cmd():
    if getattr(sys, "frozen", False):
        return f'"{sys.executable}" --background'
    return f'"{sys.executable}" "{Path(__file__).resolve()}" --background'


def autostart_enabled():
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY) as k:
            winreg.QueryValueEx(k, APP_NAME)
            return True
    except OSError:
        return False


def set_autostart(on):
    import winreg
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as k:
        if on:
            winreg.SetValueEx(k, APP_NAME, 0, winreg.REG_SZ, _launch_cmd())
        else:
            try:
                winreg.DeleteValue(k, APP_NAME)
            except OSError:
                pass


def make_icon_image(size=64):
    from PIL import Image, ImageDraw
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 64
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(15 * s), fill=(241, 90, 36, 255))
    d.polygon([(20 * s, 14 * s), (44 * s, 14 * s), (44 * s, 50 * s), (32 * s, 41 * s), (20 * s, 50 * s)], fill="white")
    return img


def run_tray(server):
    import pystray

    def on_open(icon, item):
        open_window()

    def on_autostart(icon, item):
        try:
            set_autostart(not autostart_enabled())
        except OSError as e:
            message_box(f"Could not change the setting:\n{e}", error=True)

    def on_folder(icon, item):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        os.startfile(DATA_DIR)

    def on_quit(icon, item):
        icon.stop()
        server.shutdown()

    menu = pystray.Menu(
        pystray.MenuItem("Open Save Me", on_open, default=True),
        pystray.MenuItem("Start with Windows", on_autostart, checked=lambda item: autostart_enabled()),
        pystray.MenuItem("Open data folder", on_folder),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem(f"Quit {APP_NAME}", on_quit),
    )
    pystray.Icon("SaveMe", make_icon_image(), f"{APP_NAME} {VERSION} — running", menu).run()


def selftest():
    """Starts the server on the real port, saves and reads boards through the API, checks the guards."""
    import tempfile
    global DATA_DIR, DATA_FILE, BACKUP_FILE
    DATA_DIR = Path(tempfile.mkdtemp())
    DATA_FILE, BACKUP_FILE = DATA_DIR / "boards.json", DATA_DIR / "boards.backup.json"
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    def call(method, path, body=None, headers=None):
        req = Request(ORIGIN + path, data=body, method=method, headers=headers or {})
        try:
            with urlopen(req, timeout=5) as r:
                return r.status, r.read(), dict(r.headers)
        except Exception as e:
            return getattr(e, "code", 0), b"", {}

    ok = True
    def check(name, cond):
        nonlocal ok
        ok &= bool(cond)
        print(("PASS " if cond else "FAIL ") + name)

    check("ping", call("GET", "/api/ping")[0] == 200)
    check("app page served", b"Save Me" in call("GET", "/")[1])
    check("empty state = 204", call("GET", "/api/state", headers={"X-SaveMe": "1"})[0] == 204)
    st, _, h = call("PUT", "/api/state", b'{"cards":{"a":{"type":"note"}}}', {"X-SaveMe": "1", "Content-Type": "application/json"})
    check("save boards", st == 200 and h.get("X-Rev") == "1")
    check("read boards back", b'"a"' in call("GET", "/api/state", headers={"X-SaveMe": "1"})[1])
    check("rev counter", call("GET", "/api/rev", headers={"X-SaveMe": "1"})[1] == b"1")
    check("reject without X-SaveMe header", call("GET", "/api/state")[0] == 403)
    check("reject other website (Origin)", call("PUT", "/api/state", b"{}", {"X-SaveMe": "1", "Origin": "https://evil.example"})[0] == 403)
    check("reject non-JSON", call("PUT", "/api/state", b"not json", {"X-SaveMe": "1"})[0] == 400)
    check("reject CORS preflight", call("OPTIONS", "/api/state")[0] == 403)
    check("backup file written", (call("PUT", "/api/state", b'{"cards":{}}', {"X-SaveMe": "1"})[0] == 200) and BACKUP_FILE.exists())
    srv.shutdown()
    print("ALL PASSED" if ok else "SOME CHECKS FAILED")
    return 0 if ok else 1


def main():
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    background = "--background" in sys.argv
    if already_running():
        if not background:
            open_window()
        return
    if not APP_HTML.exists():
        message_box(f"Save Me is missing its app file:\n{APP_HTML}", error=True)
        return
    global _rev
    _rev = 1 if DATA_FILE.exists() else 0
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        message_box(f"Save Me could not start because another program is using port {PORT}.\n"
                    "Close that program, or restart your PC, and try again.", error=True)
        return
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if not background:
        threading.Timer(0.3, open_window).start()
    try:
        run_tray(server)
    except Exception:
        # No tray available: keep serving until the process is closed.
        while True:
            time.sleep(3600)


if __name__ == "__main__":
    main()
