// #138: the extension people download is the version in extension/ (run `python tools/make-extension.py` after changing it).
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import zlib from 'node:zlib';
const root = new URL('../../', import.meta.url), z = fs.readFileSync(new URL('site/download/ideaspace-extension.zip', root));
const files = {}; for (let i = z.indexOf('PK\x01\x02', 0, 'latin1'); i >= 0 && z.readUInt32LE(i) === 0x02014b50;) {
  const size = z.readUInt32LE(i + 20), n = z.readUInt16LE(i + 28), at = z.readUInt32LE(i + 42), name = z.toString('utf8', i + 46, i + 46 + n), from = at + 30 + z.readUInt16LE(at + 26) + z.readUInt16LE(at + 28);
  files[name] = zlib.inflateRawSync(z.subarray(from, from + size)); i += 46 + n + z.readUInt16LE(i + 30) + z.readUInt16LE(i + 32); }
test('The extension download has manifest.json on top, the current version, and no store notes', () => {
  const now = JSON.parse(fs.readFileSync(new URL('extension/manifest.json', root), 'utf8'));
  assert.equal(JSON.parse(files['manifest.json']).version, now.version); assert.ok(!files['STORE.md']); });
test('Files in the download are the same as in extension/', () => {
  const text = b => b.toString('latin1').replace(/\r\n/g, '\n'); for (const [n, b] of Object.entries(files)) assert.ok(text(b) === text(fs.readFileSync(new URL('extension/' + n, root))), n); });
