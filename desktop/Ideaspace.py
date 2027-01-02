"""Ideaspace desktop (Windows).

Runs Ideaspace on your PC:
  * a tiny web server on http://127.0.0.1:47123 (only this PC can reach it) that serves the app
    and keeps your boards in %APPDATA%\\Ideaspace\\boards.json, and your maps, outlines, pages and decks in tools.json
  * opens the app in its own window (Microsoft Edge / Chrome "app" window, or your default browser)
  * a tray icon near the clock: Open Ideaspace, Start with Windows, Open data folder, Quit
The browser "Ideaspace" bookmark button saves into the desktop app while it is running.
Boards from the old "Save Me" app are copied over the first time Ideaspace starts.

Run:   python Ideaspace.py            (or the built Ideaspace.exe)
AI:    Ideaspace.exe --mcp            (an AI app starts this to read boards and add cards; see ai_connector.py)
Test:  python Ideaspace.py --selftest
"""
import ipaddress
import json
import re
import os
import socket
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qs, urljoin, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

import ai_connector
import updater
import window_watch

APP_NAME = "Ideaspace"
VERSION = "2.12.7"
OLD_NAME = "Save Me"  # the app's name before 2.0
TEST_PORT = os.environ.get("IDEASPACE_TEST_PORT")  # only for testing a build beside the Ideaspace in use; needs its own APPDATA too
HOST, PORT = "127.0.0.1", int(TEST_PORT or 47123)
ORIGIN = f"http://{HOST}:{PORT}"
MAX_BODY = 200 * 1024 * 1024  # 200 MB of boards (images included)

BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
APP_HTML = BASE_DIR / "app" / "index.html"
APP_DIR = (BASE_DIR / "app").resolve()
# The app's own files besides index.html: only these folders and file types are ever served, and only from inside app/.
STATIC_RE = re.compile(r"^/(css|js|vendor|fonts)/[A-Za-z0-9_\-./]+\.(css|js|woff2|svg|png|txt)$")
STATIC_TYPES = {"css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8", "woff2": "font/woff2",
                "svg": "image/svg+xml", "png": "image/png", "txt": "text/plain; charset=utf-8"}
DATA_DIR = Path(os.environ.get("APPDATA", Path.home())) / APP_NAME
DATA_FILE = DATA_DIR / "boards.json"
BACKUP_FILE = DATA_DIR / "boards.backup.json"
TOOLS_FILE = DATA_DIR / "tools.json"          # maps, outlines, pages, decks and the links between them
TOOLS_BACKUP = DATA_DIR / "tools.backup.json"
TOOL_KEYS = {"maps", "outlines", "pages", "decks", "links", "meta"}
OLD_DATA_DIR = Path(os.environ.get("APPDATA", Path.home())) / OLD_NAME
INSTALL_DIR = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Programs" / APP_NAME
INSTALLED_EXE = INSTALL_DIR / f"{APP_NAME}.exe"
NO_INSTALL_FLAG = DATA_DIR / "dont-ask-install"
UPDATE_FILE = DATA_DIR / "update.json"  # {"auto": false} when somebody switched automatic updates off
# The "saveme" ping id and the X-SaveMe header keep their old names, so old bookmark buttons keep working.

_lock = threading.Lock()
_rev = int(time.time() * 1000)  # never a number an earlier run already gave out (#151)


def message_box(text, title=APP_NAME, error=False):
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, title, 0x10 if error else 0x40)
    except Exception:
        print(text)


def ask_yes_no(text, title=APP_NAME):
    try:
        import ctypes
        return ctypes.windll.user32.MessageBoxW(None, text, title, 0x04 | 0x20 | 0x40000) == 6  # Yes/No, question, topmost
    except Exception:
        return False


def vtuple(v):
    try:
        return tuple(int(x) for x in str(v).split(".")[:3])
    except ValueError:
        return (0, 0, 0)


def _run(args):
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    return subprocess.run(args, capture_output=True, text=True, creationflags=flags, timeout=30)


def running_version():
    """The version of the Ideaspace (or old Save Me) that owns the port, or None if none is running."""
    try:
        with urlopen(Request(ORIGIN + "/api/ping", headers={"Host": f"{HOST}:{PORT}"}), timeout=1.5) as r:
            d = json.load(r)
            return d.get("version", "0") if d.get("app") == "saveme" else None
    except Exception:
        return None


def port_owner_pid():
    try:
        for line in _run(["netstat", "-ano", "-p", "TCP"]).stdout.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[1] == f"{HOST}:{PORT}" and parts[3].upper() == "LISTENING":
                return int(parts[4])
    except Exception:
        pass
    return None


def close_running_copy():
    """Closes an Ideaspace that is already running (an older version, or before installing), and its window."""
    try:  # 2.9.2 and later quit when asked
        urlopen(Request(ORIGIN + "/api/quit", data=b"", method="POST", headers={"Host": f"{HOST}:{PORT}", "X-SaveMe": "1"}), timeout=2)
    except Exception:
        pass
    for _ in range(10):
        if running_version() is None:
            break
        time.sleep(0.3)
    else:  # older versions can't be asked: end the program that owns the port, if it is Ideaspace / Save Me
        pid = port_owner_pid()
        if pid and pid != os.getpid():
            name = _run(["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV", "/NH"]).stdout.lower()
            if "ideaspace" in name or "save me" in name or "saveme" in name:
                _run(["taskkill", "/PID", str(pid), "/F"])
    # Leftover copies (each start of an old version could stay open), never this one or its launcher
    if not TEST_PORT:
        _run(["taskkill", "/F", "/IM", f"{APP_NAME}.exe", "/FI", f"PID ne {os.getpid()}", "/FI", f"PID ne {os.getppid()}"])
    # The old app window still shows the old page: close it (only windows using Ideaspace's own profile)
    profile = str(DATA_DIR / "window").replace("'", "''")
    _run(["powershell", "-NoProfile", "-Command",
          f"Get-CimInstance Win32_Process | Where-Object {{ $_.CommandLine -like '*{profile}*' }} | "
          "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"])
    for _ in range(20):
        if running_version() is None:
            return True
        time.sleep(0.25)
    return False


def make_shortcut(lnk, target):
    lnk.parent.mkdir(parents=True, exist_ok=True)
    q = lambda x: str(x).replace("'", "''")
    _run(["powershell", "-NoProfile", "-Command",
          f"$s=(New-Object -ComObject WScript.Shell).CreateShortcut('{q(lnk)}');$s.TargetPath='{q(target)}';"
          f"$s.WorkingDirectory='{q(target.parent)}';$s.Description='Ideaspace — collect, connect, present';$s.Save()"])


def desktop_dir():
    try:
        out = _run(["powershell", "-NoProfile", "-Command", "[Environment]::GetFolderPath('Desktop')"]).stdout.strip()
        if out:
            return Path(out)
    except Exception:
        pass
    return Path.home() / "Desktop"


def install():
    """Copies Ideaspace into %LOCALAPPDATA%\\Programs\\Ideaspace with Start menu and desktop shortcuts, then starts it there."""
    INSTALL_DIR.mkdir(parents=True, exist_ok=True)
    tmp = INSTALLED_EXE.with_suffix(".new")
    with open(sys.executable, "rb") as src, open(tmp, "wb") as dst:
        shutil.copyfileobj(src, dst, 1024 * 1024)
    try:
        os.replace(tmp, INSTALLED_EXE)
    except PermissionError:  # an AI app has the old copy open (--mcp): Windows won't replace it, but does let it be renamed
        aside = INSTALL_DIR / f"{APP_NAME}.old-{int(time.time())}"
        os.replace(INSTALLED_EXE, aside)
        try:
            os.replace(tmp, INSTALLED_EXE)
        except OSError:
            os.replace(aside, INSTALLED_EXE)  # never leave it without a program
            raise
    make_shortcut(Path(os.environ.get("APPDATA", Path.home())) / "Microsoft/Windows/Start Menu/Programs" / f"{APP_NAME}.lnk", INSTALLED_EXE)
    make_shortcut(desktop_dir() / f"{APP_NAME}.lnk", INSTALLED_EXE)
    if autostart_enabled():
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as k:
            winreg.SetValueEx(k, APP_NAME, 0, winreg.REG_SZ, f'"{INSTALLED_EXE}" --background')
    subprocess.Popen([str(INSTALLED_EXE)], close_fds=True, cwd=str(INSTALL_DIR))


def remove_old_copies():
    """The copies install() had to rename, once nothing has them open any more."""
    for f in INSTALL_DIR.glob(f"{APP_NAME}.old-*"):
        try:
            f.unlink()
        except OSError:
            pass


def maybe_install():
    """Run from a download (not the installed copy)? Offer to install, so Windows stops asking every time.
    Returns True when the installed copy was started and this one should end."""
    if not getattr(sys, "frozen", False) or os.name != "nt":
        return False
    try:
        if Path(sys.executable).resolve().parent == INSTALL_DIR.resolve():
            return False
    except OSError:
        return False
    if NO_INSTALL_FLAG.exists():
        return False
    update = INSTALLED_EXE.exists()
    text = (f"Update the installed Ideaspace to {VERSION}?" if update else "Install Ideaspace on this PC?") + (
        "\n\nIdeaspace will be copied to your user's Programs folder, with shortcuts in the Start menu and on the desktop. "
        "Open it from there and Windows won't ask \"Run anyway\" again.\n\n"
        "Your boards stay where they are. Nothing is changed for other users.\n\n"
        "Choose No to just run it from here (you won't be asked again).")
    if not ask_yes_no(text):
        try:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            NO_INSTALL_FLAG.write_text("Delete this file to be asked about installing Ideaspace again.\n")
        except OSError:
            pass
        return False
    if running_version() is not None:
        close_running_copy()
    try:
        install()
    except OSError as e:
        message_box(f"Ideaspace could not be installed:\n{e}\n\nIt will run from here instead.", error=True)
        return False
    return True


def migrate_old_data(old_dir=None, new_dir=None):
    """Copies boards from the old "Save Me" folder the first time Ideaspace runs. The old files are left in place."""
    old_dir, new_dir = Path(old_dir or OLD_DATA_DIR), Path(new_dir or DATA_DIR)
    if (new_dir / "boards.json").exists() or not (old_dir / "boards.json").exists():
        return False
    new_dir.mkdir(parents=True, exist_ok=True)
    for name in ("boards.json", "boards.backup.json"):
        if (old_dir / name).exists():
            shutil.copy2(old_dir / name, new_dir / name)
    return True


class Outdated(Exception):
    """Something else saved the boards since the sender last read them (#151)."""


def read_state():
    return read_state_rev()[0]


def read_state_rev():
    """The boards and their number, read together, so they always belong to each other."""
    with _lock:
        try:
            return DATA_FILE.read_bytes(), _rev
        except FileNotFoundError:
            return None, _rev


def write_state(body: bytes, based_on=None):
    """based_on: the number of the boards the sender has. If they changed since, nothing is written (#151)."""
    global _rev
    json.loads(body)  # refuse anything that is not valid JSON
    with _lock:
        if based_on is not None and based_on != str(_rev):
            raise Outdated
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if DATA_FILE.exists():
            shutil.copyfile(DATA_FILE, BACKUP_FILE)
        tmp = DATA_FILE.with_suffix(".tmp")
        tmp.write_bytes(body)
        os.replace(tmp, DATA_FILE)  # atomic: a crash never leaves a half-written file
        _rev += 1
        return _rev


def read_tools():
    with _lock:
        try:
            return TOOLS_FILE.read_bytes()
        except FileNotFoundError:
            return None


def write_tools(body: bytes):
    """tools.json: an object whose values are lists, under known keys only. Same safety as boards: backup, atomic."""
    data = json.loads(body)
    if not isinstance(data, dict) or not set(data) <= TOOL_KEYS or not all(isinstance(v, list) for v in data.values()):
        raise ValueError("not a tools file")
    with _lock:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if TOOLS_FILE.exists():
            shutil.copyfile(TOOLS_FILE, TOOLS_BACKUP)
        tmp = TOOLS_FILE.with_suffix(".tmp")
        tmp.write_bytes(body)
        os.replace(tmp, TOOLS_FILE)


def keep_copy(why):
    """A dated copy of boards.json and tools.json before a one-time change (moving slides off boards). Never overwritten."""
    if why not in ("pre-v3",):
        raise ValueError("unknown reason")
    stamp = time.strftime("%Y%m%d-%H%M%S")
    made = []
    with _lock:
        for f in (DATA_FILE, TOOLS_FILE):
            if f.exists():
                dest = DATA_DIR / f"{f.stem}.{why}-{stamp}.json"
                shutil.copy2(f, dest)
                made.append(dest.name)
    return made


class _MetaParser(HTMLParser):
    """Collects <meta property/name=… content=…> and the <title> of a web page."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta, self.title, self._in_title = {}, "", False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key and a.get("content") and key not in self.meta:
                self.meta[key] = a["content"]
        elif tag == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def _public_host(host):
    """True only for hosts on the public internet (no localhost / home network addresses)."""
    try:
        infos = socket.getaddrinfo(host, None)
    except OSError:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0].split("%")[0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            return False
    return True


class _SafeRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        p = urlparse(newurl)
        if p.scheme not in ("http", "https") or not p.hostname or not _public_host(p.hostname):
            raise ValueError("redirect to a blocked address")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_preview(url):
    """Title, description and preview picture (og:image) of a public web page."""
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname or not _public_host(p.hostname):
        raise ValueError("blocked address")
    opener = build_opener(_SafeRedirect)
    req = Request(url, headers={"User-Agent": f"Mozilla/5.0 (Windows NT 10.0; Win64; x64) Ideaspace/{VERSION}",
                                "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en"})
    with opener.open(req, timeout=8) as r:
        if "html" not in (r.headers.get("Content-Type") or ""):
            return {}
        raw = r.read(1_500_000)
        charset = r.headers.get_content_charset() or "utf-8"
        final = r.geturl()
    parser = _MetaParser()
    try:
        parser.feed(raw.decode(charset, "replace"))
    except Exception:
        pass
    m = parser.meta
    img = m.get("og:image") or m.get("og:image:url") or m.get("og:image:secure_url") or m.get("twitter:image") or m.get("twitter:image:src") or ""
    img = urljoin(final, img.strip()) if img else ""
    return {
        "title": (m.get("og:title") or parser.title or "").strip()[:300],
        "desc": (m.get("og:description") or m.get("description") or m.get("twitter:description") or "").strip()[:600],
        "img": img if img.startswith(("http://", "https://")) else "",
    }


def can_frame(url):
    """#186: may this public page be shown inside Ideaspace? Reads only the website's own rules. None: it doesn't say."""
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname or not _public_host(p.hostname):
        raise ValueError("blocked address")
    req = Request(url, headers={"User-Agent": f"Mozilla/5.0 (Windows NT 10.0; Win64; x64) Ideaspace/{VERSION}", "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en"})
    try:
        with build_opener(_SafeRedirect).open(req, timeout=5) as r:
            return frame_rule(r.headers)
    except HTTPError as e: # a page that answers "no" to us may still say what its rules are
        return False if frame_rule(e.headers) is False else None


def frame_rule(headers):
    rules = [x.strip() for v in headers.get_all("Content-Security-Policy") or [] for x in re.split("[;,]", v) if x.strip().lower().split(" ")[0] == "frame-ancestors"]
    if rules:
        return all(any(s in ("*", "http:", ORIGIN) for s in r.lower().split()[1:]) for r in rules)
    return not any(v.strip().lower().startswith(("deny", "sameorigin")) for v in headers.get_all("X-Frame-Options") or [])


def static_file(path):
    """The bytes of one of the app's own files (css/js/...), or None. Refuses anything outside app/."""
    if ".." in path or not STATIC_RE.match(path):
        return None
    f = (APP_DIR / path.lstrip("/")).resolve()
    try:
        f.relative_to(APP_DIR)
    except ValueError:
        return None
    return f.read_bytes() if f.is_file() else None


class Handler(BaseHTTPRequestHandler):
    server_version = "Ideaspace/" + VERSION

    def log_message(self, *args):
        pass

    def _allowed(self, api=False):
        # Only this PC, and only pages served by Ideaspace itself (blocks DNS-rebinding and other websites).
        if self.headers.get("Host") not in (f"{HOST}:{PORT}", f"localhost:{PORT}"):
            return False
        origin = self.headers.get("Origin")
        if origin and origin not in (ORIGIN, f"http://localhost:{PORT}"):
            return False
        if api and self.headers.get("X-SaveMe") != "1":  # custom header = browsers force a CORS check first
            return False
        return True

    def _refuse(self, code=403, msg=b"Forbidden"):
        # read a small request body first: answering without reading it can make Windows reset the connection
        n = int(self.headers.get("Content-Length") or 0)
        if 0 < n <= 1024 * 1024:
            self.rfile.read(n)
        return self._send(code, msg)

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
        if not self._allowed(api=path in ("/api/state", "/api/rev", "/api/preview", "/api/frame", "/api/tools", "/api/update")):
            return self._send(403, b"Forbidden")
        if path == "/api/preview":
            url = (parse_qs(urlparse(self.path).query).get("url") or [""])[0]
            try:
                data = fetch_preview(url)
            except Exception:
                return self._send(422, b"No preview")
            return self._send(200, json.dumps(data).encode(), "application/json")
        if path == "/api/frame":
            try:
                ok = can_frame((parse_qs(urlparse(self.path).query).get("url") or [""])[0])
            except Exception:
                return self._send(422, b"Not known")
            return self._send(200, json.dumps({"ok": ok}).encode(), "application/json")
        if path == "/api/ping":
            return self._send(200, json.dumps({"app": "saveme", "version": VERSION}).encode(), "application/json")
        if path == "/api/update":
            return self._send(200, json.dumps(UPDATES.status()).encode(), "application/json")
        if path == "/api/rev":
            UPDATES.used(self.headers.get("X-Active") == "1")
            return self._send(200, str(_rev).encode())
        if path == "/api/state":
            data, rev = read_state_rev()
            if data is None:
                return self._send(204, extra={"X-Rev": str(rev)})
            return self._send(200, data, "application/json", {"X-Rev": str(rev)})
        if path == "/api/tools":
            data = read_tools()
            return self._send(204) if data is None else self._send(200, data, "application/json")
        if path == "/api/window" and self.headers.get("Origin") and self.headers.get("Upgrade", "").lower() == "websocket":
            return WATCH.serve(self)
        if path in ("/", "/index.html"):
            return self._send(200, APP_HTML.read_bytes(), "text/html; charset=utf-8")
        body = static_file(path)
        if body is not None:
            return self._send(200, body, STATIC_TYPES[path.rsplit(".", 1)[1]])
        return self._send(404, b"Not found")

    def do_POST(self):
        if self.path.startswith("/api/keep?") and self._allowed(api=True):
            why = (parse_qs(urlparse(self.path).query).get("why") or [""])[0]
            try:
                return self._send(200, json.dumps(keep_copy(why)).encode(), "application/json")
            except ValueError:
                return self._send(400, b"Unknown reason")
            except OSError as e:
                return self._send(500, str(e).encode())
        if self.path.startswith("/api/update?do=") and self._allowed(api=True):
            what = self.path.split("=", 1)[1]
            if what == "check":  # the answer comes at once; a download goes on by itself
                ok = UPDATES.check(wait=False)
                return self._send(200, json.dumps(UPDATES.status()).encode(), "application/json") if ok else self._send(502, b"The website could not be asked")
            if what in ("auto-on", "auto-off"):
                try:
                    UPDATES.set_auto(what == "auto-on")
                except OSError as e:
                    return self._send(500, str(e).encode())
                return self._send(200, b"ok")
            if what in ("install", "install-quiet"):
                if UPDATES.state != "ready" or not UPDATES.can or (what == "install-quiet" and UPDATES.in_use()):  # somebody works in another window
                    return self._send(409, b"Not now")
                if not UPDATES.busy.acquire(timeout=5):
                    return self._send(409, b"Not now")
                self._send(200, b"ok")
                threading.Timer(0.3, UPDATES.install, kwargs={"locked": True}).start()
                return
            return self._send(400, b"Unknown request")
        if self.path != "/api/quit" or not self._allowed(api=True):
            return self._refuse()
        self._send(200, b"bye")
        def bye():
            WATCH.leaving = True
            LOG("end: asked to quit (an installation, or a newer version)")
            _lock.acquire(timeout=10)  # never in the middle of writing boards
            os._exit(0)
        threading.Timer(0.2, bye).start()

    def do_PUT(self):
        if self.path not in ("/api/state", "/api/tools") or not self._allowed(api=True):
            return self._refuse()
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return self._send(413, b"Too large")
        if self.path == "/api/tools":
            try:
                write_tools(self.rfile.read(n))
            except ValueError:
                return self._send(400, b"Not a tools file")
            except OSError as e:
                return self._send(500, str(e).encode())
            return self._send(200, b"ok")
        try:
            rev = write_state(self.rfile.read(n), self.headers.get("X-Based-On"))
        except Outdated:
            return self._send(409, b"Changed meanwhile")
        except ValueError:
            return self._send(400, b"Not JSON")
        except OSError as e:
            return self._send(500, str(e).encode())
        return self._send(200, b"ok", extra={"X-Rev": str(rev)})

    def do_OPTIONS(self):  # never grant CORS to other websites
        self._send(403, b"Forbidden")


class Server(ThreadingHTTPServer):
    """Only one program may own the port. (Python's default lets a second copy share it on Windows.)"""
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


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
        proc = subprocess.Popen([exe, f"--app={ORIGIN}/", f"--user-data-dir={profile}", "--window-size=1280,820",
                          "--no-first-run", "--no-default-browser-check"] + (["--window-position=-4000,-4000", f"--remote-debugging-port={PORT + 1}"] if TEST_PORT else []), close_fds=True)
        WATCH.opened(proc)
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


def remove_old_autostart():
    """The old Save Me app may still be set to start with Windows; Ideaspace replaces it."""
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_ALL_ACCESS) as k:
            old = winreg.QueryValueEx(k, OLD_NAME)[0]
            if "saveme" in old.lower().replace(" ", ""):
                winreg.DeleteValue(k, OLD_NAME)
                winreg.SetValueEx(k, APP_NAME, 0, winreg.REG_SZ, _launch_cmd())
    except OSError:
        pass


def make_icon_image(size=64):
    """The Ideaspace logo: three connected cards and a spark on orange."""
    from PIL import Image, ImageDraw
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = size / 512
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(116 * k), fill=(241, 90, 36, 255))
    for x0, y0 in ((76, 100), (276, 100), (76, 284)):
        d.rounded_rectangle([x0 * k, y0 * k, (x0 + 160) * k, (y0 + 128) * k], radius=max(1, int(26 * k)), fill="white")
    w = max(1, int(28 * k))
    d.line([(236 * k, 164 * k), (276 * k, 164 * k)], fill="white", width=w)
    d.line([(156 * k, 228 * k), (156 * k, 284 * k)], fill="white", width=w)
    spark = [(356, 262), (372, 332), (442, 348), (372, 364), (356, 434), (340, 364), (270, 348), (340, 332)]
    d.polygon([(x * k, y * k) for x, y in spark], fill=(255, 233, 168, 255))
    return img


def ai_settings():
    """What an AI app has to be told to start the connector, as the settings text most of them use."""
    cmd = {"command": sys.executable, "args": ["--mcp"]} if getattr(sys, "frozen", False) else {"command": sys.executable, "args": [str(Path(__file__).resolve()), "--mcp"]}
    return json.dumps({"mcpServers": {"ideaspace": cmd}}, indent=2)


def connect_ai():
    text = ("Ideaspace can let an AI app on this PC, such as Claude, read your boards and add cards to them. "
            "It can't change or delete anything. What it reads goes to that AI's company, as when you paste text into it.\n\n"
            "Copy the settings now?\n\nThen, in the Claude app: Settings > Developer > Edit Config, paste them into the file and save it. "
            "If the file already has an \"mcpServers\" part, add only the \"ideaspace\" lines inside it.\n\n"
            "Then quit Claude fully: right-click its icon near the clock (it may be behind the small ^ arrow) and choose Quit. "
            "Closing its window is not enough. Open Claude again and ask: \"List my Ideaspace boards.\"\n\n"
            "Keep Ideaspace running while you use it.")
    if ask_yes_no(text, "Connect an AI app"):
        try:
            # Plain ASCII (json.dumps writes other letters as \uXXXX): "utf-16" put an invisible mark first, and AI apps then refused the file.
            subprocess.run(["clip"], input=ai_settings().encode("ascii"), check=True, timeout=10, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except (OSError, subprocess.SubprocessError) as e:
            message_box(f"The settings could not be copied:\n{e}\n\n{ai_settings()}", error=True)


def run_ai_connector():
    """Talks to the AI app over standard input and output. The built program has no console, so Python may not have opened them."""
    inp = sys.stdin.buffer if sys.stdin else os.fdopen(0, "rb")
    out = sys.stdout.buffer if sys.stdout else os.fdopen(1, "wb")
    ai_connector.serve(ORIGIN, VERSION, inp, out)


_running = {}  # "server" and "tray" of this program, for updating


def restart_as(exe, version):
    """Hands the port to the new program at `exe` and ends this one. False (and this one goes on) when it doesn't answer."""
    server = _running["server"]
    WATCH.leaving = True
    LOG(f"end: update to {version}")
    server.shutdown()
    with _lock:  # never in the middle of writing boards
        server.server_close()
    new = None
    try:
        new = subprocess.Popen([str(exe), "--updated"], close_fds=True, cwd=str(exe.parent), env=updater.clean_env())
        until = time.monotonic() + 90
        while time.monotonic() < until:
            if running_version() == version:
                if "tray" in _running:
                    _running["tray"].stop()  # takes the icon away; two would be confusing
                threading.Timer(1, lambda: (_lock.acquire(timeout=10), os._exit(0))).start()
                return True
            if new.poll() is not None:
                break
            time.sleep(0.5)
    except OSError:
        pass
    while True:  # this one has to answer again, however long that takes
        try:
            if new and new.poll() is None:
                _run(["taskkill", "/PID", str(new.pid), "/T", "/F"])
            _running["server"] = open_server(40)
            break
        except (OSError, subprocess.SubprocessError):
            time.sleep(1)
    threading.Thread(target=_running["server"].serve_forever, daemon=True).start()
    WATCH.leaving = False
    LOG(f"start: {VERSION} goes on; {version} did not start")
    return False


def open_server(tries=1):
    """The port can stay taken for a moment after another Ideaspace let it go."""
    for i in range(tries):
        try:
            return Server((HOST, PORT), Handler)
        except OSError:
            if i == tries - 1:
                raise
            time.sleep(0.5)


def installed_copy():
    try:
        return bool(getattr(sys, "frozen", False)) and os.name == "nt" and Path(sys.executable).resolve() == INSTALLED_EXE.resolve()
    except OSError:
        return False


UPDATES = updater.Updater(VERSION, INSTALLED_EXE, UPDATE_FILE, installed_copy(), restart_as)


def window_browsers():
    """The browsers that show Ideaspace's own window: only those with Ideaspace's own profile folder, never the browser in daily use."""
    profile = str(DATA_DIR / "window").replace("'", "''")
    try:
        out = _run(["powershell", "-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' or Name='chrome.exe'\" | "
                    f"Where-Object {{ $_.CommandLine -and $_.CommandLine.Contains('{profile}') -and $_.CommandLine -notmatch '--type=' }} | ForEach-Object {{ $_.ProcessId }}"]).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    return [int(x) for x in out.split() if x.isdigit()]


def end_browser(pid):
    try:
        _run(["taskkill", "/F", "/T", "/PID", str(pid)])
    except (OSError, subprocess.SubprocessError):
        pass


LOG = window_watch.Log(DATA_DIR / "Ideaspace.log")
WATCH = window_watch.Watch(lambda: open_window(), window_browsers, end_browser, LOG, lambda: UPDATES.last_use)


def log_crashes():
    """A fault that would end this program silently is written into Ideaspace.log first."""
    import faulthandler
    import traceback
    say = lambda what, kind, e, tb: LOG(f"fault in {what}: " + " / ".join(x.strip().replace("\n", " ") for x in traceback.format_exception(kind, e, tb)[-3:])[:600])
    sys.excepthook = lambda k, e, tb: say("the program", k, e, tb)
    threading.excepthook = lambda a: say("a thread", a.exc_type, a.exc_value, a.exc_traceback)
    try:
        _running["log"] = open(LOG.path, "a", encoding="utf-8")
        faulthandler.enable(_running["log"], all_threads=False)
    except (OSError, ValueError, RuntimeError):
        pass


def run_tray():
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
        WATCH.leaving = True
        LOG("end: Quit in the menu")
        icon.stop()
        _running["server"].shutdown()
        _running["server"].server_close()

    menu = pystray.Menu(
        pystray.MenuItem("Open Ideaspace", on_open, default=True),
        pystray.MenuItem("Start with Windows", on_autostart, checked=lambda item: autostart_enabled()),
        pystray.MenuItem("Open data folder", on_folder),
        pystray.MenuItem("Connect an AI app…", lambda icon, item: threading.Thread(target=connect_ai, daemon=True).start()),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem(f"Quit {APP_NAME}", on_quit),
    )
    _running["tray"] = pystray.Icon("Ideaspace", make_icon_image(), f"{APP_NAME} {VERSION} — running", menu)
    _running["tray"].run()


def selftest():
    """Starts a private test server on a free port (never the real one), with boards in a temporary folder,
    saves and reads boards through the API, and checks the guards. It can't reach a running Ideaspace."""
    import tempfile
    global DATA_DIR, DATA_FILE, BACKUP_FILE, TOOLS_FILE, TOOLS_BACKUP, PORT, ORIGIN
    DATA_DIR = Path(tempfile.mkdtemp())
    DATA_FILE, BACKUP_FILE = DATA_DIR / "boards.json", DATA_DIR / "boards.backup.json"
    TOOLS_FILE, TOOLS_BACKUP = DATA_DIR / "tools.json", DATA_DIR / "tools.backup.json"
    srv = Server((HOST, 0), Handler)
    PORT = srv.server_address[1]
    ORIGIN = f"http://{HOST}:{PORT}"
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
    check("version compare", vtuple("2.1.2") < vtuple("2.9.2") and vtuple("2.10.0") > vtuple("2.9.9"))
    check("quit refused without X-SaveMe header", call("POST", "/api/quit", b"", {"Host": f"{HOST}:{PORT}"})[0] == 403)

    check("ping", call("GET", "/api/ping")[0] == 200)
    check("app page served", b"Ideaspace" in call("GET", "/")[1])
    st, body, hd = call("GET", "/js/core.js")
    check("app script served as JavaScript", st == 200 and b"store" in body and hd.get("Content-Type", "").startswith("text/javascript"))
    st, _, hd = call("GET", "/css/app.css")
    check("app stylesheet served as CSS", st == 200 and hd.get("Content-Type", "").startswith("text/css"))
    check("every script index.html loads is served", all(call("GET", "/" + src)[0] == 200 for src in re.findall(r'src="(js/[^"]+)"', APP_HTML.read_text(encoding="utf-8"))))
    check("refuses files outside app/", call("GET", "/js/../../desktop/Ideaspace.py")[0] == 404 and call("GET", "/js/%2e%2e/%2e%2e/desktop/Ideaspace.py")[0] == 404)
    check("refuses other file types", call("GET", "/js/core.py")[0] == 404 and call("GET", "/manifest.webmanifest")[0] == 404)
    check("empty state = 204", call("GET", "/api/state", headers={"X-SaveMe": "1"})[0] == 204)
    st, _, h = call("PUT", "/api/state", b'{"cards":{"a":{"type":"note"}}}', {"X-SaveMe": "1", "Content-Type": "application/json"})
    check("save boards", st == 200 and int(h.get("X-Rev") or 0) > 0)
    check("read boards back", b'"a"' in call("GET", "/api/state", headers={"X-SaveMe": "1"})[1])
    check("rev counter", call("GET", "/api/rev", headers={"X-SaveMe": "1"})[1].decode() == h["X-Rev"] and int(h["X-Rev"]) > 10**12)
    check("reject a save based on old boards", call("PUT", "/api/state", b'{"cards":{}}', {"X-SaveMe": "1", "X-Based-On": "0"})[0] == 409 and b'"a"' in call("GET", "/api/state", headers={"X-SaveMe": "1"})[1])
    check("reject without X-SaveMe header", call("GET", "/api/state")[0] == 403)
    check("reject other website (Origin)", call("PUT", "/api/state", b"{}", {"X-SaveMe": "1", "Origin": "https://evil.example"})[0] == 403)
    check("reject non-JSON", call("PUT", "/api/state", b"not json", {"X-SaveMe": "1"})[0] == 400)
    check("reject CORS preflight", call("OPTIONS", "/api/state")[0] == 403)
    check("preview refuses home-network address", call("GET", "/api/preview?url=http%3A%2F%2F127.0.0.1%2F", headers={"X-SaveMe": "1"})[0] == 422)
    check("preview refuses non-web link", call("GET", "/api/preview?url=file%3A%2F%2F%2FC%3A%2F", headers={"X-SaveMe": "1"})[0] == 422)
    check("preview needs X-SaveMe header", call("GET", "/api/preview?url=https%3A%2F%2Fexample.com")[0] == 403)
    check("frame check refuses home-network address, other websites and a missing header", call("GET", "/api/frame?url=http%3A%2F%2F127.0.0.1%2F", headers={"X-SaveMe": "1"})[0] == 422 and call("GET", "/api/frame?url=https%3A%2F%2Fexample.com")[0] == 403)
    from email.message import Message
    def rule(**h):
        m = Message()
        for k, v in h.items():
            m[k.replace("_", "-")] = v
        return frame_rule(m)
    check("frame rules: none and * may be shown; DENY, SAMEORIGIN, 'none' and another site may not", rule() and rule(Content_Security_Policy="default-src 'self'; frame-ancestors *") and not rule(X_Frame_Options="DENY")
          and not rule(x_frame_options="SAMEORIGIN") and not rule(content_security_policy="frame-ancestors 'none'") and not rule(Content_Security_Policy="frame-ancestors https://a.example") and rule(X_Frame_Options="DENY", Content_Security_Policy="frame-ancestors *"))
    parser = _MetaParser()
    parser.feed('<html><head><title>T</title><meta property="og:image" content="/pic.png"><meta name="description" content="D"></head></html>')
    check("reads page title / picture / description", parser.title == "T" and parser.meta.get("og:image") == "/pic.png" and parser.meta.get("description") == "D")
    check("backup file written", (call("PUT", "/api/state", b'{"cards":{}}', {"X-SaveMe": "1"})[0] == 200) and BACKUP_FILE.exists())
    J = {"X-SaveMe": "1", "Content-Type": "application/json"}
    U = lambda what, hd={"X-SaveMe": "1"}: call("POST", "/api/update?do=" + what, b"", hd)[0]
    check("updates: status answers; needs X-SaveMe; other websites refused", json.loads(call("GET", "/api/update", headers={"X-SaveMe": "1"})[1])["version"] == VERSION
          and call("GET", "/api/update")[0] == 403 and U("install", {}) == 403 and U("install", {"X-SaveMe": "1", "Origin": "https://evil.example"}) == 403)
    check("updates: nothing to install, unknown requests refused", U("install") == 409 and U("install-quiet") == 409 and U("x") == 400)
    check("no tools yet = 204", call("GET", "/api/tools", headers={"X-SaveMe": "1"})[0] == 204)
    check("save tools", call("PUT", "/api/tools", b'{"maps":[{"id":"m1"}],"links":[],"meta":[]}', J)[0] == 200)
    check("read tools back", b'"m1"' in call("GET", "/api/tools", headers={"X-SaveMe": "1"})[1])
    check("tools backup written", call("PUT", "/api/tools", b'{"maps":[]}', J)[0] == 200 and b'"m1"' in TOOLS_BACKUP.read_bytes())
    check("tools refuse unknown keys / wrong shapes", call("PUT", "/api/tools", b'{"cards":[]}', J)[0] == 400 and call("PUT", "/api/tools", b'{"maps":{}}', J)[0] == 400 and call("PUT", "/api/tools", b'[]', J)[0] == 400)
    check("tools need X-SaveMe header", call("GET", "/api/tools")[0] == 403 and call("PUT", "/api/tools", b'{}', {"Content-Type": "application/json"})[0] == 403)
    check("tools refuse other websites", call("PUT", "/api/tools", b'{}', {**J, "Origin": "https://evil.example"})[0] == 403)
    st, body, _ = call("POST", "/api/keep?why=pre-v3", b"", {"X-SaveMe": "1"})
    check("dated copies before moving slides", st == 200 and len(json.loads(body)) == 2 and len(list(DATA_DIR.glob("*.pre-v3-*.json"))) == 2)
    check("dated copies: only known reasons, X-SaveMe needed", call("POST", "/api/keep?why=..%2Fx", b"", {"X-SaveMe": "1"})[0] == 400 and call("POST", "/api/keep?why=pre-v3", b"")[0] == 403)
    old, new = Path(tempfile.mkdtemp()), Path(tempfile.mkdtemp()) / "Ideaspace"
    (old / "boards.json").write_text('{"cards":{"x":{}}}')
    second = None
    try:
        second = Server((HOST, PORT), Handler)
    except OSError:
        pass
    check("a second copy can't share the port", second is None)
    if second:
        second.server_close()
    check("old Save Me boards are copied over", migrate_old_data(old, new) and (new / "boards.json").read_text() == '{"cards":{"x":{}}}')
    check("never overwrites existing Ideaspace boards", not migrate_old_data(old, new))
    srv.shutdown()
    print("ALL PASSED" if ok else "SOME CHECKS FAILED")
    return 0 if ok else 1


def main():
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    if "--mcp" in sys.argv:
        return run_ai_connector()
    updated = "--updated" in sys.argv  # started by the version before this one, which waits for this one to answer
    background = updated or "--background" in sys.argv
    if not background and maybe_install():
        return
    running = running_version()
    if running is not None and vtuple(running) < vtuple(VERSION):
        # An older Ideaspace is still running (it would show its old version): replace it with this one.
        close_running_copy()
    elif running is not None:
        if not background:
            open_window()
        return
    if not APP_HTML.exists():
        message_box(f"Ideaspace is missing its app file:\n{APP_HTML}", error=True)
        return
    try:
        migrate_old_data()
    except OSError:
        pass
    remove_old_autostart()
    remove_old_copies()
    later = threading.Timer(90, remove_old_copies)  # the version before an update ends a moment after this one starts
    later.daemon = True  # or Quit would wait for it
    later.start()
    try:
        server = open_server(40 if updated else 1)
    except OSError:
        # Opened twice quickly: the other copy got the port first. Just show its window.
        for _ in range(10):
            if already_running():
                if not background:
                    open_window()
                return
            time.sleep(0.5)
        message_box(f"Ideaspace could not start because another program is using port {PORT}.\n"
                    "Close that program, or restart your PC, and try again.", error=True)
        return
    _running["server"] = server
    LOG.start(VERSION + (" after an update" if updated else ""))
    log_crashes()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    threading.Thread(target=UPDATES.run, daemon=True).start()
    if not background:
        threading.Timer(0.3, open_window).start()
    for wait in (3, 30, 300):  # the icon can stop by itself (#179): that must not end the program
        try:
            run_tray()
            why = "it stopped"
        except Exception as e:
            why = f"{type(e).__name__}: {e}"
        if WATCH.leaving:
            return
        LOG(f"the icon next to the clock went ({why[:200]}); trying again")
        time.sleep(wait)
    while True:  # No tray available: keep serving until the process is closed.
        time.sleep(3600)


if __name__ == "__main__":
    main()
