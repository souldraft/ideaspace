// New cards land in free space: near the view centre (rail, keys), at the spot you right-clicked (Add menu), next to
// the card for a connected note (Tab / +), and never on top of another card. Usage: node test/placement.js [appUrl]
const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const APP = process.argv[2] || 'http://localhost:8765/app/', results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1280, height: 820 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const overlaps = () => p.evaluate(() => { const rs = children(cur).filter(c => !['frame', 'draw'].includes(c.type)).map(c => [c.id, rectOf(c.id)]).filter(x => x[1]); const out = []; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i][1], b = rs[j][1]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push(rs[i][0] + '/' + rs[j][0]); } return out; });
  const base = (await overlaps()).length;
  const viewCentreDist = () => p.evaluate(() => { const r = rectOf(selected), w = $('#wrap'), cx = (w.scrollLeft + w.clientWidth / 2) / zoom, cy = (w.scrollTop + w.clientHeight / 2) / zoom; return Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy); });
  await check('Right-click → Add → Note: the note is placed where you right-clicked (empty spot)', async () => {
    await p.evaluate(() => { const w = $('#wrap'); w.scrollLeft = 0; w.scrollTop = 0; });
    const spot = await p.evaluate(() => { // an empty spot, in screen coordinates
      const wr = $('#wrap').getBoundingClientRect();
      for (let y = wr.top + 120; y < wr.bottom - 260; y += 40) for (let x = wr.left + 120; x < wr.right - 420; x += 40) { const pt = canvasPos({ clientX: x, clientY: y }); if (freeNear(cur, pt.x, pt.y, 300, 220).x === Math.round(pt.x) && freeNear(cur, pt.x, pt.y, 300, 220).y === Math.round(pt.y)) return { x, y }; }
      return null; });
    if (!spot) throw new Error('no empty spot');
    await p.mouse.click(spot.x, spot.y, { button: 'right' }); await sleep(300);
    await p.evaluate(() => document.querySelector('.fmi[data-kind=note]').click()); await sleep(400);
    const r = await p.evaluate(() => document.querySelector(`.card[data-id="${selected}"]`).getBoundingClientRect().toJSON());
    return Math.abs(r.left - spot.x) <= 2 && Math.abs(r.top - spot.y) <= 2; });
  await check('Key N three times: each new note is in free space, none on top of another card, all near the view centre', async () => {
    const d = [];
    for (let i = 0; i < 3; i++) { await p.mouse.click(1100, 700); await p.keyboard.press('Escape'); await p.keyboard.press('n'); await sleep(350); d.push(await viewCentreDist()); }
    const o = await overlaps(); if (o.length > base) throw new Error('overlaps ' + o.join(' ') + ' dist ' + d.map(Math.round));
    return d.every(x => x < 700); });
  await check('Rail: Note, To-do and Link (after the address box) also land in free space', async () => {
    for (const t of ['note', 'todo']) { await p.evaluate(t => { document.activeElement.blur(); const btn = document.querySelector(`#tools [data-tool="${t}"]`); btn.click(); }, t); await sleep(350); }
    await p.evaluate(() => { document.activeElement.blur(); document.querySelector('#tools [data-tool="link"]').click(); }); await sleep(300);
    await p.keyboard.type('example.org/page'); await p.keyboard.press('Enter'); await sleep(500);
    const o = await overlaps(); if (o.length > base) throw new Error(o.join(' ')); return true; });
  await check('Right-click on a crowded spot → Add → To-do: placed at the nearest free spot, not on top', async () => {
    const r0 = await p.evaluate(() => { const c = children(cur).find(k => k.type === 'todo') || children(cur)[0]; const el = document.querySelector(`.card[data-id="${c.id}"]`).getBoundingClientRect(); return { x: el.left + 30, y: el.top + 30 }; });
    await p.evaluate(at => openAddMenu(canvasPos({ clientX: at.x, clientY: at.y }), { clientX: at.x, clientY: at.y }), r0); await sleep(300);
    await p.evaluate(() => document.querySelector('.fmi[data-kind=todo]').click()); await sleep(400);
    const o = await overlaps(); const r = await p.evaluate(() => document.querySelector(`.card[data-id="${selected}"]`).getBoundingClientRect().toJSON());
    if (o.length > base) throw new Error(o.join(' '));
    return Math.hypot(r.left - r0.x, r.top - r0.y) < 600; });
  await check('Connected note (Tab, and + → Note) twice from the same card: both free, beside it, joined by lines', async () => {
    const src = await p.evaluate(() => { const c = makeCard('note', cur, { x: 900, y: 1200, text: 'Root idea' }); makeCard('note', cur, { x: 1270, y: 1200, text: 'In the way' }); save(); render(); return c.id; });
    await p.evaluate(id => { addChild(id); addChild(id); insertFrom(id, 'note'); }, src); await sleep(400);
    const o = await overlaps(); if (o.length > base) throw new Error(o.join(' '));
    return p.evaluate(id => Object.values(S.conns).filter(k => k.from === id).length === 3, src); });
  await check('Double-click on empty board: the note is placed there, in free space', async () => {
    await p.evaluate(() => { const w = $('#wrap'); w.scrollLeft = 0; w.scrollTop = 0; document.activeElement.blur(); select(null); }); await sleep(200);
    const at = await p.evaluate(() => { const wr = $('#wrap').getBoundingClientRect(); for (let y = wr.top + 100; y < wr.bottom - 200; y += 30) for (let x = wr.left + 120; x < wr.right - 400; x += 30) { const el = document.elementFromPoint(x, y); if (el && (el.id === 'canvas' || el.classList.contains('hint'))) return { x, y }; } return null; });
    await p.mouse.click(at.x, at.y, { count: 2 }); await sleep(400);
    const o = await overlaps(); if (o.length > base) throw new Error(o.join(' ')); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
