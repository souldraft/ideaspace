// #83: command palette — fuzzy, grouped (Commands, Go to, Cards), recent picks first, rows kept (no flicker).
// Usage: node test/palette.js [appUrl]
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
  const ids = await ev(async () => { const sp = firstSpace();
    const ins = makeCard('board', sp, { title: 'Inspiration', x: 100, y: 100 }), oth = makeCard('board', sp, { title: 'Holiday plans', x: 400, y: 100 }), third = makeCard('board', sp, { title: 'Reading list', x: 700, y: 100 });
    makeCard('note', oth.id, { x: 50, y: 50, text: 'Book the ferry to Naxos before June' }); await saveNow(); openBoard(sp); return { ins: ins.id, oth: oth.id, third: third.id }; });
  await sleep(500);
  const open = async () => { await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control'); await p.waitForSelector('#palette input'); await sleep(150); };
  const rowsText = () => ev(() => [...document.querySelectorAll('#plist > *')].map(e => (e.classList.contains('pgroup') ? '# ' : '') + e.textContent.trim()));

  await check('Ctrl+K opens the palette with #69’s dialog motion (played once) and focus in the box', async () => {
    await ev(() => { window.__grow = 0; const A = Element.prototype.animate; Element.prototype.animate = function (k, o) { if (this.classList && this.classList.contains('palette')) window.__grow++; return A.call(this, k, o); }; });
    await open(); const st = await ev(() => ({ focus: document.activeElement === document.querySelector('#palette input'), grow: window.__grow, role: document.querySelector('#palette input').getAttribute('role') }));
    if (!(st.focus && st.grow === 1 && st.role === 'combobox')) throw new Error(JSON.stringify(st)); return true; });

  await check('Typing “brd ins” finds the board named “Inspiration” (under Go to), and Enter opens it', async () => {
    await p.keyboard.type('brd ins'); await sleep(200);
    const rows = await rowsText(), first = await ev(() => { const on = document.querySelector('#plist .pitem2.on'); return on && on.textContent; });
    const gi = rows.indexOf('# Go to'), hit = rows.findIndex(r => /^Inspiration/.test(r) /* #101: a line icon, not 📁 */);
    await p.keyboard.press('Enter'); await sleep(700); const cur_ = await ev(() => S.cards[cur] && S.cards[cur].title); // the starter content has an “Inspiration” board too
    if (!(gi >= 0 && hit > gi && /Inspiration/.test(first) && cur_ === 'Inspiration')) throw new Error(JSON.stringify({ rows, first, cur_ })); return true; });

  await check('Groups come in order: Commands, Go to, Cards — “naxos” finds the card text, with its board named', async () => {
    await ev(s => openBoard(s), await ev(() => firstSpace())); await sleep(300);
    await open(); await p.keyboard.type('book'); await sleep(200); const rows = await rowsText();
    const order = rows.filter(r => r.startsWith('# ')); const card = rows.find(r => /ferry to Naxos/.test(r));
    await p.keyboard.press('Escape'); await sleep(200);
    await open(); await p.keyboard.type('naxos'); await sleep(200); const rows2 = await rowsText(); await p.keyboard.press('Escape'); await sleep(200);
    const ok = order[order.length - 1] === '# Cards' && card && /Holiday plans/.test(card) && rows2.some(r => /Naxos/.test(r));
    const seq = ['# Commands', '# Go to', '# Cards'].filter(g => order.includes(g)); const inOrder = JSON.stringify(seq) === JSON.stringify(order);
    if (!(ok && inOrder)) throw new Error(JSON.stringify({ order, card, rows2 })); return true; });

  await check('With the box empty, the last 3 picks are listed first, newest first', async () => {
    for (const q of ['holiday', 'reading', 'zoom to fit']) { await open(); await p.keyboard.type(q); await sleep(200); await p.keyboard.press('Enter'); await sleep(600); }
    await open(); const rows = await rowsText(); await p.keyboard.press('Escape'); await sleep(200);
    const top = rows.slice(0, 4);
    if (!(top[0] === '# Recent' && /Zoom to fit/.test(top[1]) && /Reading list/.test(top[2]) && /Holiday plans/.test(top[3]))) throw new Error(JSON.stringify(top)); return true; });

  await check('Each command with a shortcut shows it on the right (Undo Ctrl+Z, Find Ctrl+F)', async () => {
    await open(); await p.keyboard.type('undo'); await sleep(150);
    const u = await ev(() => { const r = [...document.querySelectorAll('#plist .pitem2')].find(e => /^Undo/.test(e.textContent.trim()) /* #101: a line icon, not ↶ */); return r && r.querySelector('kbd') && r.querySelector('kbd').textContent; });
    await ev(() => { const i = document.querySelector('#palette input'); i.value = 'find'; i.dispatchEvent(new Event('input')); }); await sleep(150);
    const f = await ev(() => { const r = [...document.querySelectorAll('#plist .pitem2')].find(e => /Find on this board/.test(e.textContent)); return r && r.querySelector('kbd') && r.querySelector('kbd').textContent; });
    await p.keyboard.press('Escape'); await sleep(200);
    if (!(u === 'Ctrl+Z' && f === 'Ctrl+F')) throw new Error(JSON.stringify({ u, f })); return true; });

  await check('No flicker: the list and its rows are the same elements while typing and moving with the arrows; only the highlight moves', async () => {
    await open(); await p.keyboard.type('go'); await sleep(150);
    await ev(() => { window.__list = document.querySelector('#plist'); window.__rows = [...document.querySelectorAll('#plist .pitem2')]; window.__mut = 0; new MutationObserver(m => m.forEach(x => { if (x.type === 'childList') window.__mut += x.addedNodes.length; })).observe(window.__list, { childList: true }); });
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await sleep(100);
    const arrows = await ev(() => ({ same: window.__rows.every(r => r.isConnected), mut: window.__mut, on: [...document.querySelectorAll('#plist .pitem2')].findIndex(r => r.classList.contains('on')), act: document.querySelector('#palette input').getAttribute('aria-activedescendant') === document.querySelector('#plist .pitem2.on').id }));
    await p.keyboard.type(' t'); await sleep(150);
    const typed = await ev(() => ({ list: document.querySelector('#plist') === window.__list, kept: window.__rows.filter(r => r.isConnected).length }));
    await p.keyboard.press('Escape'); await sleep(200);
    if (!(arrows.same && arrows.mut === 0 && arrows.on === 2 && arrows.act && typed.list && typed.kept > 0)) throw new Error(JSON.stringify({ arrows, typed })); return true; });

  await check('Esc closes it; nothing found shows “Nothing found”', async () => {
    await open(); await p.keyboard.type('qqzzxx'); await sleep(150); const none = await ev(() => document.querySelector('#plist').textContent);
    await p.keyboard.press('Escape'); await sleep(200); const gone = await ev(() => !document.querySelector('#palette'));
    if (!(none === 'Nothing found' && gone)) throw new Error(JSON.stringify({ none, gone })); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
