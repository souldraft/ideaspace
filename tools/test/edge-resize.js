// #164: drag the sides of the selected card to resize it, also while typing. Usage: node test/edge-resize.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 15000 }); await sleep(500);
  const check = async (name, fn) => { const n = errors.length; try { await fn(); results.push([errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const need = (ok, v) => { if (!ok) throw new Error(JSON.stringify(v)); };
  const ids = await p.evaluate(async () => {
    const bd = makeCard('board', cur, { title: 'Edges' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    const text = Array.from({ length: 60 }, (_, i) => `Line ${i} of a long note with enough words in it to wrap when the card is narrow`).join('\n');
    const o = { note: makeCard('note', cur, { x: 300, y: 60, w: 320, text }).id, frame: makeCard('frame', cur, { x: 900, y: 80, w: 300, h: 200, title: 'Slide' }).id, lock: makeCard('note', cur, { x: 900, y: 420, w: 240, text: 'Locked', locked: true }).id };
    save(); render(); return o; });
  await sleep(400);
  const at = id => p.evaluate(i => { const r = document.querySelector(`#canvas .card[data-id="${i}"]`).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, x: S.cards[i].x, w: S.cards[i].w, h: S.cards[i].h, tall: r.height }; }, id);
  const pull = async (x, y, dx, dy = 0) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up(); await sleep(150); };
  await check('While typing in a tall note, the middle of its right side makes it wider; the text wraps again and the caret stays', async () => {
    const a = await at(ids.note); await p.mouse.click(a.l + 100, 400); await sleep(200); await p.mouse.click(a.l + 100, 400); await sleep(300);
    const typing = () => p.evaluate(i => { const e = document.activeElement; return e.tagName === 'TEXTAREA' && e.closest('.card').dataset.id === i ? e.selectionStart : null; }, ids.note);
    const c0 = await typing(), a1 = await at(ids.note); await pull(a1.r + 2, 500, 200); const z = await at(ids.note), c1 = await typing();
    need(a1.b > 860 && c0 !== null && c1 === c0 && z.w === a1.w + 200 && z.x === a1.x && z.tall < a1.tall, { a1, z, c0, c1 });
    const cut = await p.evaluate(i => [...document.querySelectorAll(`#canvas .card[data-id="${i}"] textarea`)].some(t => t.scrollHeight > t.clientHeight + 2), ids.note); need(!cut, 'text cut off'); });
  await check('The left side moves only the left side; it stops at the smallest width', async () => {
    const a = await at(ids.note); await pull(a.l - 2, 500, -80); const z = await at(ids.note); need(z.x === a.x - 80 && z.w === a.w + 80 && Math.abs(z.r - a.r) < 1, { a, z });
    await pull(z.l - 2, 500, 900); const m = await at(ids.note); need(m.w === 160 && Math.abs(m.r - a.r) < 1, m); });
  await check('One undo takes one resize back', async () => {
    await p.evaluate(() => document.activeElement.blur()); await sleep(700); const a = await at(ids.note); await pull(a.r + 2, 500, 120); await sleep(700); const m = await at(ids.note);
    await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(400); const z = await at(ids.note); need(m.w === a.w + 120 && z.w === a.w && z.x === a.x, { a, m, z }); });
  await check('Zoomed out, the side follows the pointer exactly and is as easy to grab', async () => {
    await p.evaluate(i => { setZoom(.6); $('#wrap').scrollTo(0, 0); select(null); select(i); }, ids.note); await sleep(500);
    const a = await at(ids.note); await pull(a.r + 6, 300, 60); const z = await at(ids.note); need(Math.abs(z.r - a.r - 60) < 2 && z.w === a.w + 100, { a, z }); await p.evaluate(() => { setZoom(1); $('#wrap').scrollTo(0, 0); }); await sleep(400); });
  await check('A slide frame: bottom side changes only the height, right side only the width', async () => {
    await p.evaluate(i => select(i), ids.frame); await sleep(300); let a = await at(ids.frame); await pull((a.l + a.r) / 2, a.b + 2, 30, 60); let z = await at(ids.frame); need(z.h === a.h + 60 && z.w === a.w, { a, z });
    a = z; await pull(a.r + 2, a.t + 60, 50, 40); z = await at(ids.frame); need(z.w === a.w + 50 && z.h === a.h, { a, z }); });
  await check('A click on a side changes nothing; the sides are only on the selected card, never on a locked one', async () => {
    const a = await at(ids.frame); await p.mouse.click(a.r + 2, a.t + 80); const z = await at(ids.frame); need(z.w === a.w && z.h === a.h, z);
    const n = await p.evaluate(() => [...document.querySelectorAll('.rze')].map(e => e.parentNode.dataset.id)); need(n.length === 3 && n.every(x => x === ids_f(n)), n); function ids_f() { return ids.frame; }
    await p.evaluate(i => select(i), ids.lock); const k = await p.evaluate(() => document.querySelectorAll('.rze').length); need(k === 0, k); });
  await check('While resizing, the trash does not light up as if the card could be dropped there', async () => {
    await p.evaluate(i => select(i), ids.note); await sleep(300); const a = await at(ids.note); await p.mouse.move(a.r + 2, 500); await p.mouse.down(); await p.mouse.move(a.r + 40, 500);
    const v = await p.evaluate(() => [document.querySelector('#tools').classList.contains('carddrag'), !!document.querySelector('.dragcover')]); await p.mouse.up(); const left = await p.evaluate(() => document.querySelectorAll('.dragcover').length);
    need(!v[0] && v[1] && left === 0, { v, left }); });
  await check('With a finger: a tap on the note, then its side can be dragged, and the page does not scroll instead', async () => {
    await sleep(900); await p.setViewport({ width: 1100, height: 800, hasTouch: true }); await p.waitForFunction(i => typeof S !== 'undefined' && S && S.cards && S.cards[i], {}, ids.note); await sleep(700);
    await p.evaluate(i => { if (cur !== S.cards[i].board) openBoard(S.cards[i].board); }, ids.note); await sleep(500); await p.evaluate(i => { S.cards[i].x = 300; S.cards[i].w = 320; save(); render(); $('#wrap').scrollTo(0, 0); }, ids.note); await sleep(300);
    let a = await at(ids.note); await p.touchscreen.tap(a.l + 100, 300); await sleep(400); a = await at(ids.note); const s0 = await p.evaluate(() => $('#wrap').scrollLeft);
    const c = await p.createCDPSession(), T = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 450 }] });
    await T('touchStart', a.r - 6); for (let i = 1; i < 11; i++) { await T('touchMove', a.r - 6 + i * 10); await sleep(16); } await T('touchEnd'); await sleep(300);
    const z = await at(ids.note); need(z.w === a.w + 100 && s0 === await p.evaluate(() => $('#wrap').scrollLeft), { a, z, coarse: await p.evaluate(() => matchMedia('(pointer:coarse)').matches) }); });
  for (const [ok, n, m] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + m));
  const bad = results.filter(r => !r[0]).length; console.log(`\n${results.length - bad} passed, ${bad} failed.`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
