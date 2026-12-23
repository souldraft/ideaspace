// #104: the app's CSS is in layers, so a later layer wins without extra specificity. Reads app/css/app.css and
// app/css/skin.css (no browser): the order is declared first, every rule sits in one of the six layers, fewer than 20
// !important and fewer than 40 "html:root body" are left. Usage: node test/css-layers.js
const fs = require('fs'), path = require('path');
const ORDER = ['reset', 'tokens', 'base', 'components', 'skin', 'utilities'], results = [];
const T = (name, fn) => { try { results.push([true, name, fn() || '']); } catch (e) { results.push([false, name, e.message]); } };
const css = ['app.css', 'skin.css'].map(f => [f, fs.readFileSync(path.join(__dirname, '../../app/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);
/** The blocks at the top level of a stylesheet: [what is before the {, what is inside]. */
function top(text) {
  const out = []; let i = 0, from = 0;
  while (i < text.length) { const c = text[i];
    if (c === '"' || c === "'") { i++; while (i < text.length && text[i] !== c) i += text[i] === '\\' ? 2 : 1; }
    else if (c === '(') { let d = 1; i++; while (d && i < text.length) { if (text[i] === '(') d++; if (text[i] === ')') d--; i++; } continue; }
    else if (c === ';') { out.push([text.slice(from, i).trim(), null]); from = i + 1; }
    else if (c === '{') { const head = text.slice(from, i).trim(), st = i + 1; let d = 1; i++; while (d && i < text.length) { if (text[i] === '{') d++; if (text[i] === '}') d--; i++; } out.push([head, text.slice(st, i - 1)]); from = i; continue; }
    i++; }
  const rest = text.slice(from).trim(); if (rest) out.push([rest, null]); return out;
}
const blocks = css.map(([f, t]) => [f, top(t)]);
T('app.css starts with the layer order: ' + ORDER.join(', '), () => { const [h, b] = blocks[0][1][0]; if (b !== null || h.replace(/\s+/g, ' ') !== '@layer ' + ORDER.join(', ')) throw new Error(h.slice(0, 120)); });
T('Every rule is in one of the six layers', () => { let n = 0;
  const loose = blocks.flatMap(([f, l]) => l.slice(f === 'app.css' ? 1 : 0).filter(([h]) => { const m = /^@layer ([\w-]+)$/.exec(h); if (m && ORDER.includes(m[1])) { n++; return false; } return true; }).map(([h]) => f + ': ' + h.slice(0, 80)));
  if (loose.length) throw new Error(`${loose.length} outside: ${loose.slice(0, 5).join(' | ')}`); return n + ' layer blocks'; });
T('Every layer is closed: none sits inside another', () => { const inside = blocks.flatMap(([f, l]) => l.filter(([, b]) => /@layer\b/.test(b || '')).map(([h, b]) => f + ': ' + h + ' holds ' + /@layer [^{;]*/.exec(b)[0]));
  const open = css.filter(([, t]) => (t.match(/\{/g) || []).length !== (t.match(/\}/g) || []).length).map(([f]) => f + ' has a missing brace'); if (inside.length || open.length) throw new Error([...inside, ...open].join(' | ')); });
const count = re => css.reduce((a, [, t]) => a + (t.match(re) || []).length, 0);
T('Fewer than 20 !important', () => { const n = count(/!\s*important/g); if (n >= 20) throw new Error(n + ' left'); return n + ' left'; });
T('Fewer than 40 "html:root body"', () => { const n = count(/html:root body/g); if (n >= 40) throw new Error(n + ' left'); return n + ' left'; });
for (const [ok, n, w] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w ? '  →  ' + w : ''));
const f = results.filter(r => !r[0]).length; console.log(`${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
