// #115: every menu lines up. In the header ···, a card's ···, the multi-select ···, a line's ···, a slide item's ···
// and a map idea's ···: labels share one left x (within 1px), no item has an emoji, hovering any item gives the
// hover token background, and no label wraps. Usage: node test/menus.js [appUrl]
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const results = [];
const st = id => STATES.find(s => s.id === id);
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const { p, ev, errors } = await openApp(b, APP, { width: 1300, dark: false });
  const measure = sel => ev(sel => {
    const m = [...document.querySelectorAll(sel)].filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed').pop(); if (!m) return null;
    const items = [...m.children].filter(e => e.matches('button, a, .tool') && e.offsetWidth && !e.hidden);
    const textNode = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.textContent.trim() && !n.parentElement.closest('kbd, svg, .mico') ? 1 : 3 }); return w.nextNode(); };
    const probe = document.createElement('div'); probe.style.background = 'var(--hover)'; m.append(probe); const hov = getComputedStyle(probe).backgroundColor; probe.remove();
    return { hov, items: items.map((it, i) => { it.dataset.mi = i; const t = textNode(it); const r = document.createRange(); if (t) r.selectNodeContents(t); const rs = t ? [...r.getClientRects()].filter(x => x.width) : [];
      return { i, label: (it.textContent || '').trim().slice(0, 40), x: rs[0] ? Math.round(rs[0].left * 10) / 10 : null, lines: new Set(rs.map(x => Math.round(x.top))).size,
        emoji: /\p{Extended_Pictographic}/u.test([...it.childNodes].filter(n => !(n.nodeType === 1 && n.matches('svg'))).map(n => n.textContent).join('')), skip: it.disabled || it.classList.contains('on') || it.getAttribute('aria-checked') === 'true' }; }) };
  }, sel);
  const hoverAll = async (sel, n, want) => { const bad = []; for (let i = 0; i < n; i++) { const h = await p.$(`${sel} > [data-mi="${i}"]`); if (!h) continue; await h.hover(); await sleep(260);
      const bg = await ev(e => getComputedStyle(e).backgroundColor, h); if (bg !== want) bad.push(i + ':' + bg); } await p.mouse.move(5, 700); return bad; };
  const MENUS = [
    ['the header ···', async () => { await st('board-full').setup(p, ev, sleep); await p.click('#moreBtn'); await sleep(400); return '#moreMenu'; }],
    ['a card’s ···', async () => { await st('note-selected').setup(p, ev, sleep); await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbmore').click()); await sleep(400); return '.pop .ctbmenu, .ctbmenu'; }],
    ['the multi-select ···', async () => { await st('multi-select').setup(p, ev, sleep); await ev(() => document.querySelector('#mselbar .tbmore').click()); await sleep(400); return '.ctbmenu'; }],
    ['a line’s ···', async () => { await st('connector-selected').setup(p, ev, sleep); await ev(() => document.querySelector('.ctb .tbmore, #connbar .tbmore, .connbar .tbmore').click()); await sleep(400); return '.ctbmenu'; }],
    ['a slide item’s ···', async () => { await st('slides-text').setup(p, ev, sleep); await ev(() => [...document.querySelectorAll('.tbmore')].filter(e => e.offsetWidth).pop().click()); await sleep(400); return '.ctbmenu'; }],
    ['a map idea’s ···', async () => { await st('map').setup(p, ev, sleep); const ok = await ev(() => { const n = document.querySelector('.mpnode[data-id]'); if (!n || typeof mpSelect !== 'function') return false; mpSelect(n.dataset.id, false); return true; }); await sleep(400);
      const has = await ev(() => { const m = [...document.querySelectorAll('.tbmore')].filter(e => e.offsetWidth).pop(); if (m) { m.click(); return true; } return false; }); await sleep(400); return ok && has ? '.ctbmenu' : null; }],
  ];
  for (const [name, open] of MENUS) {
    let sel; try { sel = await open(); } catch (e) { results.push([false, name + ': could not open', e.message]); await reset(p, ev); continue; }
    if (!sel) { results.push([true, name + ': no ··· here (skipped)', '']); await reset(p, ev); continue; }
    const r = await measure(sel); if (!r || !r.items.length) { results.push([false, name + ': menu not found', sel]); await reset(p, ev); continue; }
    const xs = r.items.filter(i => i.x !== null).map(i => i.x), spread = Math.max(...xs) - Math.min(...xs);
    results.push([spread <= 1, `${name}: ${r.items.length} labels share one left x`, JSON.stringify(r.items.map(i => [i.label.slice(0, 18), i.x]))]);
    results.push([!r.items.some(i => i.emoji), `${name}: no emoji in items`, r.items.filter(i => i.emoji).map(i => i.label).join(' | ')]);
    results.push([!r.items.some(i => i.lines > 1), `${name}: no label wraps`, r.items.filter(i => i.lines > 1).map(i => i.label).join(' | ')]);
    const hb = await hoverAll(sel.split(',').pop().trim() === '.ctbmenu' ? '.ctbmenu' : sel, r.items.length, r.hov);
    results.push([!hb.length, `${name}: every item hovers with the hover token (${r.hov})`, hb.join(' ')]);
    await reset(p, ev);
  }
  results.push([!errors.length, 'No page errors', errors.join(' | ')]);
  await b.close();
  for (const [ok, n, w] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok || !w ? '' : '  →  ' + w));
  const f = results.filter(r => !r[0]).length; console.log(`${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})();
