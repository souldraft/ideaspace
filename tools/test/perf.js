// Performance numbers for the slice reports (docs/architecture.md §9).
// Usage: node test/perf.js [appUrl]     Targets: 500 cards — render < 150 ms, line redraw fast, switch < 200 ms,
// pan/zoom 60 fps; 5,000 cards — usable (pan ≥ 30 fps).
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 900000 });
  const rows = [];
  for (const n of [500, 5000]) {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage();
    await p.setViewport({ width: 1400, height: 900 });
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
    await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
    await p.evaluate(async n => {
      const kinds = ['note', 'note', 'note', 'todo', 'link', 'shape'];
      S.cards.perf = { id: 'perf', type: 'board', board: 'home', x: 40, y: 600, w: 180, z: 1, created: Date.now(), title: 'Perf', icon: '⚡', color: '#ddd' };
      for (let i = 0; i < n; i++) {
        const t = kinds[i % kinds.length], id = 'p' + i, c = { id, type: t, board: 'perf', x: (i % 40) * 280, y: Math.floor(i / 40) * 200, w: 240, z: i + 1, created: 1 };
        if (t === 'note') { c.color = 'white'; c.text = 'Idea number ' + i + ' with a little text #tag' + (i % 9); }
        if (t === 'todo') { c.title = 'List ' + i; c.items = [{ id: 'a' + i, t: 'one', d: false }, { id: 'b' + i, t: 'two', d: true }]; }
        if (t === 'link') { c.url = 'https://example.com/' + i; c.title = 'Example ' + i; c.pv = 1; }
        if (t === 'shape') { c.kind = 'rect'; c.h = 120; c.text = 'Shape ' + i; c.stroke = '#1e1e1e'; c.fill = 'none'; }
        S.cards[id] = c;
      }
      for (let i = 1; i < n; i += 2) S.conns['k' + i] = { id: 'k' + i, from: 'p' + (i - 1), to: 'p' + i, head: 'end', color: '#5d5953' };
      await saveNow();
    }, n);
    const r = await p.evaluate(async () => {
      const t = f => { const t0 = performance.now(); f(); return performance.now() - t0; };
      const frame = () => new Promise(res => requestAnimationFrame(() => setTimeout(res, 0)));
      const out = {};
      location.hash = 'b=perf'; await new Promise(r => setTimeout(r, 300)); await frame();
      out.render = Math.min(t(render), t(render));
      out.lines = Math.min(t(drawConns), t(drawConns));
      out.switchBoard = t(() => { location.hash = 'b=home'; route(); }) ; await frame();
      out.switchBoard = Math.max(out.switchBoard, t(() => { location.hash = 'b=perf'; route(); }));
      await frame();
      const wrap = document.querySelector('#wrap'); const times = []; let last = performance.now();
      for (let i = 0; i < 60; i++) { wrap.scrollBy(40, 25); await new Promise(r => requestAnimationFrame(r)); const now = performance.now(); times.push(now - last); last = now; }
      times.sort((a, b) => a - b); out.panFrameMedian = times[30]; out.panFrameP90 = times[54];
      const z0 = performance.now(); for (let i = 0; i < 10; i++) { setZoom(i % 2 ? 1 : 0.6); await new Promise(r => requestAnimationFrame(r)); } out.zoomStep = (performance.now() - z0) / 10;
      out.cardsInDom = document.querySelectorAll('#canvas .card').length;
      return out;
    });
    rows.push({ cards: n, ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' && k !== 'cardsInDom' ? Math.round(v * 10) / 10 : v])) }); console.log(JSON.stringify(rows[rows.length - 1]));
    await ctx.close();
  }
  await b.close();
  console.table(rows);
  console.log('ms; pan frames: 16.7 = 60 fps, 33 = 30 fps');
})().catch(e => { console.error(e); process.exit(2); });
