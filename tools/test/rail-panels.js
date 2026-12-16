// #63: rail panels open beside their button and never cover work. Usage: node test/rail-panels.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  // a test board with a card at its top-left
  const cardId = await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Panel test' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); const c = makeCard('note', bd.id, { x: 40, y: 30, text: 'Top-left note' }); save(); render(); $('#wrap').scrollTo(0, 0); return c.id; });
  await sleep(400);
  const geo = () => p.evaluate(id => { const pop = document.querySelector('.pop.railpop'); if (!pop) return null; const r = pop.getBoundingClientRect(), rail = document.querySelector('#tools').getBoundingClientRect(), btn = document.querySelector('#bgTool').getBoundingClientRect(), card = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(), ptr = getComputedStyle(pop, '::after');
    const ptrAt = pop.dataset.ptr === 'left' ? r.top + parseFloat(pop.style.getPropertyValue('--ptr')) : r.left + parseFloat(pop.style.getPropertyValue('--ptr'));
    return { side: pop.dataset.ptr, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, railR: rail.right, railT: rail.top, btnT: btn.top, btnB: btn.bottom, btnL: btn.left, btnR: btn.right, ptrAt, ptrShown: ptr.content !== 'none',
      overCard: !(r.right <= card.left || r.left >= card.right || r.bottom <= card.top || r.top >= card.bottom), W: innerWidth, H: innerHeight,
      scrim: !!document.querySelector('.modal-bg'), tiles: [...pop.querySelectorAll('.bgsw')].map(t => Math.round(t.getBoundingClientRect().width)), rows: pop.querySelectorAll('.bgrow').length }; }, cardId);
  await check('The Canvas panel opens 8px right of the rail, pointing at its button, without covering the top-left card or dimming the board', async () => {
    await p.click('#bgTool'); await sleep(500); const g = await geo();
    const ok = g && g.side === 'left' && Math.abs(g.l - (g.railR + 8)) <= 1 && g.ptrAt >= g.btnT && g.ptrAt <= g.btnB && g.ptrShown && !g.overCard && !g.scrim;
    if (!ok) throw new Error(JSON.stringify(g)); return true; });
  await check('It is compact: at most 300px wide, one row of 40px texture tiles', async () => {
    const g = await geo(); if (!(g.w <= 300 && g.rows === 1 && g.tiles.length === 6 && g.tiles.every(x => x === 40))) throw new Error(JSON.stringify(g)); return true; });
  await check('The Light/Dark switch shows the other row without changing the board', async () => {
    const before = await p.evaluate(() => JSON.stringify(canvasBgOf(cur)));
    const other = await p.evaluate(() => { const on = document.querySelector('.bgtone .pbtn.on').textContent; return on === 'Dark' ? 'Light' : 'Dark'; });
    await p.evaluate(t => [...document.querySelectorAll('.bgtone .pbtn')].find(b => b.textContent === t).click(), other); await sleep(250);
    const r = await p.evaluate(() => ({ tone: document.querySelector('.bgsw').dataset.tone, bg: JSON.stringify(canvasBgOf(cur)), pops: document.querySelectorAll('.pop').length }));
    if (!(r.tone === other.toLowerCase() && r.bg === before && r.pops === 1)) throw new Error(JSON.stringify({ r, before, other })); return true; });
  await check('Esc closes it (with a short fade) and focus returns to the Canvas button', async () => {
    await p.keyboard.press('Escape'); await sleep(400);
    const r = await p.evaluate(() => ({ open: !!document.querySelector('.pop'), focus: document.activeElement && document.activeElement.id })); if (!(r.open === false && r.focus === 'bgTool')) throw new Error(JSON.stringify(r)); return true; });
  await check('Clicking the same rail button again closes it; a click outside closes it', async () => {
    await p.click('#bgTool'); await sleep(400); const a = await p.evaluate(() => !!document.querySelector('.pop.railpop'));
    await p.click('#bgTool'); await sleep(400); const bOpen = await p.evaluate(() => !!document.querySelector('.pop'));
    await p.click('#bgTool'); await sleep(400); await p.mouse.click(900, 700); await sleep(400); const cOpen = await p.evaluate(() => !!document.querySelector('.pop'));
    if (!(a && !bOpen && !cOpen)) throw new Error(JSON.stringify({ a, bOpen, cOpen })); return true; });
  await check('At 600px window height the panel stays fully on screen', async () => {
    await p.setViewport({ width: 1300, height: 600 }); await sleep(300); await p.click('#bgTool'); await sleep(500); const g = await geo();
    await p.keyboard.press('Escape'); await sleep(300);
    if (!(g && g.t >= 0 && g.b <= g.H && g.l >= 0 && g.r <= g.W)) throw new Error(JSON.stringify(g)); return true; });
  await check('Narrow window (rail along the bottom): it opens above the rail, pointing down at its button, inside the window', async () => {
    await p.setViewport({ width: 636, height: 600 }); await sleep(400); await p.click('#bgTool'); await sleep(500); const g = await geo();
    await p.keyboard.press('Escape'); await sleep(300); await p.setViewport({ width: 1300, height: 860 }); await sleep(300);
    if (!(g && g.side === 'down' && g.b <= g.railT - 6 && g.ptrAt >= g.btnL && g.ptrAt <= g.btnR && g.t >= 0 && g.l >= 0 && g.r <= g.W)) throw new Error(JSON.stringify(g)); return true; });
  await check('A real dialog gets only a faint scrim (ink at 6%)', async () => {
    await p.evaluate(() => openSettings()); await sleep(300); const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.modal-bg')).backgroundColor);
    await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.modal-bg').forEach(x => x.remove()));
    if (bg !== 'rgba(20, 17, 15, 0.06)') throw new Error(bg); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
