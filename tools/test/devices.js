// #103: phone and tablet pass. At 390 and 768 wide: the card bar stays one row inside the screen, the ··· menu and the
// Style popover open as bottom sheets only as tall as their content (60% at most), a long press on a card opens ···,
// and nothing scrolls sideways. Usage: node test/devices.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  for (const width of [390, 768]) {
    const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
    await p.setViewport({ width, height: width < 400 ? 844 : 1024, hasTouch: true, isMobile: width < 400 });
    await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
    const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, `${width}: ${name}`, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, `${width}: ${name}`, e.message]); } };
    const ev = (f, ...a) => p.evaluate(f, ...a);
    const id = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Phone', x: 40, y: 40 }); openBoard(bd.id); setZoom(1);
      const n = makeCard('note', bd.id, { x: 40, y: 140, text: 'A note to press' }); await saveNow(); render(); const w = $('#wrap'); w.scrollLeft = 0; w.scrollTop = 0; return n.id; });
    await sleep(500);
    const sheet = sel => ev(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
      return { h: Math.round(r.height), content: e.scrollHeight, bottomGap: Math.round(innerHeight - r.bottom), left: Math.round(r.left), right: Math.round(innerWidth - r.right), vh: innerHeight }; }, sel);
    const okSheet = s => s && s.bottomGap <= 1 && s.left >= 0 && s.right >= 0 && s.h <= Math.ceil(s.vh * 0.6) + 1 && (s.content - s.h <= 8 || s.h >= Math.floor(s.vh * 0.6) - 1);
    await check('the card bar is one row and inside the screen', async () => {
      await ev(i => select(i), id); await sleep(400);
      const r = await ev(i => { const tb = document.querySelector(`.card[data-id="${i}"] > .ctb`), r = tb.getBoundingClientRect(), mids = [...tb.children].filter(c => c.offsetWidth).map(c => { const q = c.getBoundingClientRect(); return (q.top + q.bottom) / 2; });
        return { left: r.left, right: r.right, vw: innerWidth, rows: Math.max(...mids) - Math.min(...mids) <= 4 ? 1 : 2, h: Math.round(r.height) }; }, id); // one row: every item shares one centre line
      if (!(r.left >= 0 && r.right <= r.vw && r.rows === 1)) throw new Error(JSON.stringify(r)); return true; });
    await check('··· opens as a bottom sheet, as tall as its content (60% at most)', async () => {
      await ev(i => document.querySelector(`.card[data-id="${i}"] > .ctb .tbmore`).click(), id); await sleep(500);
      const s = await sheet('.pop.sheetpop'); await p.keyboard.press('Escape'); await ev(() => document.querySelectorAll('.pop').forEach(x => x.remove())); await sleep(300);
      if (!okSheet(s)) throw new Error(JSON.stringify(s)); return true; });
    await check('Style opens as a bottom sheet, as tall as its content (60% at most)', async () => {
      await ev(i => { select(i); }, id); await sleep(300); await ev(i => document.querySelector(`.card[data-id="${i}"] > .ctb .tbstyle`).click(), id); await sleep(500);
      const s = await sheet('#stylePanel'); await ev(() => typeof closeStyle === 'function' && closeStyle()); await sleep(300);
      if (!okSheet(s)) throw new Error(JSON.stringify(s)); return true; });
    await check('a long press (touch, held still) on a card opens its ··· menu', async () => {
      await ev(() => { select(null); document.querySelectorAll('.pop').forEach(x => x.remove()); }); await sleep(300);
      const c = await ev(i => { const r = document.querySelector(`.card[data-id="${i}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
      await p.touchscreen.touchStart(c.x, c.y); await sleep(750); const open = await ev(() => !!document.querySelector('.pop.sheetpop [role="menu"]')); await p.touchscreen.touchEnd(); await sleep(300);
      await ev(() => document.querySelectorAll('.pop').forEach(x => x.remove()));
      if (!open) throw new Error('no menu after a 750 ms press'); return true; });
    await check('a short tap does not open ···', async () => {
      const c = await ev(i => { const r = document.querySelector(`.card[data-id="${i}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
      await p.touchscreen.touchStart(c.x, c.y); await sleep(120); await p.touchscreen.touchEnd(); await sleep(700);
      return ev(() => !document.querySelector('.pop.sheetpop')); });
    await check('nothing scrolls sideways', () => ev(() => document.scrollingElement.scrollWidth <= document.scrollingElement.clientWidth + 1));
    await p.close();
  }
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
