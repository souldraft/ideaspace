// #128: the minimap keeps a picture of the cards while the board scrolls. Its picture must equal one drawn from scratch
// after every kind of change, and scrolling must not draw the cards (or read them) again.
// Usage: node test/minimap-live.js [appUrl]
const path = require('path'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', PORT = 8798; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const until = async (fn, ms = 8000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v || Date.now() - t > ms) return v; await sleep(100); } };
(async () => {
  const relay = spawn(process.execPath, [path.join(__dirname, '../../relay/local.mjs'), String(PORT)], { stdio: 'ignore' }); // for the live session; on this computer only
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const open = async url => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.evaluateOnNewDocument(relayUrl => {
      for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.relay', relayUrl);
      window.__rects = 0; const f = CanvasRenderingContext2D.prototype.fillRect; CanvasRenderingContext2D.prototype.fillRect = function (...a) { window.__rects++; return f.apply(this, a); };
      // the picture as it should be, drawn from scratch from the page and the cards (what drawMinimap did for every frame before #128)
      window.__expect = () => {
        const W = 200, H = 130, dpr = devicePixelRatio || 1, wrap = document.querySelector('#wrap'), o = document.createElement('canvas'); o.width = W * dpr; o.height = H * dpr;
        const g = o.getContext('2d'), bg = canvasBgOf(cur), dark = bg.set ? bg.ink === 'dark' : document.body.classList.contains('dark');
        g.setTransform(dpr, 0, 0, dpr, 0, 0); if (bg.set) { g.fillStyle = bg.colour; g.fillRect(0, 0, W, H); }
        const rects = boardRects(), wr = wrap.getBoundingClientRect(), cr = canvas().getBoundingClientRect(), v = { x: (wr.left - cr.left) / zoom, y: (wr.top - cr.top) / zoom, /* #132: where the board really is on the screen */ w: wrap.clientWidth / zoom, h: wrap.clientHeight / zoom };
        const q = contentBounds(rects) || v, ux = Math.min(q.x, v.x), uy = Math.min(q.y, v.y), uw = Math.max(q.x + q.w, v.x + v.w) - ux, uh = Math.max(q.y + q.h, v.y + v.h) - uy;
        const k = Math.min((W - 12) / uw, (H - 12) / uh), ox = (W - uw * k) / 2, oy = (H - uh * k) / 2, X = x => ox + (x - ux) * k, Y = y => oy + (y - uy) * k;
        rects.forEach(({ id, r }) => { const c = S.cards[id]; if (!c) return; const x = X(r.x), y = Y(r.y), w = Math.max(2, r.w * k), hh = Math.max(2, r.h * k);
          if (c.type === 'frame') { g.strokeStyle = c.kind === 'group' ? (c.color || '#9db8e0') : dark ? '#666' : '#bdb5aa'; g.lineWidth = 1; g.strokeRect(x, y, w, hh); return; }
          g.fillStyle = c.type === 'note' ? (NOTE_COLORS[c.color] || '#ffffff') : c.type === 'board' ? (c.color || '#c9a678') : dark ? '#55555a' : '#d9d3cb'; g.fillRect(x, y, w, hh); });
        g.strokeStyle = !bg.set && getComputedStyle(document.body).getPropertyValue('--ink').trim() || (dark ? '#F3ECDF' : '#14110F'); g.lineWidth = 1.5; g.strokeRect(X(v.x), Y(v.y), v.w * k, v.h * k);
        return __read(o); };
      window.__shown = () => __read(document.querySelector('#minimap'));
      window.__read = m => { const o = document.createElement('canvas'); o.width = m.width; o.height = m.height; const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); return g.getImageData(0, 0, o.width, o.height); };
      // how many pixels are clearly wrong (0: the same picture; a few steps of colour are allowed for the graphics chip)
      window.__wrong = () => { const a = __expect(), z = __shown(); if (a.width !== z.width || a.height !== z.height) return 1e9; let n = 0, ink = 0;
        for (let i = 0; i < a.data.length; i += 4) { let d = 0; for (let j = 0; j < 4; j++) d = Math.max(d, Math.abs(a.data[i + j] - z.data[i + j])); if (d > 24) n++; if (a.data[i + 3]) ink++; } return ink < 50 ? 1e8 : n; };
      window.__print = () => { const d = __shown().data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; return h; };
    }, `ws://localhost:${PORT}/ws`);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(url, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900); return p;
  };
  const p = await open(APP), ev = (f, ...a) => p.evaluate(f, ...a), REST = 450;
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  // after a change: the picture is right, and (unless told otherwise) it is another picture than before
  const right = async (what, change, { same = false, wait = REST, page = p } = {}) => {
    const was = await page.evaluate(() => __print()); await change(); await sleep(wait);
    const r = await page.evaluate(() => ({ wrong: __wrong(), now: __print() }));
    if (r.wrong) throw new Error(`${what}: ${r.wrong} wrong pixels, ${await page.evaluate(() => { drawMinimap(); return __wrong(); })} when drawn again`); if (!same && r.now === was) throw new Error(what + ': the picture did not change'); return true; };
  const build = n => ev(async n => {
    toggleMinimap(true); const bd = makeCard('board', firstSpace(), { title: 'Big ' + n, x: 60, y: 500 }); const cols = ['white', 'yellow', 'blue', 'green'];
    for (let i = 0; i < n; i++) makeCard(i % 5 === 4 ? 'todo' : 'note', bd.id, i % 5 === 4 ? { x: (i % 20) * 280 + 20, y: Math.floor(i / 20) * 220 + 20, title: 'List', items: [{ id: 'i' + i, t: 'one', d: false }] } : { x: (i % 20) * 280 + 20, y: Math.floor(i / 20) * 220 + 20, color: cols[i % 4], text: 'Idea ' + i });
    makeCard('frame', bd.id, { x: 0, y: 0, w: 900, h: 700, title: 'Frame' }); await saveNow(); openBoard(bd.id); return bd.id; }, n);
  const ids = () => ev(() => children(cur).filter(c => c.type === 'note').map(c => c.id));
  const pan = (n, dx, dy) => ev(async (n, dx, dy) => { const w = $('#wrap'), bad = []; let reads = 0; const br = boardRects; await new Promise(r => setTimeout(r, 500));
    window.__rects = 0; window.boardRects = (...a) => { reads++; return br(...a); }; const m0 = w.scrollLeft; let gap = 0, t = performance.now();
    for (let i = 0; i < n; i++) { w.scrollBy(dx, dy); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); gap = Math.max(gap, performance.now() - t); t = performance.now(); }
    const out = { gap: Math.round(gap),  rects: window.__rects, reads, moved: w.scrollLeft - m0 }; window.boardRects = br; out.wrong = __wrong(); return out; }, n, dx, dy);

  let big, small;
  for (const n of [500, 60]) {
    await check(`${n} cards: moving around never draws or reads the cards again, and the view box follows`, async () => {
      const id = await build(n); if (n === 500) big = id; else small = id; await sleep(1200);
      const w0 = await ev(() => __wrong()); if (w0) throw new Error('at the start: ' + w0);
      const was = await ev(() => __print()), go = i => pan(25, i % 2 ? -8 : 8, n === 500 ? (i % 2 ? -7 : 7) : 0); let r = await go(0), now = await ev(() => __print());
      // Windows sometimes holds one frame for 100–400 ms (graphics driver, Present). Then the board did rest, and reading the cards again is right (MM_REST, 150 ms): only a run without such a hold counts.
      for (let i = 1; i < 8 && r.gap > 100; i++) { await sleep(REST); r = await go(i); r.moved = Math.abs(r.moved); }
      if (!(r.gap <= 100 && r.moved > 100 && r.rects === 0 && r.reads === 0 && r.wrong === 0 && was !== now)) throw new Error(JSON.stringify({ ...r, same: was === now })); return true; });
    await check(`${n} cards: right after a long way, past the last card, and back at the start`, async () => {
      await right('far', () => pan(30, 90, 60)); await right('past the end', () => ev(() => $('#wrap').scrollTo(1e6, 1e6))); return right('back', () => ev(() => $('#wrap').scrollTo(0, 0))); });
    await check(`${n} cards: a card added, moved, sized, coloured, deleted, undone and done again`, async () => {
      const [a, c] = await ids();
      await right('added', () => ev(() => { checkpoint(); makeCard('note', cur, { x: 700, y: 1500, w: 900, h: 700, color: 'pink', text: 'New' }); save(); render(); }));
      await right('undo an add', () => ev(() => undo())); await right('redo an add', () => ev(() => redo()));
      await right('sized', () => ev(id => { checkpoint(); S.cards[id].w = 700; S.cards[id].h = 500; save(); render(); }, a));
      await right('coloured from its bar', async () => { // the real button and a real colour dot
        await ev(id => select(id), a); await sleep(200); await ev(id => canvas().querySelector(`.card[data-id="${id}"] > .ctb .tbcol`).click(), a); await sleep(250);
        const was = await ev(id => S.cards[id].color, a); await ev(() => [...document.querySelectorAll('.pop:not(.closing) .dot')].filter(d => !d.classList.contains('on')).pop().click()); if (await ev(id => S.cards[id].color, a) === was) throw new Error('no new colour'); });
      await right('one card taken off the page on its own', () => ev(id => { S.cards[id].trashed = Date.now(); canvas().querySelector(`.card[data-id="${id}"]`).remove(); if (virtKids) virtKids.delete(id); }, a)); await right('and back', () => ev(id => { delete S.cards[id].trashed; save(); render(); }, a));
      await right('deleted', () => ev(id => trashCard(id), c), { wait: 700 });
      return right('undo a delete', () => ev(() => undo()), { wait: 700 }); });
    await check(`${n} cards: a card dragged with the mouse, on release and while held at the edge`, async () => {
      await ev(n => { select(null); setZoom(1); $('#wrap').scrollTo(0, n === 500 ? 900 : 0); }, n); await sleep(600);
      const at = await ev(() => { const v = $('#wrap').getBoundingClientRect(); for (const el of canvas().querySelectorAll('.card.note')) { const r = el.getBoundingClientRect(); if (r.left > v.left + 250 && r.top > v.top + 150 && r.bottom < v.bottom - 200 && r.right < v.right - 300) return { id: el.dataset.id, x: r.left + r.width / 2, y: r.top + 5, right: v.right - 12, x0: S.cards[el.dataset.id].x }; } });
      if (!at) throw new Error('no card to drag');
      await p.mouse.move(at.x, at.y); await p.mouse.down(); await p.mouse.move(at.x + 60, at.y + 40, { steps: 4 });
      for (let i = 0; i < 14; i++) { await p.mouse.move(at.right - (i % 2) * 3, at.y + 60 + i); await sleep(20); }
      const held = await ev(() => ({ wrong: __wrong(), drag: !!document.querySelector('.dragcover') })); await sleep(REST); const paused = await ev(() => __wrong()); await p.mouse.up(); await sleep(700);
      const end = await ev((id, x0) => ({ wrong: __wrong(), moved: S.cards[id].x - x0 }), at.id, at.x0);
      if (!(held.drag && held.wrong === 0 && paused === 0 && end.wrong === 0 && end.moved > 200)) throw new Error(JSON.stringify({ held, paused, end })); return true; });
  }
  await check('Changes made while the board keeps scrolling show at once', async () => {
    const r = await ev(async () => { const w = $('#wrap'), step = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); w.scrollTo(0, 0); await step();
      for (let i = 0; i < 10; i++) { w.scrollBy(6, 6); await step(); }
      makeCard('note', cur, { x: 2000, y: 200, w: 1200, h: 900, color: 'pink', text: 'Mid' }); save(); render(); const bad = [];
      for (let i = 0; i < 10; i++) { w.scrollBy(6, 6); await step(); if (i > 1) bad.push(__wrong()); } return bad; });
    if (r.some(x => x)) throw new Error(r.join()); return true; });
  await check('A note that grows while you type in it', async () => {
    await ev(() => { $('#wrap').scrollTo(0, 0); const n = makeCard('note', cur, { x: 300, y: 1000, text: 'Grow' }); save(); render(); goToRect(rectOf(n.id)); select(n.id); focusCard(n.id); }); await sleep(800);
    return right('typed', async () => { for (let i = 0; i < 25; i++) await p.keyboard.press('Enter'); await p.keyboard.type('End'); }, { wait: 700 }); });
  await check('Theme, canvas colour, workspace colour, and back to none', async () => {
    await ev(() => { document.activeElement.blur(); select(null); });
    await right('dark/light', () => ev(() => toggleTheme())); await right('dark/light back', () => ev(() => toggleTheme()));
    await right('canvas colour', () => ev(() => { S.boardBg = S.boardBg || {}; S.boardBg[cur] = { pat: 'dots', tone: 'light', colour: '#E3E8DC' }; save(); applyCanvasBg(); }));
    await right('no canvas colour', () => ev(() => { delete S.boardBg[cur]; save(); applyCanvasBg(); }));
    await right('workspace colour', () => ev(() => { S.bgDefault = { pat: 'dots', tone: 'dark', colour: '#0F1A16' }; save(); applyCanvasBg(); }));
    return right('no workspace colour', () => ev(() => { delete S.bgDefault; save(); applyCanvasBg(); })); });
  await check('Zoom: buttons, Ctrl+wheel and Fit', async () => {
    await right('button', () => p.click('#zoomOut'), { wait: 900 });
    await right('wheel', async () => { await p.mouse.move(700, 400); await p.keyboard.down('Control'); for (let i = 0; i < 4; i++) { await p.mouse.wheel({ deltaY: 120 }); await sleep(40); } await p.keyboard.up('Control'); }, { wait: 1200 });
    await right('fit', () => ev(() => { zoomFit(); }), { wait: 1500 }); return right('100%', () => ev(() => setZoom(1))); });
  await check('Hidden and shown again: right at once, also when the board changed meanwhile', async () => {
    const r = await ev(async () => { toggleMinimap(false); const off = $('#minimap').hidden; $('#wrap').scrollTo(500, 300); makeCard('note', cur, { x: 900, y: 900, w: 1000, h: 800, color: 'blue', text: 'Hidden' }); save(); render(); await new Promise(r => setTimeout(r, 400)); const still = $('#minimap').hidden; toggleMinimap(true); return { off, still, on: !$('#minimap').hidden, wrong: __wrong() }; });
    if (!(r.off && r.still && r.on && r.wrong === 0)) throw new Error(JSON.stringify(r)); return true; });
  await check('A click glides the view there; dragging moves it along; the view box ends under the pointer', async () => {
    await ev(id => openBoard(id), big); await sleep(900); await ev(() => { setZoom(1); $('#wrap').scrollTo(0, 0); }); await sleep(REST);
    const box = await ev(() => { const r = $('#minimap').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await right('click', () => p.mouse.click(box.x + box.w * .55, box.y + box.h * .5), { wait: 1200 });
    const mid = await ev(() => $('#wrap').scrollTop); if (!(mid > 100)) throw new Error('click did not move: ' + mid);
    await right('drag', async () => { await p.mouse.move(box.x + box.w * .5, box.y + box.h * .5); await p.mouse.down(); await sleep(60); await p.mouse.move(box.x + box.w * .5, box.y + box.h * .3, { steps: 6 }); await p.mouse.move(box.x + box.w * .5, box.y + box.h * .7, { steps: 6 }); }, { wait: 100 });
    await p.mouse.up(); await sleep(REST);
    const e = await ev((px, py) => { const m = $('#minimap'), r = m.getBoundingClientRect(), t = m._t, w = $('#wrap'); return { y: (py - r.top - t.oy) / t.k + t.uy, at: (w.getBoundingClientRect().top - canvas().getBoundingClientRect().top + w.clientHeight / 2) / zoom, wrong: __wrong() }; }, box.x + box.w * .5, box.y + box.h * .7);
    if (!(Math.abs(e.y - e.at) < 40 && e.wrong === 0)) throw new Error(JSON.stringify(e)); return true; });
  await check('Another board, an empty board, the way back, and a tool screen in between', async () => {
    await right('other board', () => ev(id => openBoard(id), small), { wait: 900 });
    await ev(() => { const e = makeCard('board', cur, { title: 'Empty', x: 10, y: 10 }); save(); openBoard(e.id); }); await sleep(700);
    const empty = await ev(() => { const a = __expect(), z = __shown(); let n = 0; for (let i = 3; i < a.data.length; i += 4) if (Math.abs(a.data[i] - z.data[i]) > 24) n++; return n; }); if (empty) throw new Error('empty board: ' + empty);
    await right('back', () => ev(id => openBoard(id), big), { wait: 900 });
    return right('after the Map', async () => { await p.click('[data-tool-tab="map"]'); await sleep(900); await ev(() => { makeCard('note', cur, { x: 100, y: 7000, w: 1500, h: 500, color: 'pink', text: 'Meanwhile' }); save(); }); await p.click('[data-tool-tab="board"]'); }, { wait: 1200 }); });
  await check('The window, the screen’s pixel density, and a small screen that hides it', async () => {
    await right('window', () => p.setViewport({ width: 1000, height: 700 })); await right('density', () => p.setViewport({ width: 1040, height: 700, deviceScaleFactor: 2 }));
    await right('density back', () => p.setViewport({ width: 1300, height: 860, deviceScaleFactor: 1 }));
    await p.setViewport({ width: 600, height: 800 }); await sleep(500); const r = await pan(10, 10, 10); if (r.rects || r.reads) throw new Error('works while hidden: ' + JSON.stringify(r));
    await ev(() => { makeCard('note', cur, { x: 1500, y: 100, w: 900, h: 900, color: 'green', text: 'Small' }); save(); render(); }); return right('shown again', () => p.setViewport({ width: 1300, height: 860 })); });
  await check('Another person in a live session adds, moves, colours and deletes a card', async () => {
    await ev(async id => { const bd = makeCard('board', firstSpace(), { title: 'Shared', x: 400, y: 500 }); makeCard('note', bd.id, { x: 80, y: 80, text: 'One' }); await saveNow(); openBoard(bd.id); }); await sleep(500);
    await p.click('#collabBtn'); await sleep(400); await ev(() => document.querySelector('.costart').click());
    if (!await until(() => ev(() => CO.s && CO.s.state === 'in'))) throw new Error('the session did not start');
    const { link, pin, bid } = await ev(() => { const r = { link: CO.s.link, pin: CO.s.pin, bid: cur }; CO.dlg.close(); return r; });
    const g = await open(link); await until(() => g.evaluate(() => document.querySelectorAll('.copind').length === 6));
    await g.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Guest'; document.querySelector('.copind').focus(); }); await g.keyboard.type(pin, { delay: 20 }); await sleep(250);
    await g.evaluate(() => { if (!CO.s && document.querySelectorAll('.copind').length === 6 && !document.querySelector('.cojoinstate')) [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); });
    if (!await until(() => ev(() => !!document.querySelector('.coknock')))) throw new Error('no knock');
    await ev(() => [...document.querySelectorAll('.coknock button')].find(x => x.textContent === 'Let in as editor').click());
    if (!await until(() => g.evaluate(id => CO.s && CO.s.state === 'in' && !!S.cards[id], bid))) throw new Error('not let in');
    await g.evaluate(id => openBoard(id), bid); await sleep(500);
    const theirs = (what, f, seen) => right(what, async () => { await g.evaluate(f); if (!await until(() => ev(seen))) throw new Error(what + ' did not arrive'); });
    await theirs('added', () => { const n = makeCard('note', cur, { id: 'fromguest', x: 900, y: 700, color: 'blue', text: 'Theirs' }); window.__n = n.id; save(); render(); }, () => children(cur).some(c => c.text === 'Theirs'));
    await theirs('moved', () => { S.cards[window.__n].x = 2000; save(); render(); }, () => children(cur).some(c => c.text === 'Theirs' && c.x === 2000));
    await theirs('coloured', () => { S.cards[window.__n].color = 'green'; save(); render(); }, () => children(cur).some(c => c.text === 'Theirs' && c.color === 'green'));
    await theirs('deleted', () => { S.cards[window.__n].trashed = Date.now(); save(); render(); }, () => !children(cur).some(c => c.text === 'Theirs'));
    return true; });
  await b.close(); relay.kill();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
