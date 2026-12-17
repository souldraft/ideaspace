// #110: the selected card's bar never covers another card's text (above if free, else below, else the side that
// covers less) and moves with the card when the board pans. Usage: node test/bar-place.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Bars', x: 60, y: 60 }); openBoard(bd.id); setZoom(1);
    const a = makeCard('note', bd.id, { x: 300, y: 300, text: 'Upper note\nwith a second line\nand a third' }); await saveNow(); render(); await new Promise(r => setTimeout(r, 300));
    const ha = document.querySelector(`.card[data-id="${a.id}"]`).offsetHeight;
    const c = makeCard('note', bd.id, { x: 300, y: 300 + ha + 40, text: 'Lower note\nsecond line' }); await saveNow(); render();
    const w = $('#wrap'); w.scrollLeft = 0; w.scrollTop = 0; return { a: a.id, b: c.id }; });
  await sleep(500);
  const hit = (sel, other) => ev(([sel, other]) => { select(null); select(sel); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
    const t = document.querySelector(`.card[data-id="${sel}"] > .ctb`).getBoundingClientRect(), o = document.querySelector(`.card[data-id="${other}"]`), txt = o.getBoundingClientRect() /* the whole card, stricter than its text */, me = document.querySelector(`.card[data-id="${sel}"]`).getBoundingClientRect();
    const inter = (x, y) => Math.max(0, Math.min(x.right, y.right) - Math.max(x.left, y.left)) * Math.max(0, Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top));
    r({ overOther: inter(t, txt), overSelf: inter(t, me), below: document.querySelector(`.card[data-id="${sel}"]`).classList.contains('ctb-below') }); }))); }, [sel, other]);
  await check('Select the lower note: its bar does not cover the upper note at all (or itself)', async () => { const r = await hit(ids.b, ids.a); if (r.overOther || r.overSelf) throw new Error(JSON.stringify(r)); return true; });
  await check('Select the upper note: its bar does not cover the lower note at all (or itself)', async () => { const r = await hit(ids.a, ids.b); if (r.overOther || r.overSelf) throw new Error(JSON.stringify(r)); return true; });
  await check('Pan by 200 px: the bar and the card move by the same amount (within 1 px), in the same frame', async () => {
    const pos = () => ev(id => { const t = document.querySelector(`.card[data-id="${id}"] > .ctb`).getBoundingClientRect(), c = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [t.left, t.top, c.left, c.top]; }, ids.a);
    const a = await pos(); const b2 = await ev(id => { const w = $('#wrap'); w.scrollLeft += 200; w.scrollTop += 100; const t = document.querySelector(`.card[data-id="${id}"] > .ctb`).getBoundingClientRect(), c = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [t.left, t.top, c.left, c.top]; }, ids.a);
    const d = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2], b2[3] - a[3]];
    if (!(Math.abs(d[0] - d[2]) <= 1 && Math.abs(d[1] - d[3]) <= 1 && Math.abs(d[2]) > 100)) throw new Error(JSON.stringify(d)); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
