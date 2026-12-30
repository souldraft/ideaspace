"""Test helper: runs the Windows app's server (desktop/Ideaspace.py) on a spare port with a given data folder,
without a window, tray or install. Prints "READY <port>" and serves until killed. Usage: desktop-server.py <data-dir>"""
import importlib.util, sys, threading
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent.parent / "desktop"))  # Ideaspace.py imports ai_connector.py beside it
spec = importlib.util.spec_from_file_location("ideaspace_desktop", here.parent.parent / "desktop" / "Ideaspace.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
d = Path(sys.argv[1]); d.mkdir(parents=True, exist_ok=True)
app.DATA_DIR, app.DATA_FILE, app.BACKUP_FILE = d, d / "boards.json", d / "boards.backup.json"
app.TOOLS_FILE, app.TOOLS_BACKUP = d / "tools.json", d / "tools.backup.json"
srv = app.Server((app.HOST, 0), app.Handler)
app.PORT = srv.server_address[1]; app.ORIGIN = f"http://{app.HOST}:{app.PORT}"
print("READY", app.PORT, flush=True)
srv.serve_forever()
