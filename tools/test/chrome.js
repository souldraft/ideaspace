// #91: slim card toolbar — one row, at most 6 controls and 40 px tall for a note; every button and colour dot is at
// least 24×24; ··· holds Move to, Lock, Duplicate and ends with Delete; nothing in the bar is ember when on.
// Usage: node test/chrome.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => {
    const bd = makeCard('board', firstSpace(), { title: 'Chrome', x: 100, y: 100 }); openBoard(bd.id);
    const n = makeCard('note', bd.id, { x: 200, y: 260, text: 'Slim bar' }), l = makeCard('link', bd.id, { x: 600, y: 260, url: 'https://example.com/', title: 'Example' }), sh = makeCard('shape', bd.id, { x: 200, y: 560, kind: 'rect', h: 100, text: 'Box' });
    await saveNow(); render(); return { note: n.id, link: l.id, shape: sh.id };
  });
  await sleep(500);
  const bar = () => ev(() => { const t = document.querySelector('#canvas .card.sel > .ctb'); if (!t) return null; const r = t.getBoundingClientRect();
    const kids = [...t.children].filter(e => !e.classList.contains('tsep') && e.getClientRects().length && getComputedStyle(e).display !== 'none');
    return { h: Math.round(r.height), n: kids.length, labels: kids.map(e => e.getAttribute('aria-label') || e.textContent.trim()) }; });
  const tiny = sel => ev(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute('aria-label') || e.title || e.textContent.trim(), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 24 || x[2] < 24), sel);

  await check('Select a note: one bar, at most 6 controls, 40 px tall or less (colour, Aa, align, ···)', async () => {
    await ev(id => select(id), ids.note); await sleep(300); const st = await bar();
    if (!(st && st.n <= 6 && st.h <= 40 && st.labels.includes('More actions') && st.labels.includes('Colour'))) throw new Error(JSON.stringify(st)); return true; });

  await check('Every button in the bar and every colour dot in its colour popover is at least 24×24 px', async () => {
    const a = await tiny('#canvas .card.sel > .ctb button');
    await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbcol').click()); await sleep(300);
    const dots = await ev(() => document.querySelectorAll('.ctbpop button.dot').length), c2 = await tiny('.ctbpop button');
    await p.keyboard.press('Escape'); await sleep(200);
    if (!(a.length === 0 && c2.length === 0 && dots === 8)) throw new Error(JSON.stringify({ a, c2, dots })); return true; });

  await check('Picking a colour in the popover colours the note and closes the popover', async () => {
    await ev(id => select(id), ids.note); await sleep(200);
    await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbcol').click()); await sleep(250);
    await ev(() => [...document.querySelectorAll('.ctbpop button.dot')].find(d => d.title === 'Sage').click()); await sleep(300);
    const st = await ev(id => ({ color: S.cards[id].color, open: !!document.querySelector('.ctbpop') }), ids.note);
    if (!(st.color === 'green' && !st.open)) throw new Error(JSON.stringify(st)); return true; });

  await check('··· has Move to, Lock, Duplicate, Copy link, the layers and Opacity, and Delete is the last item', async () => {
    await ev(id => select(id), ids.note); await sleep(200);
    await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbmore').click()); await sleep(300);
    const st = await ev(() => { const m = document.querySelector('.ctbmenu'); if (!m) return null; const items = [...m.querySelectorAll('.mitem, .mrow')].map(e => e.textContent.trim()); return { items, last: items[items.length - 1] }; });
    await p.keyboard.press('Escape'); await sleep(200);
    const need = ['Move to', 'Lock', 'Duplicate', 'Copy link', 'Bring to front', 'Send to back', 'Opacity'];
    if (!(st && st.last === 'Delete' && need.every(n => st.items.some(i => i.startsWith(n))))) throw new Error(JSON.stringify(st)); return true; });

  await check('··· → Lock locks the card; ··· → Delete deletes it (with Undo)', async () => {
    await ev(id => select(id), ids.note); await sleep(200);
    await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbmore').click()); await sleep(250);
    await ev(() => [...document.querySelectorAll('.ctbmenu .mitem')].find(x => x.textContent.trim() === 'Lock').click()); await sleep(300);
    const locked = await ev(id => S.cards[id].locked, ids.note); await ev(id => { S.cards[id].locked = false; save(); rerender(id); select(id); }, ids.note); await sleep(250);
    await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbmore').click()); await sleep(250);
    await ev(() => [...document.querySelectorAll('.ctbmenu .mitem')].pop().click()); await sleep(400);
    const gone = await ev(id => !alive(S.cards[id]) || !document.querySelector(`#canvas .card[data-id="${id}"]`), ids.note);
    await ev(() => undo()); await sleep(500); const back = await ev(id => !!document.querySelector(`#canvas .card[data-id="${id}"]`), ids.note);
    if (!(locked && gone && back)) throw new Error(JSON.stringify({ locked, gone, back })); return true; });

  await check('Nothing in a bar is ember when on (shape with Bold on, link, note)', async () => {
    const out = [];
    for (const id of [ids.shape, ids.link, ids.note]) {
      await ev(id => { if (S.cards[id].type === 'shape') { S.cards[id].bold = true; save(); rerender(id); } select(id); }, id); await sleep(250);
      out.push(...await ev(() => [...document.querySelectorAll('#canvas .card.sel > .ctb *')].map(e => getComputedStyle(e).backgroundColor).filter(c => /rgb\(241, 90, 36|rgba\(241, 90, 36/.test(c))));
    }
    const bars = [];
    for (const id of [ids.shape, ids.link]) { await ev(id => select(id), id); await sleep(200); bars.push(await bar()); }
    if (out.length || bars.some(x => !x || x.h > 40)) throw new Error(JSON.stringify({ out, bars })); return true; });

  await check('While typing in a note, only its text controls show (Aa, align, Done)', async () => {
    await ev(id => { select(id); focusCard(id); }, ids.note); await sleep(300);
    const st = await bar();
    await ev(() => document.activeElement && document.activeElement.blur()); await sleep(200);
    if (!(st && st.labels.includes('Text style') && st.labels.some(l => /^Align/.test(l)) && !st.labels.includes('More actions'))) throw new Error(JSON.stringify(st)); return true; });

  /* ---------- #92: compact Text style popover ---------- */
  const openSt = async () => { await ev(id => { closeStyle(); select(id); }, ids.note); await sleep(250); await p.click('#canvas .card.sel > .ctb .tbstyle'); await sleep(400); };
  await check('#92 Aa opens a Text style popover 220 px or smaller, hanging from the button; no Opacity, Layers or Delete in it', async () => {
    await openSt();
    const st = await ev(() => { const s = $('#stylePanel'); if (!s) return null; const r = s.getBoundingClientRect(), a = document.querySelector('#canvas .card.sel > .ctb .tbstyle').getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), head: s.querySelector('.shead b').textContent, near: Math.abs(r.left - a.left) < 40 && (r.top >= a.bottom - 1 || r.bottom <= a.top + 1), txt: s.textContent, more: !!s.querySelector('.stmore[aria-label="More options"]') }; });
    if (!(st && st.w <= 220 && st.h <= 220 && st.head === 'Text style' && st.near && !/Opacity|Layers|Delete/.test(st.txt) && st.more)) throw new Error(JSON.stringify(st)); return true; });
  await check('#92 Opening it does not move or resize the board', async () => {
    await ev(() => closeStyle()); await sleep(200);
    const box = () => ev(() => { const r = $('#canvas').getBoundingClientRect(), m = $('#main').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, m.x, m.y, m.width, m.height].map(Math.round).join(','); });
    const before = await box(); await openSt(); const after = await box();
    if (before !== after) throw new Error(before + ' → ' + after); return true; });
  await check('#92 The four font buttons have four different labels and four different fonts', async () => {
    const f = await ev(() => [...document.querySelectorAll('#stylePanel .sts')][0].querySelectorAll('.pbtn')).then(() => ev(() => [...[...document.querySelectorAll('#stylePanel .sts')][0].querySelectorAll('.pbtn')].map(b => [b.getAttribute('aria-label'), getComputedStyle(b.querySelector('.ff')).fontFamily])));
    if (!(f.length === 4 && new Set(f.map(x => x[0])).size === 4 && new Set(f.map(x => x[1])).size === 4)) throw new Error(JSON.stringify(f)); return true; });
  await check('#92 Escape closes it; an outside click closes it; More options shows the full panel', async () => {
    await p.keyboard.press('Escape'); await sleep(250); const esc = await ev(() => !$('#stylePanel'));
    await openSt(); await p.mouse.click(1200, 800); await sleep(250); const out = await ev(() => !$('#stylePanel'));
    await openSt(); await ev(() => $('#stylePanel .stmore').click()); await sleep(250); const full = await ev(() => /Opacity/.test($('#stylePanel').textContent) && /Layers/.test($('#stylePanel').textContent));
    await ev(() => closeStyle()); if (!(esc && out && full)) throw new Error(JSON.stringify({ esc, out, full })); return true; });
  await check('#92 With reduced motion it appears with no animation', async () => {
    await ev(() => setMotionPref('reduce')); await sleep(100); await openSt();
    const an = await ev(() => { const cs = getComputedStyle($('#stylePanel')); return [cs.animationName, cs.transitionProperty, cs.transitionDuration]; });
    await ev(() => { closeStyle(); setMotionPref('device'); });
    if (!(an[0] === 'none' && (!/transform/.test(an[1]) || /^0s/.test(an[2])))) throw new Error(JSON.stringify(an)); return true; });
  /* ---------- #93: the connector and multi-select bars ---------- */
  const slim = sel => ev(sel => { const t = document.querySelector(sel); if (!t) return null; const r = t.getBoundingClientRect();
    const kids = [...t.children].filter(e => !e.classList.contains('tsep') && e.tagName !== 'B' && e.getClientRects().length && getComputedStyle(e).display !== 'none');
    const small = [...t.querySelectorAll('button')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()).filter(r => r.width < 24 || r.height < 24).length;
    const ember = [...t.querySelectorAll('*')].map(e => getComputedStyle(e).backgroundColor).filter(c => /241, 90, 36/.test(c)).length;
    return { h: Math.round(r.height), n: kids.length, small, ember }; }, sel);
  const moreLast = async sel => { await ev(sel => document.querySelector(sel + ' .tbmore').click(), sel); await sleep(250);
    const r = await ev(() => { const m = document.querySelector('.ctbmenu'); if (!m) return null; const it = [...m.querySelectorAll('.mitem')]; return { last: it.length && it[it.length - 1].textContent.trim(), danger: it.length && it[it.length - 1].classList.contains('danger') }; });
    await ev(() => { const m = document.querySelector('.ctbmenu'); if (m) (m.closest('.pop') || m).remove(); }); return r; };
  await check('#93 Connector bar: 40 px or less, at most 6 controls, targets 24 px+, no ember; ··· ends with Delete line', async () => {
    const kid = await ev(ids => { const k = addConn(ids.note, ids.link); save(); drawConns(); selectConn(k); return k; }, ids); await sleep(300);
    const st = await slim('#canvas .ctb.free'), m = await moreLast('#canvas .ctb.free');
    if (!(st && st.h <= 40 && st.n <= 6 && !st.small && !st.ember && m && m.last === 'Delete line' && m.danger)) throw new Error(JSON.stringify({ st, m })); return true; });
  await check('#93 Connector: the arrow, line and colour popovers change the line', async () => {
    const kid = await ev(() => selConn);
    await ev(() => document.querySelector('#canvas .ctb.free button[aria-label="Line style"]').click()); await sleep(200);
    await ev(() => document.querySelector('.ctbpop button[aria-label="Dashed"]').click()); await sleep(200);
    await ev(() => document.querySelector('#canvas .ctb.free button[aria-label^="Arrow"]').click()); await sleep(200);
    await ev(() => document.querySelector('.ctbpop button[aria-label="Arrows both ways"]').click()); await sleep(200);
    const k = await ev(id => ({ dash: S.conns[id].dash, head: S.conns[id].head }), kid); await ev(() => selectConn(null));
    if (!(k.dash === true && k.head === 'both')) throw new Error(JSON.stringify(k)); return true; });
  await check('#93 Multi-select bar: 40 px or less, at most 6 controls, targets 24 px+, no ember; ··· ends with Delete', async () => {
    await ev(ids => { select(null); setMsel([ids.note, ids.link]); }, ids); await sleep(300);
    const st = await slim('#mselbar'), m = await moreLast('#mselbar');
    await ev(() => setMsel([]));
    if (!(st && st.h <= 40 && st.n <= 6 && !st.small && !st.ember && m && m.last === 'Delete' && m.danger)) throw new Error(JSON.stringify({ st, m })); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
