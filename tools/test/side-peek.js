// #86: side peek — Alt+click a note opens it on the right; editing there changes the card; the board area shrinks;
// Esc closes; a board shows its cards with Open; the right-click menu has it; width stays in 320–720 px.
// Usage: node test/side-peek.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.removeItem('ideaspace.peekWidth'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => {
    const bd = makeCard('board', firstSpace(), { title: 'Peek', x: 100, y: 100 }); openBoard(bd.id);
    const n = makeCard('note', bd.id, { x: 140, y: 140, text: 'First idea' });
    const sub = makeCard('board', bd.id, { title: 'Inside', x: 480, y: 140 });
    makeCard('note', sub.id, { x: 0, y: 0, text: 'Deep note' }); makeCard('note', sub.id, { x: 300, y: 200, text: 'Another' });
    await saveNow(); render(); return { note: n.id, sub: sub.id, board: bd.id };
  });
  await sleep(600);
  const center = id => ev(id => { const r = document.querySelector(`#canvas .card[data-id="${id}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 40)]; }, id);
  const wrapW = () => ev(() => Math.round($('#wrap').getBoundingClientRect().width));
  const altClick = async id => { const [x, y] = await center(id); await p.keyboard.down('Alt'); await p.mouse.click(x, y); await p.keyboard.up('Alt'); };

  let w0;
  await check('Alt+click a note opens the side peek on the right (40% wide), and the board area gets narrower by that much', async () => {
    w0 = await wrapW(); await altClick(ids.note); await sleep(800);
    const st = await ev(() => { const e = $('#peek'); if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), title: e.querySelector('.pkhead b').textContent, field: !!e.querySelector('textarea.pktext'), focus: document.activeElement === e.querySelector('textarea.pktext') }; });
    const w1 = await wrapW();
    if (!(st && st.w === 520 && st.right === 1300 && st.field && st.focus && Math.abs((w0 - w1) - 520) <= 2)) throw new Error(JSON.stringify({ st, w0, w1 })); return true; });

  await check('Typing in the peek changes the card on the board (and it is saved)', async () => {
    await p.keyboard.press('End'); await p.keyboard.type(' — grown in the peek'); await sleep(500);
    const st = await ev(id => ({ data: S.cards[id].text, shown: (document.querySelector(`#canvas .card[data-id="${id}"]`) || {}).textContent || '' }), ids.note);
    const saved = await ev(async id => { await saveNow(); const s = await store.load(); return s.cards[id].text; }, ids.note);
    if (!(/grown in the peek/.test(st.data) && /grown in the peek/.test(saved))) throw new Error(JSON.stringify({ st, saved })); return true; });

  await check('Esc closes it, the board gets its width back, and focus returns to the card', async () => {
    await p.keyboard.press('Escape'); await sleep(700);
    const st = await ev(id => ({ open: !!$('#peek'), focus: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.id === id }), ids.note);
    const w = await wrapW();
    if (!(!st.open && st.focus && Math.abs(w - w0) <= 2)) throw new Error(JSON.stringify({ st, w, w0 })); return true; });

  await check('A board card in the peek shows its cards as a small scrollable map, with an Open button that opens it', async () => {
    await altClick(ids.sub); await sleep(800);
    const st = await ev(() => { const e = $('#peek'); return e && { minis: e.querySelectorAll('.pkmap > *').length, open: [...e.querySelectorAll('button')].some(x => x.textContent === 'Open board'), title: e.querySelector('.pkhead b').textContent }; });
    if (!(st && st.minis === 2 && st.open && st.title === 'Inside')) throw new Error(JSON.stringify(st));
    await ev(() => [...$('#peek').querySelectorAll('button')].find(x => x.textContent === 'Open board').click()); await sleep(900);
    const now = await ev(() => ({ board: S.ui && S.ui.board || (typeof curBoard !== 'undefined' ? curBoard : null), peek: !!$('#peek') }));
    const here = await ev(id => document.querySelectorAll('#canvas .card').length && [...document.querySelectorAll('#canvas .card')].every(c => S.cards[c.dataset.id].board === id), ids.sub);
    if (!(here && !now.peek)) throw new Error(JSON.stringify({ now, here }));
    await ev(id => openBoard(id), ids.board); await sleep(700); return true; });

  await check('Right-click menu → “Open in side peek”', async () => {
    const [x, y] = await center(ids.note); await p.mouse.click(x, y, { button: 'right' }); await sleep(400);
    const has = await ev(() => [...document.querySelectorAll('.cardmenu .cmi')].some(b => b.textContent.includes('Open in side peek')));
    await ev(() => [...document.querySelectorAll('.cardmenu .cmi')].find(b => b.textContent.includes('Open in side peek')).click()); await sleep(700);
    if (!(has && (await ev(() => !!$('#peek'))))) throw new Error('menu ' + has); return true; });

  await check('The edge resizes it (arrow keys), never below 320 or above 720 px, and the width is remembered', async () => {
    await ev(() => $('#peek .pkgrip').focus());
    for (let i = 0; i < 30; i++) await p.keyboard.press('ArrowRight'); const min = await ev(() => Math.round($('#peek').getBoundingClientRect().width));
    for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowLeft'); const max = await ev(() => Math.round($('#peek').getBoundingClientRect().width));
    await p.keyboard.press('Escape'); await sleep(500); await altClick(ids.note); await sleep(700);
    const again = await ev(() => Math.round($('#peek').getBoundingClientRect().width));
    if (!(min === 320 && max === 720 && again === 720)) throw new Error(JSON.stringify({ min, max, again })); return true; });

  await check('Shift+click still adds to the selection (it does not open the peek)', async () => {
    await ev(() => closePeek()); await sleep(500);
    const [x, y] = await center(ids.sub); await p.keyboard.down('Shift'); await p.mouse.click(x, y); await p.keyboard.up('Shift'); await sleep(400);
    const st = await ev(() => ({ peek: !!$('#peek') })); if (st.peek) throw new Error(JSON.stringify(st)); return true; });

  await check('Phone width: the peek covers the screen and × closes it', async () => {
    await p.keyboard.press('Escape'); await p.setViewport({ width: 390, height: 800 }); await sleep(700);
    await ev(id => openPeek(id), ids.note); await sleep(700);
    const w = await ev(() => Math.round($('#peek').getBoundingClientRect().width));
    await p.click('#peek .pkclose'); await sleep(600); const open = await ev(() => !!$('#peek'));
    if (!(w === 390 && !open)) throw new Error(JSON.stringify({ w, open })); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
