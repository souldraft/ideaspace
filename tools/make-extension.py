# #138: packs extension/ into the download on the website: python tools/make-extension.py
# manifest.json sits at the top, as the Chrome Web Store wants; STORE.md stays out. Same files in, same zip out.
import json, pathlib, zipfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'extension', ROOT / 'site' / 'download' / 'ideaspace-extension.zip'
OUT.parent.mkdir(parents=True, exist_ok=True)
TEXT = {'.js', '.json', '.html', '.css', '.svg', '.txt', '.md'}
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(p for p in SRC.rglob('*') if p.is_file() and p.name != 'STORE.md'):
        data = f.read_bytes().replace(b'\r\n', b'\n') if f.suffix in TEXT else f.read_bytes()
        info = zipfile.ZipInfo(f.relative_to(SRC).as_posix(), (2026, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, data)
print(json.loads((SRC / 'manifest.json').read_text('utf8'))['version'], OUT.stat().st_size, 'bytes')
