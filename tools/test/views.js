// The ⋯ menu's "Make a … from this board", the tool switcher at phone width, and slides moving to decks. Usage: node test/views.js [appUrl] [screenshotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const saveNowP = async p => { await p.evaluate(async () => { saveNow(); await saveChain; }); };

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  const p = await b.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  await p.setViewport({ width: 1300, height: 820 });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  await p.evaluate(async () => {
    S.cards.mm = { id: 'mm', type: 'board', board: 'home', x: 900, y: 300, w: 180, z: 1, created: 1, title: 'Trip plan', icon: '🧭' };
    const add = (id, x, y, text, extra = {}) => { S.cards[id] = Object.assign({ id, type: 'note', board: 'mm', x, y, w: 220, z: 5, created: 1, color: 'white', text }, extra); };
    add('root', 60, 300, 'Summer trip', { color: 'yellow' });
    add('t1', 400, 120, 'Where to go'); add('t2', 400, 320, 'Budget'); add('t3', 400, 520, 'Packing');
    add('t11', 740, 60, 'Lisbon'); add('t12', 740, 180, 'Porto'); add('t21', 740, 320, 'Flights');
    add('loose', 60, 700, 'Not connected');
    S.cards.sl = { id: 'sl', type: 'frame', board: 'mm', x: 1100, y: 600, w: 600, h: 340, z: 0, created: 1, order: 1, title: 'Slide 1' };
    add('ins', 1150, 680, 'Inside the slide');
    [['root', 't1'], ['root', 't2'], ['root', 't3'], ['t1', 't11'], ['t1', 't12'], ['t2', 't21']].forEach(([f, t], i) => { S.conns['e' + i] = { id: 'e' + i, from: f, to: t, head: 'end', color: '#5d5953' }; });
    await saveNow(); location.hash = 'b=mm'; await new Promise(r => setTimeout(r, 500));
  });

  await check('⋯ menu: Make an Outline / a Map / a Page from this board', async () => (await p.evaluate(() => [...document.querySelectorAll('#moreMenu .fbtn')].filter(b => getComputedStyle(b).display !== 'none' && (b.dataset.view || b.classList.contains('mkfrom'))).map(b => b.dataset.view || b.id).join(' · '))) === 'makeMapBtn · makeOutlineBtn · makePageBtn');
  await check('The old board Map, Outline and Page views are gone (the Map, Outline and Page tools replace them)', async () => p.evaluate(() =>
    !document.querySelector('#altView, #pageView, #pageBtn, #moreMenu [data-view=map], #moreMenu [data-view=outline], #moreMenu [data-view=page]')
    && typeof renderAlt === 'undefined' && typeof togglePage === 'undefined' && typeof boardModel === 'function' && typeof outlineKey === 'function'));
  await check('Phone width: the tool switcher fits', async () => {
    await p.setViewport({ width: 390, height: 800 }); await sleep(300);
    const r = await p.evaluate(() => { const s = document.querySelector('#viewSwitch').getBoundingClientRect(); return s.right <= innerWidth + 1 && s.left >= -1; });
    await p.setViewport({ width: 1300, height: 820 }); return r; });
  await check('Keyboard: Make a Map from this board can be reached in the ⋯ menu and pressed with Enter', async () => {
    await p.evaluate(() => { $('#moreBtn').click(); }); await p.focus('#moreMenu #makeMapBtn'); await p.keyboard.press('Enter'); await sleep(1200);
    const ok = await p.evaluate(() => tool === 'map' && !!MP.doc);
    await p.evaluate(() => setTool('board')); await sleep(400); return ok;
  });
  await check('Slides: speaker notes and a per-slide transition are saved, and the presenter view shows them', async () => {
    await p.evaluate(() => setView('slides')); await sleep(400); await p.evaluate(() => { select('sl'); renderSlides(); }); await sleep(300);
    await p.click('.snote'); await p.keyboard.type('Welcome everyone'); await p.evaluate(() => { const s = document.querySelector('.snotes select'); s.value = 'dissolve'; s.dispatchEvent(new Event('change')); });
    await p.evaluate(() => document.activeElement.blur()); await saveNowP(p); await shot('view-slide-notes.png');
    const saved = await p.evaluate(() => { const n = ENGINE.model.nodes.get('sl'); return { notes: S.cards.sl.notes, fx: S.cards.sl.fx, v2notes: n && n.content.notes, v2fx: n && n.content.transition }; });
    await p.evaluate(() => { localStorage.setItem('ideaspace.presenter', '1'); present(); }); await sleep(700); await shot('view-presenter.png');
    const pres = await p.evaluate(() => { const t = document.querySelector('#present .pnotes .pnt'); return t ? t.textContent : null; });
    await p.keyboard.press('Escape'); await sleep(300); await p.evaluate(() => { localStorage.removeItem('ideaspace.presenter'); setView('board'); });
    if (!(saved.notes === 'Welcome everyone' && saved.fx === 'dissolve' && saved.v2notes === 'Welcome everyone' && saved.v2fx === 'dissolve' && pres === 'Welcome everyone')) throw new Error(JSON.stringify({ saved, pres })); return true;
  });
  await check('After a reload the slide is in a deck (Slides tool) with its notes; Dissolve became Fade; the board keeps a group', async () => {
    await p.reload({ waitUntil: 'load' }); await sleep(1500);
    const r = await p.evaluate(async () => { const d = (await store.v2.toolDocs('decks')).find(x => x.slides.some(s => s.id === 'sl')), s = d && d.slides.find(s => s.id === 'sl'); return [s && s.notes, s && s.transition, S.cards.sl.kind]; });
    if (!(r[0] === 'Welcome everyone' && r[1] === 'fade' && r[2] === 'group')) throw new Error(JSON.stringify(r)); return true;
  });
  if (p.errors.length) results.push([false, 'No script errors', p.errors.join(' | ')]);
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
