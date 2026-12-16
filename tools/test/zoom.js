// Zoom fix: the card's bar, "+" and handles keep their pixel size and stay on the card at every zoom (20–300 %),
// with the wheel, Ctrl+wheel (trackpad pinch) and the + / − buttons; hidden below 40 %; the bar never leaves the view;
// a popover anchored on a card follows it and closes when the card leaves the view; selecting never moves the view.
// Usage: node test/zoom.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const id = await ev(() => { const c = Object.values(S.cards).find(c => c.type === 'todo' && c.board === cur); select(c.id); return c.id; }); await sleep(300);
  const m = () => ev(id => { const el = document.querySelector(`.card[data-id="${id}"]`), card = el.getBoundingClientRect(), tb = el.querySelector(':scope > .ctb'), cn = el.querySelector('.cnh.r'), w = $('#wrap').getBoundingClientRect();
    const vis = e => e && getComputedStyle(e).display !== 'none'; const t = vis(tb) && tb.getBoundingClientRect(), c = vis(cn) && cn.getBoundingClientRect();
    return { zoom, barH: t ? Math.round(t.height) : 0, gap: t ? Math.round(Math.min(Math.abs(card.top - t.bottom), Math.abs(t.top - card.bottom))) : null, inView: t ? t.top >= w.top - 1 && t.bottom <= w.bottom + 1 && t.left >= w.left - 1 && t.right <= w.right + 1 : null, plusW: c ? Math.round(c.width) : 0, plusGap: c ? Math.round(c.left - card.right) : null }; }, id);
  const base = await m();
  const same = (a, z) => a.barH === base.barH && a.plusW === base.plusW && a.gap >= 4 && a.gap <= 24 && a.inView && Math.abs(a.plusGap - base.plusGap) <= 2 && Math.abs(a.zoom - z) < 0.02;
  for (const z of [0.5, 0.84, 1.43, 3]) await check(`At ${Math.round(z * 100)} %: the bar and "+" are the same size as at 100 % and stay on the card, inside the view`, async () => {
    await ev(z => { const r = document.querySelector('.card.sel').getBoundingClientRect(); setZoom(z, r.x + r.width / 2, r.y + r.height / 2); }, z); await sleep(150);
    let a = await m(); for (let t = 0; t < 8 && !same(a, z); t++) { await sleep(120); a = await m(); } // the bar is re-placed on the next frames; give a busy machine up to ~1 s
    await shot(`zoom-${Math.round(z * 100)}.png`); if (!same(a, z)) throw new Error(JSON.stringify({ base, a })); return true; });
  await check('At 20 %: no bar, "+" or handles; the selection outline stays', async () => {
    await ev(() => setZoom(0.2)); await sleep(150); const a = await m();
    const outline = await ev(id => { const c = document.querySelector(`.card[data-id="${id}"]`); return c.classList.contains('sel') && /0px 0px 0px [\d.]+px/.test(getComputedStyle(c).boxShadow); }, id); // #58: an ink ring, not orange
    await shot('zoom-20.png'); return a.barH === 0 && a.plusW === 0 && outline; });
  await check('Ctrl+wheel (trackpad pinch) and the wheel buttons: the bar stays attached and the same size', async () => {
    await ev(() => setZoom(1)); await sleep(100);
    await ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(), w = $('#wrap'), v = w.getBoundingClientRect(); w.scrollLeft += r.x + r.width / 2 - (v.x + v.width / 2); w.scrollTop += r.y + r.height / 2 - (v.y + v.height / 2); }, id); await sleep(150);
    const c = await ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
    await p.mouse.move(c.x, c.y); await p.keyboard.down('Control'); for (let i = 0; i < 5; i++) { await p.mouse.wheel({ deltaY: -120 }); await sleep(30); } await p.keyboard.up('Control'); await sleep(150);
    const a = await m();
    const settled = () => p.waitForFunction(() => !camGlide, { timeout: 5000 }).then(() => sleep(150)); // #70: the buttons glide
    await p.click('#zoomOut'); await p.click('#zoomOut'); await settled(); const b2 = await m();
    await p.click('#zoomIn'); await settled(); const c2 = await m();
    if (![a, b2, c2].every(x => x.barH === base.barH && x.inView && x.gap <= 24) || !(a.zoom > 1.5)) throw new Error(JSON.stringify({ a, b2, c2 })); return true; });
  await check('Zoom goes up to 300 %', async () => { await ev(() => setZoom(9)); await sleep(100); return ev(() => zoom === 3 && $('#zlabel').textContent === '300%'); });
  await check('A card\u2019s Add menu follows the board and closes when the card leaves the view', async () => {
    await ev(() => setZoom(3)); await sleep(100); await ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(), w = $('#wrap'); w.scrollTop += r.top - 300; w.scrollLeft += r.left - 400; }, id); await sleep(150);
    await ev(id => openAddMenu(id, document.querySelector(`.card[data-id="${id}"] .cnh.r`)), id); await sleep(200);
    const open1 = await ev(() => { const r = document.querySelector('.pop').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    await ev(() => { $('#wrap').scrollTop += 40; }); await sleep(150); const open2 = await ev(() => !!document.querySelector('.pop'));
    await ev(() => { $('#wrap').scrollTop += 5000; $('#wrap').scrollLeft += 5000; }); await sleep(150); const gone = await ev(() => !document.querySelector('.pop:not(.closing)'));
    return open1 && open2 && gone; });
  await check('Selecting a card never changes the zoom or moves the view', async () => {
    await ev(() => { setZoom(1.43); $('#wrap').scrollTop = 30; $('#wrap').scrollLeft = 20; }); await sleep(150);
    const v = () => ev(() => [zoom, $('#wrap').scrollLeft, $('#wrap').scrollTop].join());
    const a = await v(); await ev(() => { const c = Object.values(S.cards).find(c => c.type === 'note' && c.board === cur); select(c.id); }); await sleep(200);
    const b2 = await v(); if (a !== b2) throw new Error(a + ' → ' + b2); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
