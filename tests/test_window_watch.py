"""python tests/test_window_watch.py: when does Ideaspace open its window again (#179)? With made-up browsers; tools/test/window-crash.js uses a real one."""
import sys, tempfile, time, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "desktop"))
import window_watch as w


class Proc:
    def __init__(self, code=None): self.code, self.pid = code, 7
    def poll(self): return self.code


class T(unittest.TestCase):
    def make(self, proc=None, pids=(), window=("Trip · Ideaspace",), heard=-1e9):
        self.did, self.log = [], []
        x = w.Watch(lambda: self.did.append("open"), lambda: list(pids), lambda p: self.did.append(p), self.log.append, lambda: heard, 0, lambda p: window); x.proc = proc
        w.time.sleep, self.real = (lambda s: None), w.time.sleep; self.addCleanup(setattr, w.time, "sleep", self.real)
        return x
    def test_crashed(self):
        x = self.make(Proc(1)); self.assertEqual((x.check(), self.did), ("reopened", ["open"]))
    def test_page_dead_in_a_window_still_shown(self):
        x = self.make(Proc()); self.assertEqual((x.check(), self.did), ("reopened", [7, "open"]))
        x = self.make(None, [9]); self.assertEqual((x.check(), self.did), ("reopened", [9, "open"]))
    def test_never_ends_a_browser_that_shows_something_else(self):
        x = self.make(Proc(), window=("Trip · Ideaspace", "Tide tables - Edge")); self.assertEqual((x.check(), self.did), ("reopened", ["open"]))
    def test_closed_but_bye_got_lost(self):
        for x in (self.make(Proc(0)), self.make(Proc(), window=()), self.make(None, [9], window=()), self.make(Proc(), window=("Tide tables - Edge",))): self.assertEqual((x.check(), self.did, self.log), ("closed", [], []))
        x = self.make(); self.assertEqual((x.check(), self.did), ("unknown", []))
    def test_alive_or_leaving(self):
        x = self.make(Proc(1)); x.lines = 1; self.assertEqual((x.check(), self.did), ("alive", []))
        x = self.make(Proc(1), heard=time.monotonic()); self.assertEqual((x.check(), self.did), ("alive", []))
        x = self.make(Proc(1)); x.leaving = True; self.assertEqual((x.check(), self.did), ("alive", []))
    def test_not_again_and_again(self):
        x = self.make(Proc(1)); x.check(); x.proc = Proc(1); self.assertEqual((x.check(), self.did), ("again", ["open"])); x.reopened -= 601; self.assertEqual(x.check(), "reopened")
    def test_log(self):
        p = Path(tempfile.mkdtemp()) / "a" / "x.log"; log = w.Log(p); log.start("1"); log("end: menu"); log.start("2"); self.assertNotIn("without saying", p.read_text()); log("other"); log.start("3"); self.assertEqual(p.read_text().count("without saying why"), 1)
        for i in range(2000): log("x" * 60)
        self.assertLess(p.stat().st_size, w.MAX_LOG + 200)


if __name__ == "__main__":
    unittest.main()
