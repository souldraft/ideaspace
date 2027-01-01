"""Keeps an eye on the Ideaspace window (#179, decision 029).

The window belongs to Microsoft Edge or Chrome. When the browser stops its parts, the window stays there dead, or goes, and
nobody tells Ideaspace. So the page holds one line open to this program (a WebSocket on this PC). It says "bye" before it is
closed or loaded again. When the line breaks without "bye" and doesn't come back, the page may have died; "bye" can get lost,
so that alone is not enough. The window is opened again only if the browser crashed, or if it still shows a window on the
screen without a page in it. At most once in ten minutes.

A page can also be late (#188, #189): the browser cuts the line when the PC goes to sleep, and a very busy PC is slow. So only
time the PC was awake counts, anything the page asks proves that it lives, and a window that is still there gets more time.

Also here: Ideaspace.log, a short list of starts, ends and crashes. Nothing from the boards is ever written into it.
"""
import base64
import ctypes
import hashlib
import os
import struct
import threading
import time

WAIT, STILL, WOKE = 10, 30, 90  # awake seconds without a sign of the page: when its browser ended; when that still runs; when the PC slept meanwhile (a hidden page acts once a minute)
AGAIN, QUICK = 600, 5  # seconds: between two re-openings; a browser that ends sooner only passed the address on
MAX_LOG = 64 * 1024


class Log:
    def __init__(self, path):
        self.path, self.lock = path, threading.Lock()

    def __call__(self, text):
        try:
            with self.lock:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                if self.path.exists() and self.path.stat().st_size > MAX_LOG:
                    keep = self.path.read_bytes()[-MAX_LOG // 2:]
                    self.path.write_bytes(keep[keep.find(b"\n") + 1:])
                with open(self.path, "a", encoding="utf-8") as f:
                    f.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} [{os.getpid()}] {text}\n")
        except OSError:
            pass  # a log must never stop the program

    def start(self, text):
        """A run that ended without saying why is written down at the next start."""
        try:
            last = self.path.read_text(encoding="utf-8", errors="replace").strip().splitlines()
        except OSError:
            last = []
        began = max((i for i, x in enumerate(last) if "] start: " in x), default=0)
        if last and not any("] end: " in x for x in last[began:]):
            self("the run before this one ended without saying why")
        self("start: " + text)


def read_frame(f):
    """One small WebSocket frame from the page: (opcode, data). None when the line is broken or nonsense comes."""
    head = f.read(2)
    if len(head) < 2:
        return None
    n = head[1] & 127
    if not head[1] & 128 or n > 125:  # pages always mask; this one only ever says "bye"
        return None
    mask, data = f.read(4), f.read(n)
    if len(mask) < 4 or len(data) < n:
        return None
    return head[0] & 15, bytes(b ^ mask[i % 4] for i, b in enumerate(data))


class Running:
    """A browser this program did not start itself (the window was open before an update, or a second start opened it): its number and, later, how it ended."""

    def __init__(self, pid):
        self.pid, self.k = pid, ctypes.WinDLL("kernel32", use_last_error=True)
        self.k.OpenProcess.restype = ctypes.c_void_p
        self.handle = self.k.OpenProcess(0x00101000, False, pid)  # wait for it, and ask how it ended; nothing else
        if not self.handle:
            raise OSError("no such process")

    def wait(self, ms=0xFFFFFFFF):
        if self.k.WaitForSingleObject(ctypes.c_void_p(self.handle), ctypes.c_uint32(ms)) != 0:
            return None
        code = ctypes.c_uint32()
        self.k.GetExitCodeProcess(ctypes.c_void_p(self.handle), ctypes.byref(code))
        return code.value

    def poll(self):
        return self.wait(0)


def shows_windows(pid):
    """The titles of this browser's windows on the screen (also minimised ones)."""
    user, found = ctypes.windll.user32, []

    @ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p)
    def each(hwnd, _):
        owner = ctypes.c_uint32()
        user.GetWindowThreadProcessId(ctypes.c_void_p(hwnd), ctypes.byref(owner))
        if owner.value == pid and user.IsWindowVisible(ctypes.c_void_p(hwnd)):
            text = ctypes.create_unicode_buffer(300)
            user.GetWindowTextW(ctypes.c_void_p(hwnd), text, 300)
            if text.value:
                found.append(text.value)
        return 1
    user.EnumWindows(each, None)
    return found


def awake():
    """Seconds this PC was awake since Windows started, and seconds it slept."""
    try:
        k, n = ctypes.windll.kernel32, ctypes.c_ulonglong()
        k.GetTickCount64.restype = ctypes.c_ulonglong
        k.QueryUnbiasedInterruptTime(ctypes.byref(n))
        return n.value / 1e7, k.GetTickCount64() / 1000 - n.value / 1e7
    except (AttributeError, OSError):
        return time.monotonic(), 0


class Watch:
    def __init__(self, open_window, find_browser_pids, end_pid, log, last_heard=lambda: -1e9, shows=shows_windows, clock=awake):
        self.open_window, self.find, self.end_pid, self.log, self.last_heard, self.shows, self.clock = open_window, find_browser_pids, end_pid, log, last_heard, shows, clock
        self.lock, self.lines, self.proc, self.reopened, self.leaving = threading.Lock(), 0, None, -1e9, False
        self.looking, self.slept = False, clock()[1]

    # ---- the browser ----
    def opened(self, proc):
        """The browser that was just started. It ends at once when a window was open already: that one's process isn't known then."""
        began = time.monotonic()
        with self.lock:
            if self.proc is None or self.proc.poll() is not None:
                self.proc = proc

        def wait():
            code = proc.wait()
            if time.monotonic() - began < QUICK:
                with self.lock:
                    if self.proc is proc:
                        self.proc = None
            else:
                self.log(f"the window's browser ended (code {code})")
        threading.Thread(target=wait, daemon=True).start()

    def adopt(self):
        """A page is here. If its browser isn't known, look which one it is. Again a little later: on a busy PC the first answer can be
        the browser of a window that is just closing, or none."""
        for pause in (0, 5, 15, 30):
            time.sleep(pause)
            with self.lock:
                if self.leaving or not self.lines:
                    return
                if self.proc is not None and self.proc.poll() is None:
                    continue
            for pid in self.find()[:1]:
                try:
                    self.opened(Running(pid))
                except (OSError, AttributeError):
                    pass

    # ---- the line to the page ----
    def serve(self, handler):
        key = handler.headers.get("Sec-WebSocket-Key") or ""
        accept = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
        handler.close_connection = True
        handler.wfile.write(f"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n".encode())
        with self.lock:
            self.lines += 1
            self.slept = self.clock()[1]
        t = threading.Timer(QUICK + 1, self.adopt)  # after a browser that only passed the address on has ended
        t.daemon = True
        t.start()
        bye = False
        try:
            while True:
                got = read_frame(handler.rfile)
                if got is None:
                    break
                if got == (1, b"bye"):
                    bye = True
                elif got[0] == 8:
                    handler.wfile.write(b"\x88\x02" + struct.pack(">H", 1000))
                    break
        except OSError:
            pass
        finally:
            with self.lock:
                self.lines -= 1
        if not bye and not self.leaving:
            threading.Thread(target=self.look, daemon=True).start()

    def look(self):
        """The line broke without "bye". Waits until the page shows that it lives, or has been silent for too long."""
        with self.lock:
            if self.looking:
                return "looking"
            self.looking = True
        try:
            heard, (since, _) = self.last_heard(), self.clock()
            while True:
                time.sleep(1)
                now, slept = self.clock()
                with self.lock:
                    if self.leaving or self.lines:
                        self.looking = False  # with the same lock: a line that breaks right now is looked at again
                        return "alive"
                    proc = self.proc
                    woke = slept - self.slept > 2
                if self.last_heard() != heard:  # no line yet, but the page asks for something
                    heard, since = self.last_heard(), now
                code = proc.poll() if proc else None
                if proc and code == 0:
                    return "closed"
                if now - since >= (WAIT if code is not None else WOKE if woke else STILL):
                    return self.check()
        finally:
            with self.lock:
                self.looking = False
                if not self.lines:
                    self.slept = self.clock()[1]

    def check(self):
        """The page has been silent for long enough. Did its window die?"""
        heard, proc = self.last_heard(), self.proc
        back = lambda: self.leaving or self.lines or self.last_heard() != heard or self.proc is not proc
        if back() or time.monotonic() - heard < 4:
            return "alive"
        code = proc.poll() if proc else None
        if proc and code == 0:
            return "closed"  # somebody closed the window; its "bye" got lost
        pids = [] if proc else self.find()  # takes a second or more, so not while holding the lock: the page may come back
        if not proc and not pids:
            self.log("the window went without saying bye")
            return "unknown"  # may have been closed: nothing opens by itself on a guess
        if code is None:
            shown = {p: self.shows(p) for p in ([proc.pid] if proc else pids)}
            if not any("Ideaspace" in t for titles in shown.values() for t in titles):
                return "closed"  # the browser still ends, or goes on without a window
            # a browser that also shows another page (a link that was clicked) is never ended
            pids = [p for p, titles in shown.items() if all("Ideaspace" in t for t in titles)]
        with self.lock:
            if back():
                return "alive"
            if time.monotonic() - self.reopened < AGAIN:
                self.log("the window died again within ten minutes: it is not opened by itself this time")
                return "again"
            self.reopened = time.monotonic()
            self.log("the window's browser crashed" + (f" (code {code})" if code is not None else ": its page is dead, the browser still runs") + "; opening the window again")
            self.proc = None
        for pid in pids:
            self.end_pid(pid)
        if pids:
            time.sleep(1.5)  # the browser lets go of its folder
        self.open_window()
        return "reopened"
