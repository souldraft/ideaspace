// Operations in a real browser: undo/redo through the op log, other tabs, the log itself, and the fallback.
// Usage: node test/operations.js [appUrl]   (serve the repo root on port 8765 first)
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/';
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  const ctx = await b.createBrowserContext();
  const page = async () => {
    const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
    await p.setViewport({ width: 1300, height: 820 });
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
    await p.goto(APP + '#b=home', { waitUntil: 'load' }); await sleep(1500);
    return p;
  };
  const p = await page();
  const count = pg => pg.evaluate(() => Object.values(S.cards).filter(c => c.board === 'home' && !c.trashed).length);

  await check('Undo runs on operations (the engine is on)', async () => p.evaluate(() => !!ENGINE && !UNDO.length));
  await check('Three separate edits undo one at a time, then redo', async () => {
    const n0 = await count(p);
    for (let i = 0; i < 3; i++) { await p.evaluate(i => { makeCard('note', 'home', { x: 700 + i * 30, y: 400, text: 'op ' + i }); save(); render(); checkpoint(); }, i); await sleep(150); }
    const n3 = await count(p);
    await p.evaluate(() => undo()); await sleep(150); const u1 = await count(p);
    await p.evaluate(() => undo()); await sleep(150); const u2 = await count(p);
    await p.evaluate(() => redo()); await sleep(150); const r1 = await count(p);
    if (!(n3 === n0 + 3 && u1 === n0 + 2 && u2 === n0 + 1 && r1 === n0 + 2)) throw new Error([n0, n3, u1, u2, r1].join(',')); return true;
  });
  await check('Typing in a note is one undo step (until the pause), and undo restores the old text', async () => {
    const id = await p.evaluate(() => { const c = makeCard('note', 'home', { x: 640, y: 120, text: '' }); save(); render(); checkpoint(); return c.id; });
    await sleep(200);
    await p.evaluate(id => { S.cards[id].text = 'h'; save(); S.cards[id].text = 'he'; save(); S.cards[id].text = 'hello'; save(); }, id);
    await sleep(500);
    await p.evaluate(() => undo()); await sleep(200);
    return (await p.evaluate(id => S.cards[id] && S.cards[id].text, id)) === '';
  });
  await check('Deleting a picture card and undoing brings the picture back', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const id = await p.evaluate(png => { const c = makeCard('image', 'home', { x: 900, y: 500, src: png }); save(); render(); checkpoint(); return c.id; }, png);
    await sleep(300);
    await p.evaluate(id => { delete S.cards[id]; save(); render(); checkpoint(); }, id); await sleep(300);
    await p.evaluate(() => undo()); await sleep(300);
    return (await p.evaluate(id => S.cards[id] && S.cards[id].src, id)) === png;
  });
  await check('Undo button is enabled while there is something to undo', async () => p.evaluate(() => !document.querySelector('#undoBtn').disabled));
  await check('Every change is in the operation log, with undo/redo marked', async () => {
    const txs = await p.evaluate(async () => (await store.v2.txs()).map(t => t.origin));
    if (!(txs.filter(o => o === 'edit').length >= 6 && txs.includes('undo') && txs.includes('redo'))) throw new Error(txs.join(',')); return true;
  });

  await check('Version history › Recent changes lists the steps; “Go back to before this” works and can be undone', async () => {
    const before = await p.evaluate(() => JSON.stringify(Object.keys(S.cards).sort()));
    await p.evaluate(() => { makeCard('note', 'home', { x: 500, y: 300, text: 'to be undone by history' }); save(); render(); checkpoint(); }); await sleep(400);
    await p.evaluate(() => openHistory()); await sleep(800);
    const rows = await p.evaluate(() => [...document.querySelectorAll('.hist.recent .hrow b')].map(b => b.textContent));
    if (process.argv[3]) await p.screenshot({ path: require('path').join(process.argv[3], 'recent-changes.png') });
    if (rows[0] !== 'Added 1 card' || rows.length < 5) throw new Error(rows.join(' | '));
    await p.evaluate(() => { window.confirm = () => true; document.querySelector('.hist.recent .hrow .btn').click(); }); await sleep(900);
    const back = await p.evaluate(() => JSON.stringify(Object.keys(S.cards).sort()));
    await p.evaluate(() => undo()); await sleep(400);
    const again = await p.evaluate(() => Object.values(S.cards).some(c => c.text === 'to be undone by history'));
    if (back !== before || !again) throw new Error('went back: ' + (back === before) + ', undo: ' + again); return true;
  });

  const p2 = await page();
  await check('Another tab gets the change as operations, without reloading', async () => {
    await p2.evaluate(() => { window.__marker = 'still here'; });
    await p.evaluate(() => { makeCard('note', 'home', { x: 300, y: 650, text: 'from the first tab' }); save(); render(); checkpoint(); });
    await sleep(900);
    return p2.evaluate(() => window.__marker === 'still here' && Object.values(S.cards).some(c => c.text === 'from the first tab'));
  });
  await check('…the other tab can’t undo the first tab’s change', async () => p2.evaluate(() => !ENGINE.canUndo));
  await check('…and while someone types in the other tab, the change waits until they stop', async () => {
    const id = await p2.evaluate(() => { const c = Object.values(S.cards).find(c => c.text === 'from the first tab'); return c.id; });
    await p2.evaluate(id => { const t = document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`); t.focus(); }, id);
    await p.evaluate(() => { makeCard('note', 'home', { x: 300, y: 760, text: 'second change' }); save(); render(); checkpoint(); });
    await sleep(1000);
    const during = await p2.evaluate(() => Object.values(S.cards).some(c => c.text === 'second change'));
    await p2.evaluate(() => document.activeElement.blur()); await sleep(1200);
    const after = await p2.evaluate(() => Object.values(S.cards).some(c => c.text === 'second change'));
    return !during && after;
  });
  await check('Both tabs end with the same boards', async () => {
    const a = await p.evaluate(() => JSON.stringify(Object.keys(S.cards).sort())), c = await p2.evaluate(() => JSON.stringify(Object.keys(S.cards).sort()));
    return a === c;
  });
  await check('After a reload, everything done above is still there', async () => {
    const before = await p.evaluate(() => Object.keys(S.cards).length);
    await p.reload({ waitUntil: 'load' }); await sleep(1500);
    return (await p.evaluate(() => Object.keys(S.cards).length)) === before;
  });
  if (p.errors.length || p2.errors.length) results.push([false, 'No script errors', [...p.errors, ...p2.errors].join(' | ')]);
  await ctx.close();

  /* If the new modules can't load, undo still works the old way */
  {
    const c2 = await b.createBrowserContext(), q = await c2.newPage();
    await q.setRequestInterception(true);
    q.on('request', r => (/\/js\/(bridge|ops|store|model|io)\//.test(r.url()) || /bridge\.js/.test(r.url()) ? r.abort() : r.continue()));
    await q.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
    await q.goto(APP + '#b=home', { waitUntil: 'load' }); await sleep(7000);
    await check('Without the new modules: the app opens and undo works the old way', async () => {
      const n0 = await q.evaluate(() => (ENGINE === null) && Object.keys(S.cards).length);
      await q.evaluate(() => { makeCard('note', 'home', { x: 700, y: 400, text: 'x' }); save(); render(); checkpoint(); }); await sleep(200);
      await q.evaluate(() => undo()); await sleep(200);
      return n0 > 0 && (await q.evaluate(() => Object.keys(S.cards).length)) === n0;
    });
    await c2.close();
  }

  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
