// #126 (VISION 7a): frames per second on a 100-card board: wheel zoom, card drag, tool switch, menu. A measurement, not a pass/fail test.
// Uses the real graphics chip (a hidden Chrome draws in software otherwise). Run it alone on a quiet computer.
// Usage: node test/fps.js [appUrl]
const puppeteer = require('puppeteer-core'), sleep = ms => new Promise(r => setTimeout(r, ms)), APP = process.argv[2] || 'http://localhost:8765/app/';
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage(); await p.setViewport({ width: 1300, height: 860 });
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 });
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'fps' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 400)); for (let i = 0; i < 100; i++) makeCard(['note', 'todo', 'link'][i % 3], cur, { x: 60 + (i % 10) * 320, y: 60 + Math.floor(i / 10) * 220, text: 'Card ' + i, title: 'Card ' + i }); save(); render(); setZoom(1);
    window.F = { on() { this.f = []; let l = 0; const s = t => { if (l) this.f.push(t - l); l = t; this.r = requestAnimationFrame(s); }; this.r = requestAnimationFrame(s); }, off() { cancelAnimationFrame(this.r); const f = this.f, sum = f.reduce((a, x) => a + x, 0); return { fps: Math.round(f.length * 1000 / sum), worst: Math.round(Math.max(...f)) }; } }; }); await sleep(1500);
  const box = await p.evaluate(() => { const r = $('#wrap').getBoundingClientRect(); return { x: r.x + 500, y: r.y + 300 }; });
  const run = async (name, f, rest) => { const v = []; for (let i = 0; i < 2; i++) { await p.evaluate(() => F.on()); await f(i); v.push(await p.evaluate(() => F.off())); if (rest) await rest(); await sleep(400); } v.sort((a, c) => a.fps - c.fps); console.log(`${name.padEnd(13)} ${String(v[0].fps).padStart(3)} fps, slowest frame ${v[0].worst} ms`); };
  await run('wheel zoom', async () => { await p.mouse.move(box.x, box.y); await p.keyboard.down('Control'); for (let i = 0; i < 24; i++) { await p.mouse.wheel({ deltaY: i < 12 ? 60 : -60 }); await sleep(30); } await p.keyboard.up('Control'); }, () => p.evaluate(() => setZoom(1)));
  await run('drag a card', async () => { const c = await p.evaluate(() => { const w = $('#wrap'); w.scrollLeft = 0; w.scrollTop = 0; const r = document.querySelectorAll('.card')[0].getBoundingClientRect(); return { x: r.right - 6, y: r.y + 5 }; }); await p.mouse.move(c.x, c.y); await p.mouse.down(); for (let i = 1; i <= 40; i++) { await p.mouse.move(c.x + i * 6, c.y + i * 4); await sleep(12); } await p.mouse.up(); });
  await run('switch tool', async () => { for (const t of ['map', 'board', 'page', 'board']) { await p.click(`#viewSwitch [data-tool-tab="${t}"]`); await sleep(450); } });
  await run('open a menu', async () => { for (let i = 0; i < 3; i++) { await p.click('#moreBtn'); await sleep(300); await p.keyboard.press('Escape'); await sleep(250); } });
  await b.close();
})();
