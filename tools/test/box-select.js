// #23: dragging on empty Board canvas draws a selection box (blue window left to right: cards wholly inside; green
// crossing right to left: cards it touches) and never selects page text; Space + drag and middle-button drag move the board; card dragging and the Draw tool still work.
// Usage: node test/box-select.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  // A fresh board with three notes in a row, scrolled to the top-left.
  await p.evaluate(() => { const bd = makeCard('board', cur, { x: 2000, y: 2000, title: 'Box test' }); save(); openBoard(bd.id); }); await sleep(600);
  const ids = await p.evaluate(() => {
    const a = makeCard('note', cur, { x: 200, y: 200, w: 200, text: 'Alpha words here' }), c = makeCard('note', cur, { x: 460, y: 200, w: 200, text: 'Beta words here' }), d = makeCard('note', cur, { x: 720, y: 200, w: 200, text: 'Gamma words here' });
    save(); render(); select(null); setMsel([]); $('#wrap').scrollTo(0, 0); return { a: a.id, b: c.id, c: d.id }; });
  await sleep(500);
  const at = (x, y) => p.evaluate((x, y) => { const w = $('#wrap').getBoundingClientRect(), c = canvas().getBoundingClientRect(); return { x: c.left + x * zoom - 0, y: c.top + y * zoom }; }, x, y);
  const rect = id => p.evaluate(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, id);
  const drag = async (x0, y0, x1, y1, opt = {}) => { await p.mouse.move(x0, y0); await p.mouse.down(opt); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 5 }); await p.mouse.move(x1, y1, { steps: 5 }); await sleep(50); const mid = await p.evaluate(() => ({ box: !!document.querySelector('.selbox'), sel: String(getSelection()) })); await p.mouse.up(opt); await sleep(150); return mid; };
  const state = () => p.evaluate(() => ({ msel: [...msel].sort(), sel: String(getSelection()), selected }));
  const reset = () => p.evaluate(() => { getSelection().removeAllRanges(); setMsel([]); select(null); });

  await check('A blue box dragged left to right picks the card wholly inside it, not the one it only touches; no page text gets selected', async () => {
    await reset(); const A = await rect(ids.a), B = await rect(ids.b);
    const mid = await drag(A.l - 30, A.t - 30, B.l + 40, A.b + 30); const s = await state();
    if (!(mid.box && !mid.sel && !s.sel && (s.msel.length ? s.msel.length === 1 && s.msel[0] === ids.a : s.selected === ids.a))) throw new Error(JSON.stringify({ mid, s })); return true; });
  await check('A box dragged right to left that touches cards selects them too', async () => {
    await reset(); const B = await rect(ids.b), C = await rect(ids.c);
    await drag(C.l + 30, C.b + 40, B.r - 30, B.b - 10); const s = await state();
    if (!(s.msel.length === 2 && s.msel.includes(ids.b) && s.msel.includes(ids.c) && !s.sel)) throw new Error(JSON.stringify(s)); return true; });
  await check('A green box dragged right to left from the window edge across all the card text picks all three and selects no text', async () => {
    await reset(); const A = await rect(ids.a), C = await rect(ids.c);
    const mid = await drag(1295, A.t + 30, A.l - 60, A.t + 20); const s = await state(); // right to left: a green crossing box
    if (mid.sel || s.sel || s.msel.length !== 3) throw new Error(JSON.stringify({ mid, s })); return true; });
  await check('Zoomed out to 25%: a drag in the empty area beyond the board still draws a box and selects no text', async () => {
    await reset(); await p.evaluate(() => { setZoom(0.25); $('#wrap').scrollTo(0, 0); }); await sleep(400);
    const w = await p.evaluate(() => { const r = $('#wrap').getBoundingClientRect(); return { r: r.right, b: r.bottom }; });
    const mid = await drag(w.r - 300, w.b - 200, w.r - 120, w.b - 80); const s = await state();
    await p.evaluate(() => { setZoom(1); $('#wrap').scrollTo(0, 0); }); await sleep(300);
    if (!(mid.box && !mid.sel && !s.sel)) throw new Error(JSON.stringify({ mid, s })); return true; });
  await check('Space + drag moves the board (no box, no text selection) and the cards stay where they were', async () => {
    await reset(); await p.evaluate(() => $('#wrap').scrollTo(0, 0)); await sleep(200);
    const before = await p.evaluate(() => [$('#wrap').scrollLeft, $('#wrap').scrollTop, S.cards[Object.keys(S.cards).find(k => S.cards[k].board === cur)].x]);
    await p.keyboard.down('Space'); const mid = await drag(700, 500, 550, 380); await p.keyboard.up('Space');
    const after = await p.evaluate(() => [$('#wrap').scrollLeft, $('#wrap').scrollTop, S.cards[Object.keys(S.cards).find(k => S.cards[k].board === cur)].x]);
    if (!(!mid.box && !mid.sel && after[0] > before[0] + 100 && after[1] > before[1] + 80 && after[2] === before[2])) throw new Error(JSON.stringify({ mid, before, after })); return true; });
  await check('Middle-button drag moves the board, starting on empty space or on a card', async () => {
    await reset(); await p.evaluate(() => $('#wrap').scrollTo(0, 0)); await sleep(200);
    const b0 = await p.evaluate(() => [$('#wrap').scrollLeft, $('#wrap').scrollTop]);
    await drag(700, 500, 600, 420, { button: 'middle' });
    const b1 = await p.evaluate(() => [$('#wrap').scrollLeft, $('#wrap').scrollTop]);
    await p.evaluate(() => $('#wrap').scrollTo(0, 0)); await sleep(200); const A = await rect(ids.a); const x0 = await p.evaluate(id => S.cards[id].x, ids.a);
    await p.evaluate(() => $('#wrap').scrollTo(0, 0)); await sleep(200); const A2 = await rect(ids.a);
    const s0 = await p.evaluate(() => [$('#wrap').scrollLeft, $('#wrap').scrollTop]);
    await drag(A2.l + 60, A2.t + 20, A2.l - 40, A2.t - 60, { button: 'middle' });
    const s1 = await p.evaluate(() => [$('#wrap').scrollLeft, $('#wrap').scrollTop]); const x1 = await p.evaluate(id => S.cards[id].x, ids.a);
    await p.evaluate(() => $('#wrap').scrollTo(0, 0)); await sleep(200);
    if (!(b1[0] >= b0[0] + 90 && b1[1] >= b0[1] + 70 && s1[0] >= s0[0] + 90 && x1 === x0)) throw new Error(JSON.stringify({ b0, b1, s0, s1, x0, x1 })); return true; });
  await check('Dragging a card still moves it (and selects no text)', async () => {
    await reset(); await sleep(100); const A = await rect(ids.a); const x0 = await p.evaluate(id => S.cards[id].x, ids.a);
    await p.mouse.move(A.l + 30, A.t + 6); await p.mouse.down(); await p.mouse.move(A.l + 130, A.t + 106, { steps: 8 }); await p.mouse.up(); await sleep(200);
    const r = await p.evaluate(id => ({ x: S.cards[id].x, sel: String(getSelection()) }), ids.a);
    await p.evaluate((id, x) => { S.cards[id].x = x; S.cards[id].y = 200; save(); render(); }, ids.a, x0);
    if (!(r.x > x0 + 60 && !r.sel)) throw new Error(JSON.stringify({ x0, r })); return true; });
  await check('The Draw tool still draws a stroke instead of a box', async () => {
    await reset(); const n0 = await p.evaluate(() => children(cur).length);
    await p.evaluate(() => setMode('pen')); await sleep(100);
    const mid = await drag(400, 600, 600, 700); await p.evaluate(() => setMode('select')); await sleep(200);
    const n1 = await p.evaluate(() => children(cur).length);
    if (!(n1 === n0 + 1 && !mid.box)) throw new Error(JSON.stringify({ n0, n1, mid })); return true; });

  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
