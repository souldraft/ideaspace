// #87: Home lists Recent (boards and documents, most recent first, "opened … ago", previews) and Pinned
// (pin from the card menu, a document's ⋯ menu or Home itself); pins survive a reload.
// Usage: node test/home-recent.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 });
  const boot = async () => { await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(800); };
  await p.goto(APP, { waitUntil: 'load' }); await boot();
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => {
    const sp = firstSpace(), mk = (t, x) => makeCard('board', sp, { title: t, x, y: 900 }); // apart, so a click hits the one meant
    const a = mk('Alpha', 100), bb = mk('Bravo', 420), c = mk('Charlie', 740); makeCard('note', a.id, { x: 0, y: 0, text: 'in alpha' });
    await saveNow(); return { a: a.id, b: bb.id, c: c.id, sp };
  });
  const titles = sel => ev(sel => [...document.querySelectorAll(sel + ' .hmrow .stt')].map(e => e.firstChild.textContent), sel);
  const home = async () => { await ev(() => openStart()); await sleep(900); };

  await check('After opening 3 boards (Alpha, Bravo, Charlie), Home lists them most recent first, each “opened just now”, Alpha with its preview', async () => {
    for (const k of ['a', 'b', 'c']) { await ev(id => openBoard(id), ids[k]); await sleep(700); }
    await home();
    const t = await titles('.hmrecent');
    const subs = await ev(() => [...document.querySelectorAll('.hmrecent .hmrow small')].slice(0, 3).map(e => e.textContent));
    const prev = await ev(id => !!document.querySelector(`.hmrecent .hmrow[data-id="${id}"] .hmprev .bpv`), ids.a);
    if (!(t[0] === 'Charlie' && t[1] === 'Bravo' && t[2] === 'Alpha' && subs.every(s => /opened just now/.test(s)) && prev)) throw new Error(JSON.stringify({ t, subs, prev })); return true; });

  await check('Clicking a recent row opens that board and closes Home', async () => {
    await ev(id => document.querySelector(`.hmrecent .hmrow[data-id="${id}"] .hmopen`).click(), ids.a); await sleep(900);
    const st = await ev(() => ({ cur, home: !!document.querySelector('#startScreen') }));
    if (!(st.cur === ids.a && !st.home)) throw new Error(JSON.stringify(st)); return true; });

  await check('A map you open shows in Recent too (Map · …)', async () => {
    await ev(() => setTool('map')); await sleep(1200); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700); await p.keyboard.type('Trip'); await sleep(800); // an empty map isn't kept (#159)
    const mapId = await ev(() => toolDocOpen); await ev(() => setTool('board')); await sleep(1000);
    await home(); const row = await ev(id => { const r = document.querySelector(`.hmrecent .hmrow[data-k="map"][data-id="${id}"]`); return r && r.querySelector('small').textContent; }, mapId);
    const first = await ev(() => document.querySelector('.hmrecent .hmrow').dataset.k);
    await ev(() => closeStart());
    if (!(row && /^Map · /.test(row) && first === 'map')) throw new Error(JSON.stringify({ row, first })); return true; });

  await check('Pin from a board card’s right-click menu: Home shows it under Pinned (★)', async () => {
    await ev(sp => openBoard(sp), ids.sp); await sleep(900);
    const r = await ev(id => { const e = document.querySelector(`#canvas .card[data-id="${id}"]`); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + 30, q.top + 20]; }, ids.b);
    await p.mouse.click(r[0], r[1], { button: 'right' }); await sleep(400);
    await ev(() => [...document.querySelectorAll('.cardmenu .cmi')].find(x => x.textContent.includes('Pin to Home')).click()); await sleep(300);
    await home(); const pins = await titles('.hmpinned'); const star = await ev(() => document.querySelector('.hmpinned .hmpin').getAttribute('aria-pressed'));
    const notTwice = !(await titles('.hmrecent')).includes('Bravo');
    if (!(pins[0] === 'Bravo' && star === 'true' && notTwice)) throw new Error(JSON.stringify({ pins, star, notTwice })); return true; });

  await check('The pin survives a reload', async () => {
    await p.reload({ waitUntil: 'load' }); await boot(); await home();
    const pins = await titles('.hmpinned'); if (pins[0] !== 'Bravo') throw new Error(JSON.stringify(pins)); return true; });

  await check('☆ on Home pins Charlie; ★ unpins Bravo (Pinned updates in place)', async () => {
    await ev(id => document.querySelector(`.hmrecent .hmrow[data-id="${id}"] .hmpin`).click(), ids.c); await sleep(500);
    await ev(id => document.querySelector(`.hmpinned .hmrow[data-id="${id}"] .hmpin`).click(), ids.b); await sleep(500);
    const pins = await titles('.hmpinned'); if (!(pins.length === 1 && pins[0] === 'Charlie')) throw new Error(JSON.stringify(pins)); return true; });

  await check('A board moved to the Trash drops off Home', async () => {
    await ev(() => closeStart()); await ev(id => trashCard(id), ids.c); await sleep(500); await home();
    const all = [...await titles('.hmpinned'), ...await titles('.hmrecent')];
    if (all.includes('Charlie')) throw new Error(JSON.stringify(all)); return true; });

  await check('Phone width: rows fit (no sideways scrolling)', async () => {
    await p.setViewport({ width: 390, height: 800 }); await sleep(500);
    const st = await ev(() => { const s = document.querySelector('#startScreen .stbox') || document.querySelector('#startScreen'); return [s.scrollWidth, s.clientWidth, Math.max(...[...document.querySelectorAll('.hmrow')].map(r => r.getBoundingClientRect().right))]; });
    if (!(st[0] <= st[1] + 1 && st[2] <= 390)) throw new Error(JSON.stringify(st)); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
