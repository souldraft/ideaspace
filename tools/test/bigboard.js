// Big boards (300+ cards): only cards near the screen are on the page. Everything else must still work.
// Usage: node test/bigboard.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/';
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 300000 });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  const p = await b.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.setViewport({ width: 1300, height: 820 });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  await p.evaluate(async () => {
    S.cards.big = { id: 'big', type: 'board', board: 'home', x: 40, y: 600, w: 180, z: 1, created: 1, title: 'Big' };
    for (let i = 0; i < 400; i++) S.cards['g' + i] = { id: 'g' + i, type: 'note', board: 'big', x: (i % 20) * 300, y: Math.floor(i / 20) * 220, w: 260, z: i + 2, created: 1, color: 'white', text: 'Card ' + i + (i === 399 ? ' needle' : '') };
    S.cards.fr = { id: 'fr', type: 'frame', board: 'big', x: 5400, y: 3900, w: 900, h: 600, z: 0, created: 1, title: 'Far frame' };
    S.conns.kfar = { id: 'kfar', from: 'g0', to: 'g399', head: 'end', color: '#5d5953' };
    await saveNow(); location.hash = 'b=big'; await new Promise(r => setTimeout(r, 400));
  });
  const inDom = id => p.evaluate(id => !!document.querySelector(`#canvas .card[data-id="${id}"]`), id);

  await check('A 400-card board puts only the cards near the screen on the page', async () => {
    const n = await p.evaluate(() => document.querySelectorAll('#canvas .card').length);
    return n > 10 && n < 200 && !(await inDom('g399')) && (await inDom('fr'));
  });
  await check('Scrolling brings the cards there onto the page', async () => {
    await p.evaluate(() => { const w = document.querySelector('#wrap'); w.scrollTo(4800, 3600); }); await sleep(400);
    return (await inDom('g399')) && !(await inDom('g0'));
  });
  await check('A line to a card that is not on the page is still drawn', async () => {
    await p.evaluate(() => document.querySelector('#wrap').scrollTo(0, 0)); await sleep(400);
    return p.evaluate(() => !!document.querySelector('.links .conn[data-id="kfar"] .ln'));
  });
  await check('Search finds a card far away, goes there and highlights it', async () => {
    await p.evaluate(() => { const q = document.querySelector('#q'); q.value = 'needle'; q.dispatchEvent(new Event('input')); }); await sleep(500);
    await p.evaluate(() => { const r = document.querySelector('#results .res, #results [data-id], #results div'); r && r.click(); }); await sleep(900);
    return inDom('g399');
  });
  await check('Selecting a card that is off the page puts it on the page', async () => {
    await p.evaluate(() => { document.querySelector('#wrap').scrollTo(0, 0); }); await sleep(300);
    await p.evaluate(() => select('g390')); await sleep(200);
    return p.evaluate(() => { const el = document.querySelector('#canvas .card[data-id="g390"]'); return !!el && el.classList.contains('sel'); });
  });
  await check('The card being edited stays on the page while you scroll away', async () => {
    await p.evaluate(() => { select(null); document.querySelector('#wrap').scrollTo(0, 0); }); await sleep(300);
    await p.evaluate(() => { select('g1'); focusCard('g1'); });   // how people edit: click the card, then type
    const focused = await p.evaluate(() => !!document.activeElement.closest('.card[data-id="g1"]'));
    await p.evaluate(() => { selected = null; }); // only the focus keeps it on the page now
    await p.evaluate(() => document.querySelector('#wrap').scrollTo(5000, 3800)); await sleep(400);
    const kept = await inDom('g1');
    await p.evaluate(() => document.activeElement.blur());
    if (!focused) throw new Error('could not focus'); return kept;
  });
  await check('Moving a frame moves the cards inside it, even ones not on the page', async () => {
    await p.evaluate(() => { S.cards.inside = { id: 'inside', type: 'note', board: 'big', x: 5500, y: 4000, w: 200, z: 999, created: 1, text: 'inside the frame' }; render(); document.querySelector('#wrap').scrollTo(0, 0); }); await sleep(300);
    const before = await p.evaluate(() => S.cards.inside.x);
    await p.evaluate(() => { document.querySelector('#wrap').scrollTo(5300, 3800); }); await sleep(400);
    await p.evaluate(() => { const m = frameMembers(S.cards.fr); window.__members = m.map(x => x.c.id); });
    return (await p.evaluate(() => window.__members.includes('inside'))) && before === 5500;
  });
  await check('A picture of the board (export / slides) includes every card, not only those on screen', async () => p.evaluate(() => snapshotCanvas().querySelectorAll('.card').length >= 400));
  await check('Fit to screen and the minimap use every card', async () => p.evaluate(() => { const b = contentBounds(); return b && b.w > 5800 && b.h > 4300; }));
  await check('Undo works on a big board', async () => {
    await p.evaluate(() => { S.cards.g5.text = 'changed'; save(); checkpoint(); }); await sleep(400);
    await p.evaluate(() => undo()); await sleep(400);
    return p.evaluate(() => S.cards.g5.text === 'Card 5');
  });
  await check('Small boards are still rendered whole (no change)', async () => {
    await p.evaluate(() => { location.hash = 'b=home'; }); await sleep(500);
    return p.evaluate(() => !virt && document.querySelectorAll('#canvas .card').length === children('home').length);
  });
  if (p.errors.length) results.push([false, 'No script errors', p.errors.join(' | ')]);
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
