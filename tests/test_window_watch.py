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
        x = w.Watch(lambda: self.did.append("open"), lambda: list(pids), lambda p: self.did.append(p), self.log.append, lambda: heard, lambda p: window); x.proc = proc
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
    def slow(self, script, proc=None, seconds=400, **kw):
        """Runs look() with a made-up clock, one step per second. script(x, t, now) changes the world; now = [awake, slept]."""
        x = self.make(proc or Proc(), **kw); now, heard, t = [0.0, 0.0], [-1e9], [0]; x.clock = lambda: tuple(now); x.slept = 0; x.last_heard = lambda: heard[0]
        class Stop(Exception): pass
        def step(s):
            now[0] += s; t[0] += 1
            if t[0] > seconds: raise Stop
            script(x, t[0], now, heard)
        w.time.sleep = step
        try: return x.look(), t[0]
        except Stop: return "still looking", t[0]
    def test_slept(self):  # #189: asleep for two hours right after the line broke, back 70 s after waking
        def s(x, t, now, heard):
            if t == 1: now[1] += 6936
            if t == 70: x.lines = 1
        self.assertEqual((self.slow(s)[0], self.did, self.log), ("alive", [], []))
        def dead(x, t, now, heard):
            if t == 1: now[1] += 6936
        r, t = self.slow(dead); self.assertEqual((r, self.did), ("reopened", [7, "open"])); self.assertTrue(85 <= t <= 95, t)
    def test_slow_pc(self):  # #188: closing takes 25 s; the line comes back after 20 s; the page asks things but has no line
        def closes(x, t, now, heard):
            if t == 25: x.proc.code = 0
        self.assertEqual((self.slow(closes)[0], self.did), ("closed", []))
        def back(x, t, now, heard):
            if t == 20: x.lines = 1
        self.assertEqual((self.slow(back)[0], self.did), ("alive", []))
        def asks(x, t, now, heard):
            if t % 20 == 0: heard[0] = t - 1e6
        self.assertEqual((self.slow(asks)[0], self.did), ("still looking", []))
    def test_how_long(self):  # 10 s; 30 s, and a pause after ending the browser
        r, t = self.slow(lambda *a: None, Proc(1)); self.assertEqual((r, t), ("reopened", 10)); r, t = self.slow(lambda *a: None); self.assertEqual((r, t), ("reopened", 31))
    def test_page_back_while_looking_for_the_browser(self):
        x = self.make(None, [9]); x.shows = lambda p: setattr(x, "lines", 1) or ["Ideaspace"]; self.assertEqual((x.check(), self.did), ("alive", []))
    def test_finds_the_browser_later(self):  # first none, then one that is just closing, then the right one
        x = self.make(); x.lines = 1; found = [[], [1], [2]]; x.find = lambda: found.pop(0) if found else []
        class R(Proc):
            def __init__(self, pid): self.pid, self.code = pid, 0 if pid == 1 else None
            def wait(self): time_real(.01); return self.code
        time_real, real = self.real, w.Running; w.Running = R; self.addCleanup(setattr, w, "Running", real)
        x.adopt(); self.assertEqual(x.proc.pid, 2)
    def test_one_look_at_a_time(self):
        x = self.make(Proc()); x.looking = True; self.assertEqual(x.look(), "looking")
    def test_log(self):
        p = Path(tempfile.mkdtemp()) / "a" / "x.log"; log = w.Log(p); log.start("1"); log("end: menu"); log.start("2"); self.assertNotIn("without saying", p.read_text()); log("other"); log.start("3"); self.assertEqual(p.read_text().count("without saying why"), 1)
        for i in range(2000): log("x" * 60)
        self.assertLess(p.stat().st_size, w.MAX_LOG + 200)


if __name__ == "__main__":
    unittest.main()
