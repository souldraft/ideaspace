"""The AI connector against a private Ideaspace server with its own temporary boards. Run: python tests/test_ai_connector.py"""
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "desktop"))
import ai_connector as ai  # noqa: E402
import Ideaspace as app  # noqa: E402

STATE = {
    "spaces": [{"id": "home", "name": "Space 1"}, {"id": "s2", "name": "Travel"}], "v": 2, "lastSave": "unsorted", "myTemplates": [], "boardBg": {"home": {"pat": "dots"}},
    "cards": {
        "b1": {"id": "b1", "type": "board", "board": "home", "x": 60, "y": 60, "w": 180, "title": "Harbour"},
        "b2": {"id": "b2", "type": "board", "board": "b1", "x": 60, "y": 900, "w": 180, "title": "Boats"},
        "b3": {"id": "b3", "type": "board", "board": "home", "trashed": 5, "title": "Thrown away"},
        "n1": {"id": "n1", "type": "note", "board": "b1", "x": 60, "y": 60, "w": 300, "z": 7, "title": "Route", "sub": "By sea", "text": "Take the **old** path 🌊"},
        "t1": {"id": "t1", "type": "todo", "board": "b1", "x": 400, "y": 70, "w": 300, "title": "Before", "items": [{"id": "a", "t": "Call Ana", "d": True}, {"id": "b", "t": "Buy rope", "d": False}]},
        "l1": {"id": "l1", "type": "link", "board": "b1", "x": 60, "y": 400, "w": 300, "url": "https://example.com/tide", "title": "Tides", "text": "Check it"},
        "p1": {"id": "p1", "type": "image", "board": "b1", "x": 400, "y": 400, "w": 300, "h": 200, "src": "data:image/png;base64,SECRETPICTURE", "text": "The pier"},
        "x1": {"id": "x1", "type": "note", "board": "b1", "trashed": 5, "text": "secret trash"},
        "x2": {"id": "x2", "type": "note", "board": "b3", "text": "secret inside trash"},
    },
    "conns": {"k1": {"id": "k1", "from": "n1", "to": "t1", "label": "first"}, "k2": {"id": "k2", "from": "n1", "to": "x1"}},
}


class Connector(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        d = Path(tempfile.mkdtemp())
        app.DATA_DIR, app.DATA_FILE, app.BACKUP_FILE = d, d / "boards.json", d / "boards.backup.json"
        cls.srv = app.Server((app.HOST, 0), app.Handler)
        app.PORT = cls.srv.server_address[1]
        app.ORIGIN = f"http://{app.HOST}:{app.PORT}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        app.write_state(json.dumps(STATE).encode())
        self.boards = ai.Boards(app.ORIGIN)

    def ask(self, method, params=None, boards=None):
        return ai.answer(boards or self.boards, "9.9", {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})

    def call(self, name, boards=None, **args):
        r = self.ask("tools/call", {"name": name, "arguments": args}, boards)["result"]
        return r["content"][0]["text"], r["isError"]

    def state(self):
        return json.loads(app.read_state())

    def test_hello(self):
        r = self.ask("initialize", {"protocolVersion": "2024-11-05"})["result"]
        self.assertEqual((r["protocolVersion"], r["serverInfo"]["name"]), ("2024-11-05", "ideaspace"))
        self.assertEqual(self.ask("initialize", {"protocolVersion": "1999-01-01"})["result"]["protocolVersion"], ai.PROTOCOLS[0])
        self.assertIsNone(ai.answer(self.boards, "9", {"jsonrpc": "2.0", "method": "notifications/initialized"}))
        self.assertEqual(self.ask("ping")["result"], {})
        self.assertEqual(self.ask("resources/list")["error"]["code"], -32601)

    def test_only_reads_and_adds(self):
        tools = self.ask("tools/list")["result"]["tools"]
        self.assertEqual({t["name"]: t["annotations"]["readOnlyHint"] for t in tools}, {"list_boards": True, "read_board": True, "search": True, "add_cards": False, "create_board": False})
        self.assertFalse(any(t["annotations"]["destructiveHint"] for t in tools))
        self.assertEqual(self.ask("tools/call", {"name": "delete_card", "arguments": {}})["error"]["code"], -32602)

    def test_list(self):
        t, bad = self.call("list_boards")
        self.assertFalse(bad)
        self.assertIn("- Space 1 (id: home, 1 card, a space)\n  - Harbour (id: b1, 5 cards)\n    - Boats (id: b2, 0 cards)", t)
        self.assertIn("Travel", t)
        self.assertNotIn("Thrown", t)

    def test_read(self):
        before = app.read_state()
        t, bad = self.call("read_board", board="b1")
        self.assertFalse(bad)
        for want in ("# Space 1 / Harbour", "Route\nBy sea\nTake the **old** path 🌊", "- [x] Call Ana\n- [ ] Buy rope", "Tides <https://example.com/tide>\nCheck it", "[picture p1]\nThe pier", "- Route -> Before (first)"):
            self.assertIn(want, t)
        self.assertLess(t.index("Route"), t.index("Tides"))
        self.assertNotIn("SECRETPICTURE", t)
        self.assertNotIn("secret", t)
        self.assertEqual(app.read_state(), before, "reading changes nothing")
        self.assertTrue(self.call("read_board", board="b3")[1], "a board in the Trash can't be read")
        self.assertTrue(self.call("read_board", board="nope")[1])

    def test_big_board_in_parts(self):
        s = json.loads(json.dumps(STATE))
        for i in range(400):
            s["cards"][f"q{i}"] = {"id": f"q{i}", "type": "note", "board": "b2", "x": 0, "y": i * 200, "w": 300, "text": f"part{i}. " + "word " * 100}
        app.write_state(json.dumps(s).encode())
        start, seen = 0, ""
        for _ in range(20):
            t, _ = self.call("read_board", board="b2", start=start)
            self.assertLess(len(t), ai.MAX_OUT + 2000)
            seen += t
            if "with start " not in t:
                break
            start = int(t.split("with start ")[1].split(".")[0])
        self.assertTrue(all(f"part{i}. " in seen for i in range(400)))

    def test_search(self):
        t, _ = self.call("search", query="OLD path")
        self.assertIn("1 card found", t)
        self.assertIn("on Space 1 / Harbour (board id: b1)", t)
        self.assertIn("No cards", self.call("search", query="secret")[0])

    def test_add(self):
        t, bad = self.call("add_cards", board="b1", cards=[
            {"type": "note", "title": "Plan\nB", "text": "| a | b |\n|---|---|\n| 1 | é🌊 |"}, {"type": "todo", "title": "Pack", "items": [{"text": "Rope"}, {"text": "Map", "done": True}]},
            {"type": "link", "url": "https://example.org/x?a=1", "text": "why"}])
        self.assertFalse(bad, t)
        s = self.state()
        new = [c for i, c in s["cards"].items() if i not in STATE["cards"]]
        self.assertEqual([c["type"] for c in new], ["note", "todo", "link"])
        self.assertEqual((new[0]["title"], new[0]["board"], new[1]["items"][1]["d"], new[2]["title"]), ("Plan B", "b1", True, "example.org"))
        self.assertTrue(all(c["y"] > 900 and c["z"] > 7 and c["id"] in t for c in new), "under everything, on top")
        self.assertEqual({i: c for i, c in s["cards"].items() if i in STATE["cards"]}, STATE["cards"], "nothing that was there is touched")
        self.assertEqual({k: v for k, v in s.items() if k != "cards"}, {k: v for k, v in STATE.items() if k != "cards"})

    def test_new_cards_do_not_overlap(self):
        self.call("add_cards", board="s2", cards=[{"type": "note", "text": "line\n" * (3 + i % 5 * 8)} for i in range(17)])
        self.call("add_cards", board="s2", cards=[{"type": "note", "text": "next"}])
        cs = [c for c in self.state()["cards"].values() if c.get("board") == "s2"]
        self.assertEqual(len(cs), 18)
        for i, a in enumerate(cs):
            for b in cs[i + 1:]:
                self.assertFalse(a["x"] < b["x"] + b["w"] and b["x"] < a["x"] + a["w"] and a["y"] < b["y"] + ai._height(b) and b["y"] < a["y"] + ai._height(a), (a, b))

    def test_refuses(self):
        before = app.read_state()
        for cards in ([{"type": "link", "url": "javascript:alert(1)"}], [{"type": "link", "url": "file:///C:/x"}], [{"type": "link", "url": "https://user:pw@example.com"}], [{"type": "link"}], [{"type": "note"}], [{"type": "todo", "items": []}],
                      [{"type": "image", "text": "x"}], [{"type": "note", "text": "ok"}, {"type": "note", "text": "x", "id": "n1"}], [], [{"type": "note", "text": "x"}] * 51, [{"type": "note", "text": "x" * 20001}], "no", [{"type": "note", "text": 5}]):
            t, bad = self.call("add_cards", board="b1", cards=cards)
            self.assertTrue(bad, (cards if len(str(cards)) < 200 else "", t))
        self.assertTrue(self.call("add_cards", board="b3", cards=[{"type": "note", "text": "x"}])[1], "not into the Trash")
        self.assertTrue(self.call("add_cards", board="b1")[1])
        self.assertEqual(app.read_state(), before, "all or nothing")

    def test_create_board(self):
        t, bad = self.call("create_board", title="Ideas from Claude", inside="b1")
        self.assertFalse(bad)
        bid = t.split("Its id is ")[1].rstrip(".")
        self.assertEqual((self.state()["cards"][bid]["board"], self.state()["cards"][bid]["title"]), ("b1", "Ideas from Claude"))
        self.assertFalse(self.call("add_cards", board=bid, cards=[{"type": "note", "text": "first"}])[1])
        self.assertTrue(self.call("create_board", title="x", inside="unsorted")[1])

    def test_your_own_change_at_the_same_moment_is_kept(self):
        me, load, n = self, ai.Boards.load, []

        class Slow(ai.Boards):
            def load(self):
                got = load(self)
                if len(n) < 2:  # you save right after the connector read the boards, twice
                    n.append(1)
                    s = me.state()
                    s["cards"][f"mine{len(n)}"] = {"id": f"mine{len(n)}", "type": "note", "board": "b1", "text": "mine"}
                    app.write_state(json.dumps(s).encode())
                return got
        t, bad = self.call("add_cards", Slow(app.ORIGIN), board="b1", cards=[{"type": "note", "text": "from the AI"}])
        self.assertFalse(bad, t)
        texts = [c.get("text") for c in self.state()["cards"].values()]
        self.assertEqual((texts.count("mine"), texts.count("from the AI")), (2, 1))

    def test_ideaspace_not_running(self):
        t, bad = self.call("list_boards", ai.Boards("http://127.0.0.1:9"))
        self.assertTrue(bad)
        self.assertIn("isn't open", t)

    def test_as_a_program(self):
        """Started the way an AI app starts it: lines in, lines out, bad lines survive, it ends when the input closes."""
        code = f"import sys; sys.path.insert(0, {str(Path(app.__file__).parent)!r}); import Ideaspace as a; a.ORIGIN = {app.ORIGIN!r}; sys.argv = ['x', '--mcp']; a.main()"
        lines = [{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}, {"jsonrpc": "2.0", "method": "notifications/initialized"}, None,
                 {"jsonrpc": "2.0", "id": "two", "method": "tools/call", "params": {"name": "search", "arguments": {"query": "🌊"}}}]
        p = subprocess.run([sys.executable, "-c", code], input="\n".join("{oops" if x is None else json.dumps(x, ensure_ascii=False) for x in lines).encode() + b"\n", capture_output=True, timeout=30)
        out = [json.loads(x) for x in p.stdout.splitlines()]
        self.assertEqual([x["id"] for x in out], [1, None, "two"], p.stderr)
        self.assertIn("1 card found", out[2]["result"]["content"][0]["text"])
        self.assertEqual(p.returncode, 0)


@unittest.skipUnless(sys.platform == "win32", "Windows only")
class Update(unittest.TestCase):
    def test_update_while_an_ai_app_has_ideaspace_open(self):
        d = Path(tempfile.mkdtemp())
        app.INSTALL_DIR, app.INSTALLED_EXE = d, d / "Ideaspace.exe"
        shutil.copyfile(r"C:\Windows\System32\PING.EXE", app.INSTALLED_EXE)  # any program that keeps running stands in for the old version
        new = d / "download.exe"
        new.write_bytes(b"the new version")
        held = subprocess.Popen([str(app.INSTALLED_EXE), "-n", "60", "127.0.0.1"], stdout=subprocess.DEVNULL)
        try:
            with mock.patch.object(sys, "executable", str(new)), mock.patch.object(app, "make_shortcut"), mock.patch.object(app, "desktop_dir", return_value=d), \
                    mock.patch.object(app, "autostart_enabled", return_value=False), mock.patch.object(app.subprocess, "Popen") as started:
                app.install()
            self.assertEqual(app.INSTALLED_EXE.read_bytes(), b"the new version")
            self.assertEqual(started.call_count, 1)
            app.remove_old_copies()  # still open: stays, no error
            self.assertEqual(len(list(d.glob("Ideaspace.old-*"))), 1)
        finally:
            held.kill()
            held.wait()
        for _ in range(20):
            app.remove_old_copies()
            if not list(d.glob("Ideaspace.old-*")):
                break
            time.sleep(0.2)
        self.assertEqual(list(d.glob("Ideaspace.old-*")), [])

    def test_copied_settings_can_be_read_as_they_are(self):
        with mock.patch.object(app, "ask_yes_no", return_value=True) as asked, mock.patch.object(app.subprocess, "run") as run, \
                mock.patch.object(app.sys, "executable", "C:\\Users\\Zoë 海\\Ideaspace.exe"):
            app.connect_ai()
        self.assertIn("quit Claude fully", asked.call_args.args[0])  # closing its window leaves the old one running (#169)
        copied = run.call_args.kwargs["input"]
        self.assertEqual(copied[:1], b"{")
        self.assertEqual(json.loads(copied.decode("ascii"))["mcpServers"]["ideaspace"]["command"], "C:\\Users\\Zoë 海\\Ideaspace.exe")

    def test_settings_text(self):
        s = json.loads(app.ai_settings())["mcpServers"]["ideaspace"]
        self.assertEqual((s["command"], s["args"][-1]), (sys.executable, "--mcp"))


if __name__ == "__main__":
    unittest.main()
