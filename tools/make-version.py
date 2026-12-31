"""python tools/make-version.py [--windows]: writes the numbers of app/version.json, which tells open Ideaspaces that something new
is live (#173). Version and build come from core.js. With --windows it also names dist/Ideaspace.exe (size and SHA-256); use that
only for the very file that is published as v<version>, and publish that release BEFORE this file goes live.
The "notes" are written by hand: a few short, plain lines."""
import datetime, hashlib, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
f, core = ROOT / "app/version.json", (ROOT / "app/js/core.js").read_text(encoding="utf-8")
d = json.loads(f.read_text(encoding="utf-8"))
d["version"] = re.search(r"APP_VERSION = '([\d.]+)'", core).group(1)
d["build"] = int(re.search(r"APP_BUILD = (\d+)", core).group(1))
d["date"] = datetime.date.today().isoformat()
if "--windows" in sys.argv:
    exe = (ROOT / "dist/Ideaspace.exe").read_bytes()
    d["windows"] = {"version": d["version"], "sha256": hashlib.sha256(exe).hexdigest(), "size": len(exe)}
f.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
print(json.dumps(d, indent=2, ensure_ascii=True))
