// #89 quality gate: speed on a 200- and a 500-card board — open (first render), re-render, drag a card for 2 s,
// Fit glide, open a board card. For each: time in ms, the slowest frame, and how many frames took over 50 ms.
// Runs against any version (it only uses functions every version has), so it can compare with before-foundation.
// Usage: node test/perf-gate.js [appUrl] [runs=3]   Prints a table and a JSON line (median of the runs).
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', RUNS = +(process.argv[3] || 3);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 900000, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const all = {};
  for (let run = 0; run < RUNS; run++) for (const n of [200, 500]) {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage();
    await p.setViewport({ width: 1400, height: 900 });
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
    await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && (typeof started === 'undefined' || started) && !!document.querySelector('#canvas'), { timeout: 90000 }); await sleep(1500);
    await p.evaluate(n => {
      const home = typeof firstSpace === 'function' ? firstSpace() : 'home';
      const kinds = ['note', 'note', 'note', 'todo', 'link', 'shape'];
      S.cards.perf = { id: 'perf', type: 'board', board: home, x: 40, y: 1200, w: 180, z: 1, created: Date.now(), title: 'Perf', icon: '⚡', color: '#ddd' };
      S.cards.inner = { id: 'inner', type: 'board', board: 'perf', x: 20, y: 20, w: 240, z: n + 5, created: 1, title: 'Inner', icon: '📁', color: '#ddd' };
      for (let i = 0; i < 30; i++) S.cards['in' + i] = { id: 'in' + i, type: 'note', board: 'inner', x: (i % 6) * 260, y: Math.floor(i / 6) * 180, w: 240, z: i + 1, created: 1, color: 'white', text: 'Inner ' + i };
      for (let i = 0; i < n; i++) {
        const t = kinds[i % kinds.length], id = 'p' + i, c = { id, type: t, board: 'perf', x: 300 + (i % 25) * 280, y: Math.floor(i / 25) * 200, w: 240, z: i + 1, created: 1 };
        if (t === 'note') { c.color = 'white'; c.text = 'Idea number ' + i + ' with a little text #tag' + (i % 9); }
        if (t === 'todo') { c.title = 'List ' + i; c.items = [{ id: 'a' + i, t: 'one', d: false }, { id: 'b' + i, t: 'two', d: true }]; }
        if (t === 'link') { c.url = 'https://example.com/' + i; c.title = 'Example ' + i; c.pv = 1; }
        if (t === 'shape') { c.kind = 'rect'; c.h = 120; c.text = 'Shape ' + i; c.stroke = '#1e1e1e'; c.fill = 'none'; }
        S.cards[id] = c;
      }
      // frame recorder: rAF gaps while an action runs
      window.__frames = () => { const f = []; let last = performance.now(), on = true; const tick = t => { f.push(t - last); last = t; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick); return () => { on = false; return f; }; };
      window.__cards = () => document.querySelectorAll('#canvas .card').length;
    }, n);
    const row = {};
    const measure = async (name, fn, settle = 900) => {
      await p.evaluate(() => { window.__stop = __frames(); window.__t0 = performance.now(); });
      const ms = await fn();
      await sleep(settle);
      const f = await p.evaluate(() => __stop());
      row[name] = { ms: Math.round(ms), worst: Math.round(Math.max(0, ...f)), over50: f.filter(x => x > 50).length };
    };
    await measure('open board (first render)', () => p.evaluate(async n => { const t0 = performance.now(); openBoard('perf'); while (__cards() < n) await new Promise(r => setTimeout(r, 4)); return performance.now() - t0; }, n));
    await measure('re-render', () => p.evaluate(() => { const t0 = performance.now(); render(); return performance.now() - t0; }), 400);
    await measure('drag a card 2 s', async () => {
      const r = await p.evaluate(() => { const e = document.querySelector('#canvas .card[data-id="p1"]'); e.scrollIntoView({ block: 'center', inline: 'center' }); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + 8]; });
      await sleep(200); const t0 = Date.now(); await p.mouse.move(r[0], r[1]); await p.mouse.down();
      for (let i = 0; Date.now() - t0 < 2000; i++) { await p.mouse.move(r[0] + Math.sin(i / 6) * 200, r[1] + Math.cos(i / 6) * 120); await sleep(16); }
      await p.mouse.up(); return Date.now() - t0;
    }, 300);
    await measure('Fit glide', () => p.evaluate(async () => { const t0 = performance.now(); const r = zoomFit(); if (r && r.then) await r; return performance.now() - t0; }));
    await measure('open a board card', () => p.evaluate(async () => { const t0 = performance.now(); openBoard('inner'); while (!document.querySelector('#canvas .card[data-id="in0"]')) await new Promise(r => setTimeout(r, 4)); return performance.now() - t0; }));
    for (const [k, v] of Object.entries(row)) ((all[n] = all[n] || {})[k] = all[n][k] || []).push(v);
    await ctx.close();
  }
  const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const out = {};
  for (const n of Object.keys(all)) for (const [k, vs] of Object.entries(all[n])) (out[n] = out[n] || {})[k] = { ms: med(vs.map(v => v.ms)), worst: med(vs.map(v => v.worst)), over50: med(vs.map(v => v.over50)) };
  console.log('cards | action | ms | slowest frame | frames > 50 ms');
  for (const n of Object.keys(out)) for (const [k, v] of Object.entries(out[n])) console.log(`${n} | ${k} | ${v.ms} | ${v.worst} | ${v.over50}${v.over50 ? '  ⚠' : ''}`);
  console.log('JSON ' + JSON.stringify(out));
  await b.close();
})();
