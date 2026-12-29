// #150: a redraw that you didn't cause (a preview, another tab) never freezes a drag, blinks pictures, drops the chosen card or moves the view.
// Usage: node test/smooth-redraw.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', sleep = ms => new Promise(r => setTimeout(r, ms)), results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.setViewport({ width: 1300, height: 860 });
  const prep = () => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); };
  const ready = async q => { await q.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 40000 }); };
  await p.evaluateOnNewDocument(prep); await p.goto(APP); await ready(p);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message.slice(0, 500)]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), want = (ok, why) => { if (!ok) throw new Error(JSON.stringify(why)); return true; };
  const I = await ev(async () => {
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 120; cv.getContext('2d').fillRect(0, 0, 200, 120);
    const bd = makeCard('board', firstSpace(), { title: 'Smooth' }).id; const l = makeCard('link', bd, { x: 60, y: 60, w: 280, url: 'https://example.com/drag', title: 'Dragged', pv: 1 }).id;
    const n = makeCard('note', bd, { x: 460, y: 60, text: 'Chosen' }).id, i = makeCard('image', bd, { x: 860, y: 60, w: 280, src: cv.toDataURL() }).id, far = makeCard('note', bd, { x: 460, y: 2400, text: 'Far away' }).id;
    await saveNow(); openBoard(bd); return { bd, l, n, i, far }; });
  await sleep(1200);
  const mid = id => ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 60, left: r.left }; }, id);

  await check('A preview that arrives while you drag the card: the card keeps following the pointer', async () => {
    const m = await ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + 6, y: r.top + 6, left: r.left }; }, I.l);
    await ev(() => { window.__real = getPreview; getPreview = () => new Promise(r => { window.__go = r; }); });
    await p.mouse.move(m.x, m.y); await p.mouse.down(); await p.mouse.move(m.x + 60, m.y + 40, { steps: 4 });
    await ev(id => { window.__p = fillPreview(S.cards[id]); }, I.l); await sleep(50); await ev(async () => { __go({ title: '', desc: 'Came while dragging' }); await __p; getPreview = __real; });
    await p.mouse.move(m.x + 160, m.y + 200, { steps: 6 }); await sleep(120); const during = await mid(I.l); await p.mouse.up(); await sleep(700); const after = await mid(I.l), t = await ev(id => document.querySelector(`.card[data-id="${id}"]`).textContent, I.l);
    return want(during.left > m.left + 120 && Math.abs(after.left - during.left) < 20 && /Came while dragging/.test(t), { from: m.left, during: during.left, after: after.left, t }); });
  await check('Pictures you have already seen don’t fade in again when the board is drawn', async () => { const r = await ev(id => { render(); const g = document.querySelector(`.card[data-id="${id}"] img.fadein`); return { op: getComputedStyle(g).opacity, ld: g.classList.contains('ld') }; }, I.i); return want(r.op === '1' && r.ld, r); });
  await check('A new picture still fades in', async () => { const r = await ev(id => { const cv = document.createElement('canvas'); cv.width = 90; cv.height = 90; const c = makeCard('image', cur, { x: 860, y: 400, src: cv.toDataURL() }); render(); const g = document.querySelector(`.card[data-id="${c.id}"] img.fadein`), ld = g.classList.contains('ld'); delete S.cards[c.id]; render(); return ld; }, I.i); return want(r === false, r); });
  const q = await b.newPage(); await q.evaluateOnNewDocument(prep); await q.goto(APP); await ready(q);
  const other = t => q.evaluate(async (bd, t) => { makeCard('note', bd, { x: 60, y: 700, text: t }); await saveNow(); }, I.bd, t);
  await check('Another tab saves something: it appears, and the card you chose stays chosen', async () => { await p.bringToFront(); await ev(id => { document.activeElement.blur(); select(id); }, I.n); await other('From the other tab'); await p.waitForFunction(() => Object.values(S.cards).some(c => c.text === 'From the other tab'), { timeout: 8000 }); await sleep(100); const r = await ev(() => ({ sel: selected, bar: !!document.querySelector('.card.sel .ctb') })); return want(r.sel === I.n && r.bar, r); });
  await check('It waits while the pointer is down, and comes right after', async () => { const has = () => ev(() => Object.values(S.cards).some(c => c.text === 'Second one')); await p.mouse.move(640, 500); await p.mouse.down(); await other('Second one'); await sleep(1200); const held = await has(); await p.mouse.up(); await p.waitForFunction(() => Object.values(S.cards).some(c => c.text === 'Second one'), { timeout: 5000 }); return want(!held, held); });
  await check('A release the page never saw doesn’t block anything', async () => { const r = await ev(() => { dispatchEvent(new PointerEvent('pointerdown', { buttons: 1 })); const a = pressing; dispatchEvent(new PointerEvent('pointermove', { buttons: 0 })); return [a, pressing]; }); return want(r[0] === true && r[1] === false, r); });
  await check('A link to a card goes to it, also when it is opened from inside the app; undo later doesn’t jump back', async () => {
    await ev(I => { location.hash = `b=${I.bd}&c=${I.far}`; }, I); await sleep(1500); const at = await ev(() => ({ y: $('#wrap').scrollTop, sel: selected })); want(at.sel === I.far && at.y > 800, at);
    await ev(async id => { select(null); checkpoint(); S.cards[id].text = 'Changed'; save(); await saveNow(); $('#wrap').scrollTop = 0; }, I.n); await sleep(500); const y0 = await ev(() => $('#wrap').scrollTop); await ev(() => undo()); await sleep(1000);
    const r = await ev(id => ({ y: $('#wrap').scrollTop, sel: selected, t: S.cards[id].text }), I.n); return want(r.t === 'Chosen' && Math.abs(r.y - y0) < 5 && r.sel !== I.far, { y0, r }); });
  await b.close(); for (const [ok, n, e] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok || !e ? '' : '  →  ' + e));
  const bad = results.filter(r => !r[0]).length; console.log(`\n${results.length - bad} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
