// #173: the numbers the update check relies on agree. If they don't, open windows never see a change that went live.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const v = JSON.parse(read('app/version.json')), core = read('app/js/core.js'), sw = read('app/sw.js'), py = read('desktop/Ideaspace.py');
test('build number: version.json, core.js and the service worker', () => { const b = +core.match(/APP_BUILD = (\d+)/)[1]; assert.equal(v.build, b); assert.equal(+sw.match(/step2-(\d+)/)[1], b); });
test('version: version.json, core.js, sw.js and the Windows app', () => { const a = core.match(/APP_VERSION = '([\d.]+)'/)[1]; assert.equal(v.version, a); assert.equal(py.match(/^VERSION = "([\d.]+)"/m)[1], a); assert.ok(sw.includes('ideaspace-' + a + '-')); });
test('the Windows part names a real file, or is left out', () => { const w = v.windows; if (w === null) return; assert.match(w.version, /^\d+\.\d+\.\d+$/); assert.match(w.sha256, /^[0-9a-f]{64}$/); assert.ok(w.size > 1e6); });
test('what’s new is plain text, a few short lines', () => { assert.ok(v.notes.length > 0 && v.notes.length <= 8); for (const n of v.notes) assert.ok(typeof n === 'string' && n.length < 200 && !/[<>]/.test(n)); });
