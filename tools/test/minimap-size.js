// #50: the minimap can be resized with a grip on its top left corner: drag, arrow keys, double-click for the normal
// size, limits (140×90 to 420×280, never over 40% of the board), kept on this device, sharp at any size, clear of the
// bars and the side peek, and scrolling stays as cheap as #128 made it. Usage: node test/minimap-size.js [appUrl] [shotDir]
const path = require('path'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0');
    window.__rects = 0; const f = CanvasRenderingContext2D.prototype.fillRect; CanvasRenderingContext2D.prototype.fillRect = function (...a) { window.__rects++; return f.apply(this, a); }; });
  await p.setViewport({ width: 1300, height: 860 });
  const ready = async () => { await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900); };
  await p.goto(APP, { waitUntil: 'load' }); await ready();
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), must = (ok, x) => { if (!ok) throw new Error(JSON.stringify(x)); return true; };
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n) }); };
  const bd = await ev(async () => { toggleMinimap(true); const bd = makeCard('board', firstSpace(), { title: 'Map size', x: 60, y: 60 }); for (let i = 0; i < 120; i++) makeCard('note', bd.id, { x: (i % 12) * 280 + 120, y: Math.floor(i / 12) * 220 + 60, text: 'Idea ' + i, color: ['yellow', 'blue', 'green'][i % 3] }); await saveNow(); openBoard(bd.id); return bd.id; }); await sleep(700);
  // w, h: the drawing's size on the page; px: its own pixels
  const look = () => ev(() => { const m = $('#minimap'), g = $('#mmGrip'), r = m.getBoundingClientRect(), q = g && g.getBoundingClientRect(), v = $('#wrap').getBoundingClientRect();
    return { w: m.clientWidth, h: m.clientHeight, pw: m.width, ph: m.height, dpr: devicePixelRatio, outW: r.width, outH: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom, vw: v.width, vh: v.height, vr: v.right, vb: v.bottom,
      grip: q && q.width ? { x: q.left, y: q.top, w: q.width, h: q.height } : null, x: $('#wrap').scrollLeft, y: $('#wrap').scrollTop, kept: localStorage.getItem('ideaspace.minimapSize') }; });
  const sharp = s => s.pw === Math.floor(s.w * s.dpr) && s.ph === Math.floor(s.h * s.dpr);
  const drag = async (dx, dy, up = true) => { const { grip: g } = await look(); if (!g) throw new Error('no grip'); await p.mouse.move(g.x + 8, g.y + 8); await p.mouse.down(); await p.mouse.move(g.x + 8 + dx, g.y + 8 + dy, { steps: 6 }); if (up) await p.mouse.up(); await sleep(150); };
  const reset = async () => { await ev(() => { mmReset(); $('#wrap').scrollTo(300, 200); document.activeElement.blur(); }); await sleep(400); };

  await check('The normal size is 200×130, drawn pixel for pixel; the grip is on its top left corner, inside it', async () => {
    const s = await look(); await shot('mm-normal.png'); return must(s.w === 200 && s.h === 130 && sharp(s) && s.grip && Math.abs(s.grip.x - s.left - 1) <= 1 && Math.abs(s.grip.y - s.top - 1) <= 1 && s.grip.w >= 24 && s.grip.h >= 24, s); });
  await check('Dragging the grip resizes it; the corner follows the pointer; the board does not move; the size is kept', async () => {
    await ev(() => $('#wrap').scrollTo(300, 200)); await sleep(300); const a = await look(); await drag(-120, -70); const s = await look(); await sleep(500); const z = await look(); await shot('mm-big.png');
    return must(s.w === 320 && s.h === 200 && sharp(s) && s.right === a.right && s.bottom === a.bottom && z.x === 300 && z.y === 200 && s.kept === '320x200', { a, s, z }); });
  await check('A press or a click on the grip does nothing by itself', async () => {
    const a = await look(); await p.mouse.click(a.grip.x + 8, a.grip.y + 8); await sleep(500); const s = await look(); return must(s.w === a.w && s.h === a.h && s.x === a.x && s.y === a.y, { a, s }); });
  await check('While it is dragged the picture is right and drawn from memory (no card is read again)', async () => {
    const r = await ev(async () => { const br = boardRects; let reads = 0; await new Promise(r => setTimeout(r, 500)); window.boardRects = (...a) => { reads++; return br(...a); }; const seen = [];
      for (let i = 0; i < 10; i++) { mmResize(200 + i * 20, 130 + i * 12, false); const m = $('#minimap'), t = m._t, b = MM.bounds; seen.push(m.width === m.clientWidth * devicePixelRatio && t.ox >= 5.9 && t.ox + b.w * t.k <= mmW - 5.9 + .2 && t.oy + b.h * t.k <= mmH - 5.9 + .2); await new Promise(r => requestAnimationFrame(r)); }
      window.boardRects = br; return { reads, seen }; });
    await reset(); return must(r.reads === 0 && r.seen.every(Boolean), r); });
  await check('Limits: no smaller than 140×90, no bigger than 420×280, never over 40% of the board', async () => {
    await drag(500, 400); const lo = await look(); await drag(-700, -600); const hi = await look(); await p.setViewport({ width: 1500, height: 1000 }); await sleep(500); await drag(-300, -300); const max = await look();
    return must(lo.w === 140 && lo.h === 90 && hi.w <= 420 && hi.w > 400 && hi.h <= 280 && hi.h > 260 && hi.outW <= hi.vw * .4 && hi.outH <= hi.vh * .4 && max.w === 420 && max.h === 280 && [lo, hi, max].every(sharp), { lo, hi, max }); });
  await check('A smaller window makes it smaller again (40%); a bigger one gives your size back', async () => {
    await p.setViewport({ width: 800, height: 520 }); await sleep(500); const s = await look(); await shot('mm-small-window.png'); await p.setViewport({ width: 1500, height: 1000 }); await sleep(500); const z = await look(); await p.setViewport({ width: 1300, height: 860 }); await sleep(400);
    return must(s.outW <= s.vw * .4 && s.outH <= s.vh * .4 && sharp(s) && s.kept === '420x280' && z.w === 420 && z.h === 280, { s, z }); });
  await check('Double-click on the grip: the normal size, and that is remembered', async () => {
    const { grip: g } = await look(); await p.mouse.click(g.x + 8, g.y + 8, { count: 2 }); await sleep(300); const s = await look(); return must(s.w === 200 && s.h === 130 && s.kept === null, s); });
  await check('Keyboard: Tab reaches the grip; arrows resize it, Enter sets the normal size; its name says the size; the selected card is left alone', async () => {
    await reset(); let on = false; /* with a card selected, Tab adds a connected idea */ await ev(() => $('#zoomFit').focus());
    for (let i = 0; i < 25 && !on; i++) { await p.keyboard.press('Tab'); on = await ev(() => document.activeElement.id === 'mmGrip'); }
    await ev(() => select(children(cur)[0].id)); await sleep(300); const n = await ev(() => children(cur).length), a = await look(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowUp'); const s = await look(), name = await ev(() => $('#mmGrip').getAttribute('aria-label')); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); const back = await look();
    await p.keyboard.press('Enter'); await sleep(200); const z = await look(), end = await ev(() => ({ on: document.activeElement.id, n: children(cur).length })); await ev(() => select(null));
    return must(on && s.w === 232 && s.h === 146 && /232 by 146/.test(name) && back.w === 216 && back.h === 130 && z.w === 200 && z.x === a.x && end.on === 'mmGrip' && end.n === n, { on, s, name, back, z, end, n }); });
  await check('Kept after a reload; damaged values give a sound size', async () => {
    await drag(-100, -50); const a = await look(); const out = [];
    for (const v of [null, 'banana', '-5x90', 'NaNxNaN', '9999x9999', '1x1', '{"w":300}', '']) { if (v !== null) await ev(v => localStorage.setItem('ideaspace.minimapSize', v), v); await p.reload({ waitUntil: 'load' }); await ready(); await ev(id => openBoard(id), bd); await sleep(400); const s = await look(); out.push([v, s.w, s.h, sharp(s)]); }
    const sizes = out.map(x => x[1] + 'x' + x[2]).join(' '); return must(a.w === 300 && a.h === 180 && sizes.startsWith('300x180 200x130 200x130 200x130 4') && out[4][1] <= 420 && out[4][2] <= 280 && sizes.endsWith('200x130 200x130 200x130') && out.every(x => x[3]), out); });
  await check('Sharp on a high-density screen, at any size', async () => {
    await p.setViewport({ width: 1300, height: 860, deviceScaleFactor: 2 }); await sleep(500); await reset(); await drag(-150, -90); const s = await look(); await p.setViewport({ width: 1300, height: 860, deviceScaleFactor: 1.5 }); await ev(() => dispatchEvent(new Event('resize'))); /* a real browser sends it; the emulated one doesn't */ await sleep(500); const z = await look(); await p.setViewport({ width: 1300, height: 860 }); await sleep(400);
    return must(s.w === 350 && s.pw === 700 && s.ph === 440 && z.pw === 525 && z.ph === 330, { s, z }); });
  await check('At a big size, scrolling still never reads or draws the cards again', async () => {
    const r = await ev(async () => { const w = $('#wrap'), br = boardRects; let reads = 0; const go = async () => { for (let i = 0; i < 25; i++) { w.scrollBy(12, 8); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); } };
      w.scrollTo(300, 200); await go(); /* once before, so no card is new to the page and no frame is a slow one */ w.scrollTo(300, 200); await new Promise(r => setTimeout(r, 600)); window.__rects = 0; window.boardRects = (...a) => { reads++; return br(...a); };
      await go(); const o = { reads, rects: window.__rects, moved: w.scrollLeft - 300 }; window.boardRects = br; return o; });
    return must(r.reads === 0 && r.rects === 0 && r.moved === 300, r); });
  await check('A click on the bigger map goes to that spot', async () => {
    const m = await look(); await p.mouse.click(m.left + m.outW * .6, m.top + m.outH * .55); await sleep(900);
    const d = await ev((px, py) => { const m = $('#minimap'), r = m.getBoundingClientRect(), t = m._t, w = $('#wrap'); return { x: (px - r.left - t.ox) / t.k + t.ux - (w.scrollLeft + w.clientWidth / 2) / zoom, y: (py - r.top - t.oy) / t.k + t.uy - (w.scrollTop + w.clientHeight / 2) / zoom }; }, m.left + m.outW * .6, m.top + m.outH * .55);
    return must(Math.abs(d.x) < 15 && Math.abs(d.y) < 15, d); });
  await check('A new card added where the bigger map is comes out clear of it', async () => {
    const id = await ev(() => { $('#wrap').scrollTo(0, 0); const m = $('#minimap').getBoundingClientRect(), n = children(cur).length; addAtPoint(canvasPos({ clientX: m.left + 30, clientY: m.top + 20 }), 'text'); return children(cur).sort((a, b) => b.created - a.created)[0].id; }); await sleep(900);
    const r = await ev(id => { const c = canvas().querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(), m = $('#minimap').getBoundingClientRect(); return { over: c.right > m.left && c.left < m.right && c.bottom > m.top && c.top < m.bottom, c: [c.left, c.top], m: [m.left, m.top] }; }, id);
    await ev(() => { document.activeElement.blur(); undo(); }); await sleep(300); return must(!r.over, r); });
  await check('Many spaces: the map stays clear of the spaces bar', async () => {
    await p.setViewport({ width: 1100, height: 900 }); await ev(() => { mmResize(420, 280); for (let i = 0; i < 8; i++) S.spaces.push({ id: 'x' + i, name: 'A longer space ' + i }); renderSpaces(); }); await sleep(500);
    const r = await ev(() => ({ bar: $('#bottombar').getBoundingClientRect().right, map: $('#minimap').getBoundingClientRect().left, w: mmW })); await shot('mm-spaces.png');
    await ev(() => { S.spaces = S.spaces.filter(s => !/^x\d$/.test(s.id)); renderSpaces(); }); await p.setViewport({ width: 1300, height: 860 }); await sleep(400); const back = (await look()).w; return must(r.map >= r.bar + 8 && r.w < 420 && back > r.w, { r, back }); });
  await check('The side peek: the map and its grip move beside it, clear of the spaces bar, and stay within 40% of the board that is left', async () => {
    await ev(() => openPeek(children(cur).find(c => c.type === 'note').id)); await sleep(700); const s = await look(), left = await ev(() => $('#peek').getBoundingClientRect().left), bar = await ev(() => { const r = $('#bottombar').getBoundingClientRect(); return { x: r.right, y: r.top }; }); await shot('mm-peek.png'); await ev(() => closePeek()); await sleep(600); const z = await look();
    return must(s.right <= left && (s.left >= bar.x + 8 || s.bottom <= bar.y - 8) && z.bottom > bar.y && s.outW <= s.vw * .4 && Math.abs(s.grip.x - s.left - 1) <= 1 && sharp(s) && z.w > s.w, { s, left, bar, z }); });
  await check('A card’s bar chooses the side that is not under the map', async () => {
    const r = await ev(async () => { const w = $('#wrap'); setZoom(1); w.scrollTo(0, 0); await new Promise(r => setTimeout(r, 300)); const m = $('#minimap').getBoundingClientRect(), v = w.getBoundingClientRect(); const e = makeCard('board', cur, { title: 'x' }); openBoard(e.id); await new Promise(r => setTimeout(r, 700)); const n = makeCard('note', e.id, { x: m.left + 60 - v.left, y: m.top - v.top - 200, w: 200, text: 'Near the map' }); render(); select(n.id); await new Promise(r => setTimeout(r, 300));
      const t = canvas().querySelector(`.card[data-id="${n.id}"] > .ctb`).getBoundingClientRect(); return { bar: t.bottom, map: m.top }; }); await ev(id => { select(null); openBoard(id); }, bd); await sleep(400); return must(r.bar <= r.map, r); });
  await check('Hidden with the minimap, in focus mode, on another tool’s screen and on a phone', async () => {
    const g = async () => (await look()).grip, out = []; await ev(() => toggleMinimap(false)); out.push(await g()); await ev(() => toggleMinimap(true)); await sleep(200); out.push(!(await g()));
    await ev(() => setFocusMode(true)); await sleep(400); out.push(await g()); await ev(() => setFocusMode(false)); await sleep(400); await ev(() => setTool('map')); await sleep(900); out.push(await g()); await ev(() => setTool('board')); await sleep(900); out.push(!(await g()));
    await p.setViewport({ width: 390, height: 844 }); await sleep(400); out.push(await g()); await shot('mm-phone.png'); await p.setViewport({ width: 1300, height: 860 }); await sleep(400); return must(out.every(x => !x), out); });
  await check('A tablet: the grip has a 44 px touch area, still inside the map', async () => {
    await p.setViewport({ width: 780, height: 1024, hasTouch: true }); /* this loads the page again */ await ready(); const s = await look(); await p.setViewport({ width: 1300, height: 860 }); await sleep(300); return must(s.grip.w === 44 && s.grip.h === 44 && Math.abs(s.grip.x - s.left - 1) <= 1, s); });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
