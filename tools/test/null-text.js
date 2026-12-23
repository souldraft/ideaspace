// #89: no screen shows the word "null" or "undefined". The browser's own append(), replaceChildren() etc. write a missing
// part as text (h() skips it), which put "nullnull" on the start screen. Watches those calls while every audited screen
// is opened, plus the start screen with and without pins, and reads the text on screen. Usage: node test/null-text.js [appUrl]
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const results = [];
const T = async (name, fn) => { try { const w = await fn(); results.push([true, name, w || '']); } catch (e) { results.push([false, name, e.message]); } };
const watch = () => { window.__nulls = [];
  for (const [P, ms] of [[Element.prototype, ['append', 'prepend', 'replaceChildren', 'after', 'before', 'replaceWith']], [DocumentFragment.prototype, ['append', 'prepend', 'replaceChildren']]])
    for (const m of ms) { const o = P[m]; P[m] = function (...a) { if (a.some(x => x == null)) window.__nulls.push(m + '() ' + (new Error().stack.split('\n')[2] || '').trim().replace(/http.*\/js\//, '')); return o.apply(this, a); }; } };
const look = () => { const seen = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const e = n.parentElement; if (/^(script|style|textarea)$/i.test(e.tagName) || !/^\s*(null|undefined|NaN|\[object Object\])+\s*$/.test(n.data)) continue; if (e.getClientRects().length) seen.push((e.className || e.tagName) + ': ' + n.data.trim()); }
  const r = [...new Set([...window.__nulls, ...seen])]; window.__nulls = []; return r; };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const o = await openApp(b, APP, { width: 1280, dark: true }), p = o.p || o.page, ev = o.ev || ((f, ...a) => p.evaluate(f, ...a));
  await ev(watch);
  await T('The watch itself notices a missing part', async () => { await ev(() => document.createElement('i').append(null)); if ((await ev(look)).length !== 1) throw new Error('it did not'); });
  const start = async () => { await ev(() => openStart()); await sleep(900); const r = await ev(look); await ev(() => closeStart()); if (r.length) throw new Error(r.join(' | ')); };
  await T('Start screen with nothing pinned', start);
  await T('Start screen with a pinned space', async () => { await ev(() => togglePin('board', S.spaces[0].id, S.spaces[0].name)); await start(); await ev(() => togglePin('board', S.spaces[0].id, S.spaces[0].name)); });
  let n = 0; const bad = [];
  for (const s of STATES) { await reset(p, ev); await s.setup(p, ev); await sleep(120); n++; const r = await ev(look); if (r.length) bad.push(s.id + ': ' + r.join(' | ')); if (s.teardown) await s.teardown(p, ev); }
  await T('Every audited screen', async () => { if (bad.length || !n) throw new Error(bad.join('\n    ') || 'no screens'); return n + ' screens'; });
  await b.close();
  for (const [ok, name, w] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (w ? '  →  ' + w : ''));
  const f = results.filter(r => !r[0]).length; console.log(`${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})();
