// #84: "?" opens the keyboard shortcut sheet (not while typing); help no longer says Share is Ctrl+K.
// Usage: node test/shortcut-sheet.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const note = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Keys', x: 100, y: 100 }); openBoard(bd.id); const n = makeCard('note', bd.id, { x: 100, y: 100, text: 'Hello' }); await saveNow(); render(); return n.id; });
  await sleep(500);
  const sheetOpen = () => ev(() => !!document.querySelector('#scSheet'));

  await check('“?” on the board opens the shortcut sheet: Board first (this screen), every screen listed, focus in its search box', async () => {
    await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('?'); await sleep(400);
    const st = await ev(() => ({ open: !!document.querySelector('#scSheet'), heads: [...document.querySelectorAll('#scSheet h4')].map(x => x.textContent), focus: document.activeElement && document.activeElement.getAttribute('aria-label'), kbd: document.querySelectorAll('#scSheet kbd').length }));
    if (!(st.open && st.heads[0] === 'Everywhere' && st.heads[1] === 'Board · this screen' && ['Map', 'Outline', 'Page', 'Slides', 'Present'].every(x => st.heads.includes(x)) && st.focus === 'Search shortcuts' && st.kbd > 40)) throw new Error(JSON.stringify(st)); return true; });

  await check('Typing in the sheet filters it (“undo” keeps only undo rows); Esc closes it', async () => {
    await p.keyboard.type('undo'); await sleep(200);
    const st = await ev(() => { const rows = [...document.querySelectorAll('#scSheet .scrow')].filter(r => !r.hidden); return { n: rows.length, all: rows.every(r => /undo/i.test(r.textContent)) }; });
    await p.keyboard.press('Escape'); await sleep(300); const gone = !(await sheetOpen());
    if (!(st.n >= 4 && st.all && gone)) throw new Error(JSON.stringify({ st, gone })); return true; });

  await check('Typing “?” inside a note types it and does not open the sheet', async () => {
    await ev(id => focusCard(id), note); await sleep(200); await p.keyboard.press('End'); await p.keyboard.type('?'); await sleep(300);
    const st = await ev(id => ({ open: !!document.querySelector('#scSheet'), text: document.activeElement && document.activeElement.value }), note);
    await p.keyboard.press('Escape'); await sleep(150);
    if (!(!st.open && /\?$/.test(st.text || ''))) throw new Error(JSON.stringify(st)); return true; });

  await check('The help panel no longer says Share is Ctrl+K; it says Ctrl+K opens all commands, and mentions “?”', async () => {
    await ev(() => openHowTo()); await sleep(400); const t = await ev(() => document.querySelector('.modal').innerText);
    await ev(() => document.querySelector('.modal-bg').remove()); await sleep(150);
    if (!(!/Share \(Ctrl\+K\)/.test(t) && /Ctrl\s*\+\s*K\s*opens all commands/.test(t) && /\?\s*\(when you’re not typing\)/.test(t))) throw new Error(t.slice(0, 200)); return true; });

  await check('“Keyboard shortcuts” is in the ··· menu and the command palette; Map gets its own group first there', async () => {
    await p.click('#moreBtn'); await sleep(300); const inMenu = await ev(() => { const b = $('#keysBtn'); return !!b && b.getClientRects().length > 0; });
    await p.click('#keysBtn'); await sleep(400); const fromMenu = await sheetOpen(); await p.keyboard.press('Escape'); await sleep(300);
    await ev(() => openPalette()); await sleep(200); await p.keyboard.type('keyboard'); await sleep(200);
    const inPal = await ev(() => [...document.querySelectorAll('#plist .pitem2')].some(r => /Keyboard shortcuts/.test(r.textContent) && r.querySelector('kbd') && r.querySelector('kbd').textContent === '?'));
    await p.keyboard.press('Escape'); await sleep(200);
    await ev(() => setTool('map')); await sleep(1200); await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('?'); await sleep(400);
    const mapFirst = await ev(() => (document.querySelectorAll('#scSheet h4')[1] || {}).textContent); await p.keyboard.press('Escape'); await sleep(300); await ev(() => setTool('board')); await sleep(800);
    if (!(inMenu && fromMenu && inPal && mapFirst === 'Map · this screen')) throw new Error(JSON.stringify({ inMenu, fromMenu, inPal, mapFirst })); return true; });

  await check('V on the board leaves the pen (Select), as its tooltip says; Link and To-do tooltips promise keys that work (#125: K and C)', async () => {
    await ev(() => setMode('pen')); await sleep(100); await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('v'); await sleep(150);
    const st = await ev(() => ({ mode, link: document.querySelector('[data-tool="link"]').title, todo: document.querySelector('[data-tool="todo"]').title }));
    await p.keyboard.press('k'); await sleep(300); st.k = await ev(() => { const m = document.querySelector('.modal'); return !!m && /Add a link/.test(m.textContent); }); await p.keyboard.press('Escape'); await sleep(300);
    const todos = () => ev(() => Object.values(S.cards).filter(c => c.type === 'todo' && !c.trashed).length), n = await todos(); await ev(() => { document.activeElement.blur(); select(null); }); await p.keyboard.press('c'); await sleep(300); st.c = await todos() - n;
    await ev(async () => { document.activeElement.blur(); await undo(); }); await sleep(200);
    if (!(st.mode !== 'pen' && st.link === 'Link (K)' && st.todo === 'To-do list (C)' && st.k && st.c === 1)) throw new Error(JSON.stringify(st)); return true; });

  await check('The sheet fits its dialog with no sideways scrolling, at 1300 px and at phone width (390 px)', async () => {
    const out = [];
    for (const w of [1300, 390]) { await p.setViewport({ width: w, height: w === 390 ? 800 : 860 }); await sleep(300);
      await ev(() => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); openShortcuts(); }); await sleep(500);
      out.push(await ev(() => { const m = document.querySelector('.modal'); return { w: innerWidth, over: [m, ...m.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').length, inView: m.getBoundingClientRect().right <= innerWidth + 1 }; })); }
    await ev(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    if (!out.every(o => o.over === 0 && o.inView)) throw new Error(JSON.stringify(out)); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
