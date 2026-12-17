// #85: focus mode — Ctrl+. hides the bars (not visible), Esc brings them back; editing still works; all five screens.
// Usage: node test/focus-mode.js [appUrl]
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
  const note = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Focus', x: 100, y: 100 }); openBoard(bd.id); const n = makeCard('note', bd.id, { x: 120, y: 120, text: 'Draft' }); await saveNow(); render(); return n.id; });
  await sleep(500);
  const ctrlDot = async () => { await p.keyboard.down('Control'); await p.keyboard.press('.'); await p.keyboard.up('Control'); };
  const bars = () => ev(() => ['header', '#tools', '#spaces', '#zoompill'].map(s => { const e = document.querySelector(s); if (!e) return [s, 'none']; const cs = getComputedStyle(e); return [s, cs.visibility, cs.opacity]; }));
  const wrapRect = () => ev(() => { const r = $('#wrap').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(','); });

  await check('Ctrl+. hides the top bar, the rail, the spaces bar and the zoom pill (not visible) and shows “Exit focus” at the top centre; the board does not move', async () => {
    const before = await wrapRect(); await ev(() => document.activeElement && document.activeElement.blur()); await ctrlDot(); await sleep(900);
    const st = await bars(), after = await wrapRect();
    const pill = await ev(() => { const e = $('#focusPill'); if (!e) return null; const r = e.getBoundingClientRect(); return { text: e.textContent, mid: Math.round(r.left + r.width / 2), top: Math.round(r.top) }; });
    const hidden = st.every(([, v, o]) => v === 'none' || (v === 'hidden' && +o === 0));
    if (!(hidden && pill && pill.text === 'Exit focus' && Math.abs(pill.mid - 650) <= 2 && pill.top < 30 && before === after)) throw new Error(JSON.stringify({ st, pill, before, after })); return true; });

  await check('Hidden bars can’t be reached with Tab', async () => {
    const hits = [];
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); hits.push(await ev(() => { const a = document.activeElement; return !!(a && a.closest && a.closest('header, #tools, .trail, #spaces, #minimap, #zoompill, #bottombar')); })); }
    await ev(() => document.activeElement && document.activeElement.blur());
    if (hits.some(Boolean)) throw new Error(JSON.stringify(hits)); return true; });

  await check('Card editing still works in focus mode (type into a note)', async () => {
    await ev(id => focusCard(id), note); await sleep(200); await p.keyboard.press('End'); await p.keyboard.type(' and more'); await sleep(150);
    await p.keyboard.press('Escape'); await sleep(200); // Esc while typing ends typing, and stays in focus mode
    await sleep(400); const st = await ev(id => ({ text: S.cards[id].text, focus: document.body.classList.contains('focusmode') }), note);
    if (!(/Draft and more/.test(st.text || '') && st.focus)) throw new Error(JSON.stringify(st)); return true; });

  await check('The Exit focus pill fades to 30% after 2 seconds, and comes back on hover', async () => {
    await sleep(2400); const rest = await ev(() => getComputedStyle($('#focusPill')).opacity);
    await p.hover('#focusPill'); await sleep(500); const hov = await ev(() => getComputedStyle($('#focusPill')).opacity); await p.mouse.move(650, 500); await sleep(100);
    if (!(Math.abs(rest - 0.3) < 0.02 && +hov === 1)) throw new Error(JSON.stringify({ rest, hov })); return true; });

  await check('Esc brings everything back', async () => {
    await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('Escape'); await sleep(700);
    const st = await bars(), pill = await ev(() => !!$('#focusPill') && $('#focusPill').isConnected);
    if (!(st.every(([, v, o]) => v === 'none' || (v === 'visible' && +o === 1)) && !pill && !(await ev(() => document.body.classList.contains('focusmode'))))) throw new Error(JSON.stringify({ st, pill })); return true; });

  await check('On the other four screens too: Ctrl+. hides that tool’s rail, Ctrl+. again brings it back', async () => {
    const out = [];
    for (const t of ['map', 'outline', 'page', 'slides']) {
      await ev(t => setTool(t), t); await sleep(1300); await ev(() => document.activeElement && document.activeElement.blur());
      await ctrlDot(); await sleep(800);
      const hid = await ev(() => [...document.querySelectorAll('header, .trail')].filter(e => e.getClientRects().length).every(e => getComputedStyle(e).visibility === 'hidden'));
      await ctrlDot(); await sleep(800);
      const back = await ev(() => getComputedStyle(document.querySelector('header')).visibility === 'visible' && !document.body.classList.contains('focusmode'));
      out.push([t, hid, back]);
    }
    await ev(() => setTool('board')); await sleep(800);
    if (!out.every(x => x[1] && x[2])) throw new Error(JSON.stringify(out)); return true; });

  await check('··· → Focus mode and the palette’s “Focus mode” turn it on too', async () => {
    await p.click('#moreBtn'); await sleep(300); await p.click('#focusBtn'); await sleep(500); const a = await ev(() => document.body.classList.contains('focusmode'));
    await ev(() => setFocusMode(false)); await sleep(300);
    await ev(() => openPalette()); await sleep(200); await p.keyboard.type('focus mode'); await sleep(200); await p.keyboard.press('Enter'); await sleep(500);
    const c = await ev(() => document.body.classList.contains('focusmode')); await ev(() => setFocusMode(false));
    if (!(a && c)) throw new Error(JSON.stringify({ a, c })); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
