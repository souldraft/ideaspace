// Loads some of the app's classic scripts (app/js/*.js) into a Node sandbox, in order, with a minimal fake browser,
// so their plain functions can be unit-tested with node:test. Usage: const app = loadApp(['core.js', 'safety.js']); app.get('sanitizeCard')
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const JS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'app', 'js');
export function loadApp(files) {
  const store = new Map();
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, append() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const sandbox = {
    console, URL, URLSearchParams, TextEncoder, TextDecoder, Blob, setTimeout, clearTimeout, structuredClone, crypto, atob, btoa,
    location: { href: 'http://localhost:8765/app/', search: '', hash: '', hostname: 'localhost', pathname: '/app/' },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    navigator: { userAgent: 'node' },
    document: { createElement: el, createElementNS: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el() },
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.addEventListener = () => {};
  const ctx = vm.createContext(sandbox);
  for (const f of files) vm.runInContext(readFileSync(join(JS, f), 'utf8'), ctx, { filename: 'app/js/' + f });
  return { get: name => vm.runInContext(name, ctx), run: code => vm.runInContext(code, ctx), ctx };
}
