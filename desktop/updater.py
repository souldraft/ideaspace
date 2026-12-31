"""Updates for the installed Windows app (#173, decision 024).

Asks Ideaspace's own website which version is the newest (nothing about the person or the boards is sent), downloads
Ideaspace.exe from the project's GitHub release, and only uses it when its size and SHA-256 are exactly what the website
says. The new program first has to pass its own self-test. The old one is kept until the new one really answers; if it
doesn't, the old one is put back and goes on. Boards are never touched.
"""
import ctypes
import hashlib
import http.client
import json
import os
import re
import subprocess
import threading
import time
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

INFO_URL = "https://souldraft.github.io/ideaspace/app/version.json"
FILE_URL = "https://github.com/souldraft/ideaspace/releases/download/v{version}/Ideaspace.exe"
HOSTS = ("souldraft.github.io", "getideaspace.com", "github.com", ".githubusercontent.com")  # where the two addresses above may lead (the second: the planned new address of the website)
FAULTS = (OSError, ValueError, http.client.HTTPException, subprocess.SubprocessError)
MAX_EXE = 200 * 1024 * 1024
FIRST_CHECK, EVERY, IDLE = 2, 30 * 60, 600  # seconds: after the start, between checks, without any window open


def vtuple(v):
    return tuple(int(x) for x in v.split("."))


def allowed(url, hosts=HOSTS):
    u = urlparse(url)
    return u.scheme == "https" and any(u.hostname == h or (h[0] == "." and (u.hostname or "").endswith(h)) for h in hosts)


class _OnlyOurs(HTTPRedirectHandler):
    def __init__(self, check):
        self.check = check

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not self.check(newurl):
            raise OSError("The download led to another website")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def read_info(raw):
    """The website's version file, checked piece by piece. None when it names no Windows version; ValueError when anything in it isn't as expected."""
    d = json.loads(raw)
    w = d.get("windows") if isinstance(d, dict) else 0
    if w is None and "windows" in d:
        return None
    if not isinstance(w, dict):
        raise ValueError("no Windows version")
    version, sha, size = w.get("version"), w.get("sha256"), w.get("size")
    if not (isinstance(version, str) and re.fullmatch(r"\d{1,4}\.\d{1,4}\.\d{1,4}", version)):
        raise ValueError("version")
    if not (isinstance(sha, str) and re.fullmatch(r"[0-9a-f]{64}", sha)):
        raise ValueError("sha256")
    if not (type(size) is int and 0 < size <= MAX_EXE):
        raise ValueError("size")
    notes = [str(n)[:400] for n in d.get("notes") or [] if isinstance(n, str)][:20]
    return {"version": version, "sha256": sha, "size": size, "notes": notes, "date": str(d.get("date") or "")[:10]}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for part in iter(lambda: f.read(1024 * 1024), b""):
            h.update(part)
    return h.hexdigest()


def swap(exe, new, aside):
    """`new` takes the place of the running program `exe`, which stays as `aside`. In one step where Windows can do that, so
    a power cut can't leave the place empty."""
    if os.name == "nt" and ctypes.windll.kernel32.ReplaceFileW(str(exe), str(new), str(aside), 0, None, None):
        return
    if not exe.exists() and aside.exists():
        os.replace(aside, exe)
    os.replace(exe, aside)  # Windows lets a running program be renamed, not overwritten
    try:
        os.replace(new, exe)
    except OSError:
        os.replace(aside, exe)
        raise


class Updater:
    """state: none (you have the newest) · downloading · ready · installing · error"""

    def __init__(self, version, exe, settings, can_install, restart, info_url=INFO_URL, file_url=FILE_URL, check_url=allowed):
        self.version, self.exe, self.settings, self.can = version, Path(exe), Path(settings), can_install
        self.restart = restart  # restart(exe, version) -> True when the new program answers (see Ideaspace.py)
        self.info_url, self.file_url, self.check_url = info_url, file_url, check_url
        self.new = self.exe.with_name("Ideaspace-update.exe")
        self.state, self.info, self.error = "none", None, ""
        self.busy = threading.Lock()
        self.last_use, self.last_active, self.known = time.monotonic(), -1e9, self.settings.exists()

    # ---- the setting ----
    @property
    def auto(self):
        return self._saved().get("auto") is not False

    @property
    def bad(self):
        """A version that didn't start on this PC: never tried again, also not after a restart."""
        return self._saved().get("bad")

    def _saved(self):
        try:
            d = json.loads(self.settings.read_text(encoding="utf-8"))
            return d if isinstance(d, dict) else {}
        except (OSError, ValueError):
            return {}

    def _save(self, **new):
        self.settings.parent.mkdir(parents=True, exist_ok=True)
        self.settings.write_text(json.dumps({**self._saved(), **new}), encoding="utf-8")

    def set_auto(self, on):
        self._save(auto=bool(on))

    def status(self):
        self.known = True  # a page has been here, so its old "don't check" setting has been passed on
        i = self.info or {}
        return {"version": self.version, "latest": i.get("version") or self.version, "notes": i.get("notes") or [], "date": i.get("date") or "",
                "state": self.state, "error": self.error, "auto": self.auto, "can": self.can}

    # ---- looking and downloading ----
    def _get(self, url, limit, to=None):
        if not self.check_url(url):
            raise OSError("Not an Ideaspace address")
        got, parts = 0, []
        with build_opener(_OnlyOurs(self.check_url)).open(Request(url, headers={"User-Agent": "Ideaspace", "Cache-Control": "no-cache"}), timeout=30) as r:
            for part in iter(lambda: r.read(256 * 1024), b""):
                got += len(part)
                if got > limit:
                    raise OSError("The download is bigger than it should be")
                to.write(part) if to else parts.append(part)
        return b"".join(parts)

    def check(self, wait=True):
        """Looks for a newer version and downloads it (wait=False: the download goes on by itself, in another thread).
        Returns False when the website couldn't be asked."""
        if not self.busy.acquire(blocking=False):
            return True
        handed = False
        try:
            try:
                info = read_info(self._get(self.info_url, 64 * 1024))
            except FAULTS:
                return False
            if info is None or vtuple(info["version"]) <= vtuple(self.version):
                self.state, self.info, self.error = "none", None, ""
                self._drop()
                return True
            self.info = info
            if not self.can:
                self.state = "ready"  # run from a download: the page offers the file
                return True
            if info["version"] == self.bad:
                self.state, self.error = "error", self.error or "it did not start on this PC"
                return True  # not again until there is another version
            if self._good(info):
                self.state, self.error = "ready", ""
                return True
            self.state = "downloading"
            if wait:
                self._download(info)
            else:
                threading.Thread(target=self._download, args=(info, True), daemon=True).start()
                handed = True
            return True
        finally:
            if not handed:
                self.busy.release()

    def _download(self, info, release=False):
        try:
            with open(self.new, "wb") as f:
                self._get(self.file_url.format(version=info["version"]), info["size"], f)
            if not self._good(info):
                raise OSError("The download is not the published file")
            self.state, self.error = "ready", ""
        except FAULTS as e:
            self._drop()
            self.state, self.error = "error", str(e)
        finally:
            if release:
                self.busy.release()

    def _good(self, info):
        try:
            return self.new.stat().st_size == info["size"] and sha256(self.new) == info["sha256"]
        except OSError:
            return False

    def _drop(self):
        try:
            self.new.unlink()
        except OSError:
            pass

    # ---- installing ----
    def install(self, locked=False):
        """Puts the new program in place and starts it. False when that didn't work (the old one goes on). locked: the caller has self.busy."""
        if not locked and not self.busy.acquire(timeout=5):
            return False
        aside = self.exe.with_name(f"Ideaspace.old-{int(time.time())}")
        try:
            info = self.info
            if not self.can or self.state != "ready" or not info:
                return False
            self.state = "installing"
            if not self._good(info):  # changed on disk since it was downloaded
                raise OSError("The download is not the published file")
            if not self._selftest():
                raise OSError("The new version did not pass its self-test on this PC")
            swap(self.exe, self.new, aside)
            try:
                if self.restart(self.exe, info["version"]):
                    return True
                raise OSError("The new version did not start; the old one is back")
            except Exception:
                self._back(aside)
                raise
        except Exception as e:  # whatever it is, the program in use must go on
            self._drop()
            self.state, self.error = "error", str(e)
            try:
                self._save(bad=self.info["version"])
            except (OSError, TypeError):
                pass
            return False
        finally:
            self.busy.release()

    def _back(self, aside):
        for _ in range(20):
            try:
                os.replace(aside, self.exe)
                return
            except OSError:  # the new program is still ending
                try:
                    os.replace(self.exe, self.exe.with_name(f"Ideaspace.old-{int(time.time())}-new"))
                except OSError:
                    pass
                time.sleep(0.5)

    def _selftest(self):
        return subprocess.run([str(self.new), "--selftest"], env=clean_env(), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                              creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), timeout=120).returncode == 0

    # ---- by itself ----
    def used(self, active=False):
        """An open window asked something: don't restart under it (the window asks for that itself when it is hidden).
        active: somebody is working in it."""
        self.last_use = time.monotonic()
        if active:
            self.last_active = self.last_use

    def in_use(self):
        return time.monotonic() - self.last_active < 90

    def run(self, sleep=time.sleep):
        sleep(FIRST_CHECK)
        looked, turn = -EVERY, time.monotonic()
        while True:
            now = time.monotonic()
            if now - turn > 180:  # the PC slept: open windows get time to say they are there
                self.last_use = now
            turn = now
            try:
                if self.auto and self.known:
                    if now - looked >= EVERY:
                        looked = now if self.check() else now - EVERY + 600  # no internet: again in ten minutes
                    if self.state == "ready" and self.can and time.monotonic() - self.last_use > IDLE:
                        self.install()
            except Exception as e:  # never the end of all updates
                self.error = str(e)
            sleep(2 if looked == -EVERY else 60)  # soon after the start: as soon as a page has been here (#178)


def clean_env():
    """For starting another built program from this one: it must unpack its own files, not use ours."""
    return dict(os.environ, PYINSTALLER_RESET_ENVIRONMENT="1")
