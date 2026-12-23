// #100: one spacing scale. In the interface CSS fewer than 15 distinct padding and gap values are written outside the
// --sp-* tokens; menu items are 32px tall (44px on touch widths) with 8px side padding and 12px between groups;
// dialogs are 400, 560 or 720px wide with 24px inside. Usage: node test/spacing.js [appUrl]
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const results = [];
const T = async (name, fn) => { try { const w = await fn(); results.push([true, name, w || '']); } catch (e) { results.push([false, name, e.message]); } };
const st = id => STATES.find(s => s.id === id);

// What you make (cards, slide items, map ideas, page and outline text, handles, print) is the document, not the
// interface: its measures belong to the saved layout and are left alone.
const CONTENT = /(\.card\b(?!menu)|\.note\b|\.lk\b|\.lk-|\.td\b|\.td-|\.tile\b|\.grp\b|\.md\b|\.nhead|\.nsub|\.cnh|\.grip|\.ocount|\.dk-|\.dko\b|\.dko-|\.dkh\b|\.dku\b|\.dkl\b|\.dkol|\.dkbadge|\.mpnode|\.mpedit|\.mpfold|\.mpglabel|\.mpfree|\.pg-|\.pgstatic|\.pgcell|\.pgpaper|\.pgcallout|\.pgitem|\.pgcols|\.pglink\b|\.pgssticky|\.pgembed\b|\.pgrow|\.olrow|\.ol-|\.oldue|\.otag|\.bpv|\.pgrid|\.pg\b|\.heat|\.co-cursor|\.sgap|\.eart)/;
/** Every padding and gap in the CSS text that has a length of its own (not a token, 0, 1px or 2px). */
function literals(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, ''); for (let print; (print = css.indexOf('@media print{')) >= 0;) { let d = 0, i = print; do { if (css[i] === '{') d++; if (css[i] === '}') d--; i++; } while (d || css[i - 1] !== '}'); css = css.slice(0, print) + css.slice(i); }
  const out = new Map();
  for (const m of css.matchAll(/([^{};]*)\{([^{}]*)\}/g)) {
    if (m[1].split(',').some(s => CONTENT.test(s))) continue;
    for (const d of m[2].matchAll(/(?:^|[;\s])(padding(?:-\w+)?|(?:row-|column-)?gap)\s*:\s*([^;]+)/g)) {
      const own = (d[2].match(/[\d.]+(px|em|rem|vh|vw|mm|%)/g) || []).filter(v => !/^(0|1|2)px$/.test(v)); if (!own.length) continue;
      const v = d[2].replace('!important', '').trim(); if (!out.has(v)) out.set(v, m[1].trim().slice(-50)); } }
  return out;
}

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const { p, ev, errors, ctx } = await openApp(b, APP, { width: 1300, dark: false });
  await T('The tokens hold the scale: 4 8 12 16 24 32 48, heights 28 32 44', async () => {
    const v = await ev(() => { const c = getComputedStyle(document.documentElement); return ['--sp-1', '--sp-2', '--sp-3', '--sp-4', '--sp-5', '--sp-6', '--sp-7', '--h-compact', '--h-std', '--h-touch'].map(n => c.getPropertyValue(n).trim()).join(' '); });
    if (v !== '4px 8px 12px 16px 24px 32px 48px 28px 32px 44px') throw new Error(v); });
  await T('Fewer than 15 distinct padding and gap values outside the tokens', async () => {
    const css = await ev(async () => (await Promise.all(['css/app.css', 'css/skin.css'].map(f => fetch(f).then(r => r.text())))).join('\n'));
    const l = literals(css); if (l.size >= 15) throw new Error(l.size + ': ' + [...l].slice(0, 40).map(([v, s]) => `${v} (${s})`).join(', ')); return l.size + ' left'; });

  const items = (page, sel) => page(sel => { const m = [...document.querySelectorAll(sel)].filter(e => e.offsetWidth).pop(); if (!m) return null;
    const its = [...m.children].filter(e => e.matches('button, a, .tool') && e.offsetWidth);
    return { its: its.map(e => { const c = getComputedStyle(e); return { t: e.textContent.trim().slice(0, 20), h: e.offsetHeight, pl: c.paddingLeft, pr: c.paddingRight }; }),
      gaps: [...m.children].filter(e => e.offsetWidth).map((e, i, all) => e.matches('hr, .msep') && all[i - 1] && all[i + 1] ? Math.round(all[i + 1].offsetTop - all[i - 1].offsetTop - all[i - 1].offsetHeight) : null).filter(g => g !== null) }; }, sel);
  const MENUS = [['the header ···', async (p, ev) => { await st('board-full').setup(p, ev, sleep); await ev(() => document.querySelector('#moreBtn').click()); return '#moreMenu'; }],
    ['a card’s ···', async (p, ev) => { await st('more-menu').setup(p, ev, sleep); return '.ctbmenu'; }],
    ['the multi-select ···', async (p, ev) => { await st('multi-select').setup(p, ev, sleep); await ev(() => document.querySelector('#mselbar .tbmore').click()); return '.ctbmenu'; }],
    ['a line’s ···', async (p, ev) => { await st('connector-selected').setup(p, ev, sleep); await ev(() => document.querySelector('.ctb .tbmore').click()); return '.ctbmenu'; }]];
  const menus = async (p, ev, H, tag) => { for (const [name, open] of MENUS) await T(`${tag}: ${name} items are ${H}px tall, 8px at the sides, 12px between groups`, async () => {
    try { const sel = await open(p, ev); await sleep(500); const r = await items(ev, sel); if (!r || !r.its.length) throw new Error('no menu');
      const bad = r.its.filter(i => i.h !== H || i.pl !== '8px' || i.pr !== '8px'); if (bad.length || r.gaps.some(g => g !== 12)) throw new Error(JSON.stringify({ bad, gaps: r.gaps })); return `${r.its.length} items, ${r.gaps.length} dividers`;
    } finally { await ev(() => { const m = document.querySelector('#moreMenu'); if (m && !m.hidden) document.querySelector('#moreBtn').click(); }); await reset(p, ev); } }); };
  await menus(p, ev, 32, '1300 wide');

  const DIALOGS = [['one question', 400, () => { ask('Name this board', 'Name'); }], ['Settings', 560, () => { openSettings(); }], ['Templates', 720, () => { openTemplates(); }]];
  for (const [name, w, open] of DIALOGS) await T(`Dialog ${w}px wide with 24px inside: ${name}`, async () => {
    await st('board-full').setup(p, ev, sleep); await ev(open); await sleep(700);
    const r = await ev(() => { const m = [...document.querySelectorAll('.modal')].pop(); if (!m) return null; const c = getComputedStyle(m); return { w: m.offsetWidth, pad: c.padding }; });
    await reset(p, ev); await ev(() => document.querySelectorAll('.modal-bg').forEach(e => e.remove()));
    if (!r || r.w !== w || r.pad !== '24px') throw new Error(JSON.stringify(r)); });
  await ctx.close();

  const m = await openApp(b, APP, { width: 390, dark: false });
  await menus(m.p, m.ev, 44, '390 wide');
  await T('390 wide: a dialog fits the screen, still 24px inside', async () => {
    await m.ev(() => { openSettings(); }); await sleep(700);
    const r = await m.ev(() => { const d = document.querySelector('.modal'), c = d.getBoundingClientRect(); return { l: c.left, r: c.right, pad: getComputedStyle(d).padding, side: document.scrollingElement.scrollWidth }; });
    if (r.l < 0 || r.r > 390 || r.pad !== '24px' || r.side > 390) throw new Error(JSON.stringify(r)); });
  await T('390 wide: a ticked box looks ticked (filled), an empty one does not', async () => {
    const r = await m.ev(() => { const i = document.querySelector('.modal input[type=checkbox]'), was = i.checked, bg = v => { i.checked = v; return getComputedStyle(i).backgroundColor; }; const on = bg(true), off = bg(false); i.checked = was; return { on, off }; });
    if (r.on === r.off) throw new Error(JSON.stringify(r)); });
  await T('No page errors', async () => { const e = errors.concat(m.errors); if (e.length) throw new Error(e.join(' | ')); });
  await b.close();
  for (const [ok, n, w] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w ? '  →  ' + w.slice(0, 1500) : ''));
  const f = results.filter(r => !r[0]).length; console.log(`${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})();
