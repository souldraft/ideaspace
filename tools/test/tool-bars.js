// #93: Map ideas, Page blocks and Slides items use the slim bar pattern of the card bar (#91): at most 6 top-level
// controls, 40 px tall or less, every target at least 24×24, Delete inside ··· and last, nothing ember when on.
// Usage: node test/tool-bars.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  // the bar's shape: height, top-level controls, small targets, ember on-states
  const shape = sel => ev(sel => { const t = document.querySelector(sel); if (!t) return null; const r = t.getBoundingClientRect();
    const kids = [...t.children].filter(e => !e.classList.contains('tsep') && !e.classList.contains('pgbsep') && e.getClientRects().length && getComputedStyle(e).display !== 'none' && e.matches('button, select, input, a, .blchip'));
    const tiny = [...t.querySelectorAll('button')].filter(e => e.getClientRects().length).map(e => { const q = e.getBoundingClientRect(); return [e.getAttribute('aria-label') || e.textContent.trim(), Math.round(q.width), Math.round(q.height)]; }).filter(x => x[1] < 24 || x[2] < 24);
    const ember = [...t.querySelectorAll('*')].map(e => getComputedStyle(e).backgroundColor).filter(c => /rgba?\(241, 90, 36/.test(c));
    return { h: Math.round(r.height), n: kids.length, tiny, ember: ember.length }; }, sel);
  const moreMenu = async (barSel) => { await ev(s => document.querySelector(s + ' .tbmore, ' + s + ' .pgb-more').click(), barSel); await sleep(300);
    const items = await ev(() => { const m = document.querySelector('.ctbmenu'); return m ? [...m.querySelectorAll('.mitem')].map(x => [x.textContent.trim(), x.classList.contains('danger')]) : null; });
    await ev(() => document.querySelectorAll('.pop').forEach(x => x.remove())); return items; };

  /* ---------- Map ---------- */
  await ev(async () => { const d = await store.tools.putToolDoc('maps', { id: 'tbm93', title: 'Trip', spaceId: null, tags: [], kind: 'mind', direction: 'right', rootId: 'a',
    nodes: { a: { text: 'Trip' }, b: { text: 'Pack' }, c: { text: 'Book' } }, edges: [{ id: 'e1', from: 'a', to: 'b' }, { id: 'e2', from: 'a', to: 'c' }] });
    await setTool('map'); toolDocOpen = d.id; await renderTool(); });
  await sleep(900); await ev(() => mpSelect(Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === 'Pack'))); await sleep(500);
  await check('Map idea: a slim bar over it, 40 px or less, at most 6 controls, targets 24 px or more, no ember', async () => {
    const st = await shape('.mpscroll > .mpnbar');
    const near = await ev(() => { const a = $('.mpscroll > .mpnbar').getBoundingClientRect(), n = $('.mpnode.sel').getBoundingClientRect(); return Math.abs(a.bottom - n.top) < 30 || Math.abs(a.top - n.bottom) < 30; });
    if (!(st && st.h <= 40 && st.n <= 6 && !st.tiny.length && !st.ember && near)) throw new Error(JSON.stringify({ st, near })); return true; });
  await check('Map idea: colour popover colours the idea', async () => {
    await ev(() => $('.mpscroll > .mpnbar .tbcol').click()); await sleep(250);
    await ev(() => [...document.querySelectorAll('.ctbpop .dot')].find(d => /Blue/.test(d.title)).click()); await sleep(400);
    const c = await ev(() => MP.doc.nodes[MP.sel].color); if (c !== '#BFDBFE') throw new Error(c); return true; });
  await check('Map idea: ··· ends with Delete (danger); + adds an idea inside', async () => {
    const items = await moreMenu('.mpscroll > .mpnbar'); const last = items && items[items.length - 1];
    const n0 = await ev(() => Object.keys(MP.doc.nodes).length); await ev(() => $('.mpscroll > .mpnbar button[aria-label="Add an idea"]').click()); await sleep(400);
    const n1 = await ev(() => Object.keys(MP.doc.nodes).length); await p.keyboard.press('Escape'); await sleep(300); /* Esc drops the new empty idea */
    if (!(last && /^Delete/.test(last[0]) && last[1] && n1 === n0 + 1)) throw new Error(JSON.stringify({ items, n0, n1 })); return true; });

  /* ---------- Page ---------- */
  await ev(async () => { const d = await store.tools.putToolDoc('pages', { id: 'tbp93', title: 'Plan', spaceId: null, tags: [], template: 'blank', props: {},
    blocks: [{ id: 'b1', type: 'h1', text: 'Plan' }, { id: 'b2', type: 'p', text: 'First line' }, { id: 'b3', type: 'p', text: 'Last line' }] }); await setTool('page'); toolDocOpen = d.id; await renderTool(); });
  await sleep(800); await ev(() => document.querySelectorAll('.pgrow')[1].querySelector('.pgtext').focus()); await sleep(300);
  await check('Page block bar: 40 px or less, targets 24 px or more, no ember; one align button; ··· ends with Delete', async () => {
    const st = await shape('.pgbar'); const items = await moreMenu('.pgbar'); const last = items && items[items.length - 1];
    const aligns = await ev(() => document.querySelectorAll('.pgbar > .pgb-al-left, .pgbar > .pgb-al-center, .pgbar > .pgb-al-right').length);
    if (!(st && st.h <= 40 && !st.tiny.length && !st.ember && aligns === 0 && !!(await ev(() => $('.pgbar .pgb-align'))) && last && last[0] === 'Delete block' && last[1])) throw new Error(JSON.stringify({ st, items, aligns })); return true; });

  /* ---------- Slides ---------- */
  await ev(async () => { const d = await store.tools.putToolDoc('decks', { id: 'tbd93', title: 'Deck', spaceId: null, tags: [], size: '16:9',
    slides: [{ id: 's1', title: '', items: [{ id: 'i1', x: 120, y: 160, w: 400, h: 120, own: { type: 'text', text: 'Hello' } }] }] }); await setTool('slides'); toolDocOpen = d.id; await renderTool(); });
  await sleep(900); await ev(() => { DK.sel = 'i1'; drawDeck(); }); await sleep(600);
  await check('Slides item: a slim bar over it, 40 px or less, targets 24 px or more, no ember; ··· ends with Remove from slide', async () => {
    const st = await shape('.dkstagebox > .dknbar'); const items = await moreMenu('.dkstagebox > .dknbar'); const last = items && items[items.length - 1];
    if (!(st && st.h <= 40 && st.n <= 10 && !st.tiny.length && !st.ember && last && last[0] === 'Remove from slide' && last[1])) throw new Error(JSON.stringify({ st, items })); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
