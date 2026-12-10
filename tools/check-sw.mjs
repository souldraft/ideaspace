// Fails if a file in app/css or app/js is not in the service worker's offline list (app/sw.js SHELL),
// or if index.html loads a script the list doesn't have. Run: node tools/check-sw.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const app = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const sw = readFileSync(join(app, 'sw.js'), 'utf8');
const shell = new Set([...sw.matchAll(/'\.\/([^']*)'/g)].map(m => m[1]));
const want = new Set();
for (const dir of ['css', 'js']) for (const f of readdirSync(join(app, dir), { recursive: true })) if (/\.(css|js)$/.test(f)) want.add(`${dir}/${String(f).split(String.fromCharCode(92)).join('/')}`);
for (const m of readFileSync(join(app, 'index.html'), 'utf8').matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) want.add(m[1]);
const missing = [...want].filter(f => !shell.has(f)), extra = [...shell].filter(f => /^(css|js)\//.test(f) && !want.has(f));
if (missing.length || extra.length) {
  if (missing.length) console.error('Missing from app/sw.js SHELL:', missing.join(', '));
  if (extra.length) console.error('In app/sw.js SHELL but not in app/:', extra.join(', '));
  process.exit(1);
}
console.log(`Service worker list OK (${want.size} css/js files).`);
