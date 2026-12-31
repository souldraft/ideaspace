"""python tests/test_updater.py: the Windows app's updater, against a private website on this PC and made-up programs."""
import hashlib, json, sys, tempfile, threading, unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "desktop"))
import updater

FILES = {}


class Site(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        v = FILES.get(self.path)
        if isinstance(v, str):
            self.send_response(302); self.send_header("Location", v); return self.end_headers()
        self.send_response(200 if v is not None else 404); self.end_headers(); self.wfile.write(v or b"")


class T(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), Site); threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.at = f"http://127.0.0.1:{cls.srv.server_port}"
    @classmethod
    def tearDownClass(cls): cls.srv.shutdown(); cls.srv.server_close()

    def make(self, app="2.0.0", new=b"NEW PROGRAM", started=True, tests=True, can=True, **over):
        self.dir = Path(tempfile.mkdtemp()); exe = self.dir / "Ideaspace.exe"; exe.write_bytes(b"OLD PROGRAM"); self.starts = []
        FILES.clear(); FILES["/v/2.1.0"] = new
        w = {"version": "2.1.0", "sha256": hashlib.sha256(b"NEW PROGRAM").hexdigest(), "size": 11, **over}
        FILES["/version.json"] = json.dumps({"version": "2.1.0", "build": 5, "date": "2026-12-31", "notes": ["One"], "windows": w}).encode()
        def restart(p, v): self.starts.append((p.read_bytes(), v)); return started
        u = updater.Updater(app, exe, self.dir / "s" / "update.json", can, restart, self.at + "/version.json", self.at + "/v/{version}", lambda url: url.startswith(self.at))
        u._selftest = lambda: tests
        return u
    def exe(self): return (self.dir / "Ideaspace.exe").read_bytes()

    def test_whole_way(self):
        u = self.make(); self.assertTrue(u.check()); s = u.status(); self.assertEqual((s["state"], s["latest"], s["notes"]), ("ready", "2.1.0", ["One"]))
        self.assertEqual(self.exe(), b"OLD PROGRAM"); self.assertTrue(u.install()); self.assertEqual(self.exe(), b"NEW PROGRAM"); self.assertEqual(self.starts, [(b"NEW PROGRAM", "2.1.0")])
    def test_same_or_older_version_does_nothing(self):
        for v in ("2.1.0", "2.10.0"):
            u = self.make(app=v); self.assertTrue(u.check()); self.assertEqual(u.state, "none"); self.assertFalse(u.install())
    def test_wrong_file_is_never_used(self):
        for new, over in ((b"NEW PROGRAX", {}), (b"NEW PROGRAM and more", {}), (b"NEW", {}), (b"NEW PROGRAM", {"sha256": "0" * 64})):
            u = self.make(new=new, **over); u.check(); self.assertEqual(u.state, "error"); self.assertFalse(u.install()); self.assertEqual(self.exe(), b"OLD PROGRAM"); self.assertFalse(u.new.exists())
    def test_file_changed_after_the_download(self):
        u = self.make(); u.check(); u.new.write_bytes(b"BAD PROGRAM"); self.assertFalse(u.install()); self.assertEqual((self.exe(), self.starts), (b"OLD PROGRAM", []))
    def test_self_test_fails(self):
        u = self.make(tests=False); u.check(); self.assertFalse(u.install()); self.assertEqual((self.exe(), self.starts), (b"OLD PROGRAM", []))
    def test_new_one_does_not_start_old_one_is_back_and_no_second_try(self):
        u = self.make(started=False); u.check(); self.assertFalse(u.install()); self.assertEqual(self.exe(), b"OLD PROGRAM"); self.assertEqual(u.state, "error")
        u.check(); self.assertNotEqual(u.state, "ready"); self.assertEqual(len(self.starts), 1)
        v = updater.Updater("2.0.0", u.exe, u.settings, True, u.restart, u.info_url, u.file_url, u.check_url); v.check(); self.assertEqual(v.state, "error")  # also after a restart
        v.set_auto(False); self.assertEqual(v.bad, "2.1.0")
    def test_any_fault_brings_the_old_one_back(self):
        import subprocess
        for e in (subprocess.TimeoutExpired("taskkill", 30), RuntimeError("x"), OSError("y")):
            u = self.make(); u.check()
            def boom(*a): raise e
            u.restart = boom; self.assertFalse(u.install()); self.assertEqual((self.exe(), u.state), (b"OLD PROGRAM", "error")); self.assertTrue(u.busy.acquire(blocking=False))
    def test_no_windows_version_named(self):
        u = self.make(); FILES["/version.json"] = b'{"version":"9.9.9","build":9,"windows":null}'; self.assertTrue(u.check()); self.assertEqual(u.state, "none")
    def test_broken_answers(self):
        import http.client
        for e in (http.client.IncompleteRead(b""), http.client.BadStatusLine("x")):
            u = self.make(); real = u._get
            def get(url, *a): 
                if "version" in url: return real(url, *a)
                raise e
            u._get = get; self.assertTrue(u.check()); self.assertEqual(u.state, "error"); self.assertTrue(u.busy.acquire(blocking=False))
    def test_somebody_works_in_a_window(self):
        u = self.make(); self.assertFalse(u.in_use()); u.used(); self.assertFalse(u.in_use()); u.used(True); self.assertTrue(u.in_use())
    def test_strange_version_files_are_refused(self):
        for over in ({"version": "../../x"}, {"version": "2.1"}, {"version": 3}, {"sha256": "x"}, {"size": -1}, {"size": 10 ** 12}, {"size": True}):
            u = self.make(**over); self.assertFalse(u.check()); self.assertEqual(u.state, "none")
        for raw in (b"[]", b"{}", b"nonsense", b'{"windows":3}'):
            u = self.make(); FILES["/version.json"] = raw; self.assertFalse(u.check())
    def test_no_internet(self):
        u = self.make(); FILES.clear(); self.assertFalse(u.check()); self.assertEqual(u.state, "none")
    def test_other_websites(self):
        u = self.make(); FILES["/v/2.1.0"] = "https://evil.example/x.exe"; u.check(); self.assertEqual(u.state, "error"); self.assertEqual(self.exe(), b"OLD PROGRAM")
        ok = updater.allowed
        self.assertTrue(ok(updater.INFO_URL) and ok(updater.FILE_URL) and ok("https://release-assets.githubusercontent.com/x"))
        for bad in ("http://github.com/x", "https://github.com.evil.example/x", "https://evilgithubusercontent.com/x", "https://evil.example/github.com", "file:///c:/x"): self.assertFalse(ok(bad), bad)
    def test_run_from_a_download_never_replaces_itself(self):
        u = self.make(can=False); u.check(); self.assertEqual(u.state, "ready"); self.assertFalse(u.install()); self.assertFalse(u.new.exists())
    def test_setting(self):
        u = self.make(); self.assertTrue(u.auto); u.set_auto(False); self.assertFalse(u.auto); u.set_auto(True); self.assertTrue(u.auto)
    def test_by_itself_only_when_nobody_uses_it(self):
        class Stop(Exception): pass
        def go(u, turns):
            n = [0]
            def sl(s):
                n[0] += 1
                if n[0] > turns: raise Stop
            try: u.run(sl)
            except Stop: pass
        u = self.make(); u.last_use = -1e9; go(u, 3); self.assertEqual((u.state, self.starts), ("none", []))  # no page has been here: an old "don't check" may still have to be passed on
        u = self.make(); u.status(); go(u, 3); self.assertEqual((u.state, self.starts), ("ready", [])); u.last_use = -1e9; go(u, 1); self.assertEqual(len(self.starts), 1)
        waits = []  # #178: looks again every two seconds until a page has been here, then once a minute
        u = self.make()
        def sl(s):
            waits.append(s)
            if len(waits) == 3: u.status()
            if len(waits) == 6: raise Stop
        try: u.run(sl)
        except Stop: pass
        self.assertEqual((waits, u.state), ([2, 2, 2, 60, 60, 60], "ready"))
        u = self.make(); u.set_auto(False); u.last_use = -1e9; go(u, 3); self.assertEqual((u.state, self.starts), ("none", []))


if __name__ == "__main__":
    unittest.main()
