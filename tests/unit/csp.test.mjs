// #135: the page's security rule and the code agree: every outside address the app uses is in the rule, and nothing extra is.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const app = new URL('../../app/', import.meta.url), read = p => readFileSync(new URL(p, app), 'utf8'), html = read('index.html');
const files = readdirSync(new URL('js/', app), { recursive: true }).map(String).filter(f => f.endsWith('.js')).map(f => f.replace(/\\/g, '/')), js = files.map(f => [f, read('js/' + f)]), all = js.map(x => x[1]).join('\n');
const text = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html)[1], csp = Object.fromEntries(text.split(';').map(d => { const [k, ...v] = d.trim().split(/\s+/); return [k, v]; }));
test('the rule comes before anything is loaded', () => { assert.ok(html.indexOf('Content-Security-Policy') < html.search(/<(link|script|style)\b/)); });
test('refused unless named; no inline or built-up scripts, no plug-ins, no changed base address, no forms', () => {
  assert.deepEqual(csp['default-src'], ["'none'"]); for (const k of ['object-src', 'base-uri', 'form-action']) assert.deepEqual(csp[k], ["'none'"]);
  assert.ok(!/unsafe|data:|blob:|\*|https?:( |$)/.test(csp['script-src'].join(' ')), csp['script-src'].join(' ')); });
test('scripts: only our own files; the QR library is an unchanged copy', () => {
  assert.deepEqual(csp['script-src'], ["'self'"]); assert.ok(!/cdn\.jsdelivr/.test(all + html));
  assert.equal(createHash('sha384').update(read('vendor/qrcode/qrcode.js').replace(/\r\n/g, '\n')).digest('base64'), '8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k'); });
test('connections: exactly the services the code uses, the online relay, and this computer', () => {
  const used = new Set([...all.matchAll(/(?:fetch|getJSON)\([`'"](https:\/\/[\w.-]+)/g)].map(m => m[1])); used.add(/CO_RELAY_ONLINE = '(wss:\/\/[\w.-]+)/.exec(all)[1]);
  assert.deepEqual(csp['connect-src'].filter(x => /^(https|wss):/.test(x)).sort(), [...used].sort());
  assert.deepEqual(csp['connect-src'].filter(x => !/^(https|wss):/.test(x)).sort(), ["'self'", 'blob:', 'ws://127.0.0.1:*', 'ws://localhost:*'].sort()); });
test('the page has no inline scripts, handlers or javascript: links that the rule would break', () => {
  assert.equal([...html.matchAll(/<script\b[^>]*>/g)].filter(m => !/ src="/.test(m[0])).length, 0); assert.ok(!/<[^>]+\son[a-z]+="/.test(html)); assert.ok(!/href="javascript:/.test(html));
  for (const [f, s0] of js) { const s = s0.replace('onerror="this.parentNode.remove()"', ''); // that one is in the web page you export, a file of its own
    assert.ok(!/\beval\(|new Function\(|<[a-z][^<>]*\son[a-z]+=\\?["'][^"']/.test(s.replace(/^\s*\/\/.*$/gm, '')), f); } });
