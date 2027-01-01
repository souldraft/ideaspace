// Step 1 controls: rail order, one "+" handle, Add menu on the canvas, duplicate (Ctrl+D, Ctrl+drag), 8-second Undo,
// style popover beside the card, canvas backgrounds per board + workspace default. Usage: node test/controls.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 820 });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1300);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Controls' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    window.__bd = bd.id; window.__a = makeCard('note', cur, { x: 200, y: 160, w: 240, title: 'Alpha', text: 'first' }).id;
    window.__b = makeCard('note', cur, { x: 560, y: 160, w: 240, title: 'Beta', text: 'second' }).id; addConn(__a, __b); save(); render();
    window.__col = n => [...document.querySelectorAll('.bgcol')].find(b => b.title === n).click(); }); // #122: the colour decides dark or light; there is one row of textures

  await check('Rail order: Canvas | Select Boards Note Link Picture To-do Draw Templates | Trash (#113 added Picture)', () => p.evaluate(() => {
    const order = [...document.querySelectorAll('#tools > :not(.hlpill)')].map(e => e.classList.contains('rdiv') ? '|' : e.getAttribute('aria-label')).join(',');
    const ok = order === 'Canvas background,|,Select,Boards,Note,Link,Picture (I),To-do list,Draw,Templates,|,Trash';
    const trash = getComputedStyle($('#trashTool')).display !== 'none';
    return ok && trash || order; }).then(r => { if (r !== true) throw new Error(r); return true; }));
  await check('Select is the active tool (#58: shown with the quiet “on” tint and ring, not orange)', () => p.evaluate(() => { const cs = getComputedStyle($('#selectTool')); return $('#selectTool').classList.contains('on') && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/241, 90, 36/.test(cs.backgroundColor) && /inset/.test(cs.boxShadow); }));
  await check('One "+" handle per card: only the right one shows on hover', async () => {
    const sel = `.card[data-id="${await p.evaluate(() => __a)}"]`; await p.hover(sel);
    await p.waitForFunction(s => +getComputedStyle(document.querySelector(s + ' .cnh.r')).opacity > 0.95, { timeout: 2000 }, sel).catch(() => {});
    return p.evaluate(s => { const el = document.querySelector(s); const vis = [...el.querySelectorAll('.cnh, .cplus')].filter(x => getComputedStyle(x).display !== 'none' && +getComputedStyle(x).opacity > 0.5);
      return vis.length === 1 && vis[0].classList.contains('r'); }, sel); });
  await shot('controls-hover.png');
  await check('Right-click on empty canvas opens the Add menu; Note lands there', async () => {
    await p.mouse.click(900, 600, { button: 'right' }); await sleep(150);
    const open = await p.evaluate(() => !!document.querySelector('.addmenu') && document.activeElement.classList.contains('fmsearch'));
    await shot('controls-addmenu-canvas.png');
    const n0 = await p.evaluate(() => Object.keys(S.cards).length);
    await p.evaluate(() => document.querySelector('.addmenu .fmi[data-kind=note]').click()); await sleep(200);
    return p.evaluate((n0, open) => { const n = Object.values(S.cards).filter(c => c.board === cur && c.type === 'note').sort((a, b) => b.created - a.created)[0];
      const r = $('#wrap').getBoundingClientRect(); return open && Object.keys(S.cards).length === n0 + 1 && Math.abs(n.x * zoom - (900 - r.left + $('#wrap').scrollLeft)) < 80; }, n0, open);
  });
  await check('"/" on the board opens the Add menu', async () => { await p.evaluate(() => { document.activeElement && document.activeElement.blur(); select(null); });
    await p.mouse.move(700, 500); await p.keyboard.press('/'); await sleep(120); const ok = await p.evaluate(() => !!document.querySelector('.addmenu'));
    await p.keyboard.press('Escape'); return ok && await p.evaluate(() => !document.querySelector('.pop:not(.closing) .addmenu')); });
  await check('Ctrl+D duplicates a multi-selection, with the line between them, as one undo step', async () => {
    await p.evaluate(() => { select(null); setMsel([__a, __b]); }); const n0 = await p.evaluate(() => [Object.keys(S.cards).length, Object.keys(S.conns).length]);
    await p.keyboard.down('Control'); await p.keyboard.press('d'); await p.keyboard.up('Control'); await sleep(200);
    const r = await p.evaluate(n0 => { const ids = [...msel]; return { cards: Object.keys(S.cards).length - n0[0], conns: Object.keys(S.conns).length - n0[1], sel: ids.length, titles: ids.map(i => S.cards[i].title).sort().join() }; }, n0);
    await p.evaluate(() => { undo(); }); await sleep(200);
    const back = await p.evaluate(n0 => Object.keys(S.cards).length === n0[0] && Object.keys(S.conns).length === n0[1], n0);
    if (!(r.cards === 2 && r.conns === 1 && r.sel === 2 && r.titles === 'Alpha,Beta' && back)) throw new Error(JSON.stringify(r) + ' undo:' + back); return true; });
  await check('Ctrl+drag leaves the original and drops a copy', async () => {
    await p.evaluate(() => { setMsel([]); select(null); }); const id = await p.evaluate(() => __b);
    const box = await (await p.$(`.card[data-id="${id}"] .nbody, .card[data-id="${id}"]`)).boundingBox();
    const x0 = await p.evaluate(id => S.cards[id].x, id), n0 = await p.evaluate(() => Object.keys(S.cards).length);
    await p.mouse.move(box.x + box.width / 2, box.y + 8); await p.keyboard.down('Control'); await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2 + 60, box.y + 260, { steps: 8 }); await p.mouse.up(); await p.keyboard.up('Control'); await sleep(200);
    return p.evaluate((id, x0, n0) => { const copy = S.cards[selected]; return S.cards[id].x === x0 && Object.keys(S.cards).length === n0 + 1 && copy.id !== id && copy.title === 'Beta' && copy.y > S.cards[id].y + 150; }, id, x0, n0);
  });
  await check('Delete shows "Card deleted" with Undo for 8 seconds; Undo brings it back', async () => {
    const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 200, y: 700, w: 200, text: 'bye' }); save(); render(); select(c.id); return c.id; });
    await p.keyboard.press('Delete'); await sleep(100);
    const shown = await p.evaluate(() => $('#toast').classList.contains('show') && /Card deleted/.test($('#toast').innerText) && /Undo/.test($('#toast').innerText));
    await shot('controls-undo-toast.png');
    await sleep(6000); const still = await p.evaluate(() => $('#toast').classList.contains('show'));
    await p.evaluate(() => $('#toast button').click()); await sleep(100);
    return shown && still && await p.evaluate(id => !S.cards[id].trashed, id); });
  await check('Style popover hangs from the card’s Aa button, inside the view; Delete only under More options', async () => {
    await p.evaluate(() => { select(__a); openStyle(__a); }); await sleep(150); const compact = await p.evaluate(() => { const s = $('#stylePanel'), bb = document.querySelector(`.card[data-id="${__a}"] > .ctb .tbstyle`).getBoundingClientRect(), a = s.getBoundingClientRect(); return !s.querySelector('.sdel') && !!s.querySelector('.stmore') && (a.top >= bb.bottom - 1 || a.bottom <= bb.top + 1) && a.top >= 0 && a.bottom <= innerHeight; }); await p.evaluate(() => $('#stylePanel .stmore').click()); await sleep(150); /* #92: Delete is under More options */
    return p.evaluate(() => { const s = $('#stylePanel'), c = document.querySelector(`.card[data-id="${__a}"]`); if (!s) return 'no panel';
      const a = s.getBoundingClientRect(), r = c.getBoundingClientRect(); const beside = true; /* #92: anchoring is checked on the compact popover above; the full panel may overlap */ const inView = a.top >= 0 && a.bottom <= innerHeight;
      return beside && inView && !!s.querySelector('.sdel') || JSON.stringify([a, r]); }).then(r => { if (r !== true || !compact) throw new Error(r + ' compact=' + compact); return true; }); });
  await shot('controls-style.png');
  await check('Canvas picker: 6 patterns, drawn in the colour picked (#122); choice is saved on this board', async () => {
    await p.evaluate(() => select(null)); await p.click('#bgTool'); await sleep(150);
    const n = await p.evaluate(() => { __col('Ink'); const d = document.querySelectorAll('.bgsw[data-tone=dark]').length; __col('Paper'); return [d, document.querySelectorAll('.bgsw[data-tone=light]').length].join(); });
    await shot('controls-bgpicker.png');
    await p.evaluate(() => document.querySelector('.bgsw[data-pat=paper]').click()); await sleep(150);
    const r = await p.evaluate(() => ({ s: JSON.stringify(S.boardBg[cur]), pat: canvas().dataset.pat, tone: $('#main').dataset.tone, bg: getComputedStyle($('#main')).backgroundColor }));
    await shot('controls-bg-paper-light.png');
    if (!(n === '6,6' && r.pat === 'paper' && r.tone === 'light' && /"tone":"light"/.test(r.s) && r.bg === 'rgb(247, 241, 229)')) throw new Error(n + ' ' + JSON.stringify(r)); return true; });
  await check('Workspace default applies to boards without their own choice', async () => {
    const r = await p.evaluate(async () => { document.querySelector('.pop .bgfoot .pbtn').click(); await new Promise(r => setTimeout(r, 50)); document.querySelectorAll('.pop').forEach(x => x.remove());
      const other = makeCard('board', __bd, { title: 'Other', x: 1200, y: 600 }); save(); openBoard(other.id); await new Promise(r => setTimeout(r, 300));
      const got = canvas().dataset.pat + '/' + $('#main').dataset.tone; openBoard(__bd); await new Promise(r => setTimeout(r, 300)); return got + ' ' + JSON.stringify(S.bgDefault); });
    if (!/^paper\/light/.test(r)) throw new Error(r); return true; });
  await check('Every pattern renders (no blank tile) in both tones', () => p.evaluate(() => { openBgPicker($('#bgTool'));
    const blank = () => [...document.querySelectorAll('.bgsw')].filter(t => t.dataset.pat !== 'plain' && getComputedStyle(t).backgroundImage === 'none').map(t => t.dataset.pat + t.dataset.tone);
    __col('Ink'); const bad = blank(); __col('Paper'); bad.push(...blank());
    document.querySelectorAll('.pop').forEach(x => x.remove()); return bad.length === 0 || bad.join(); }).then(r => { if (r !== true) throw new Error(r); return true; }));
  const opened = () => p.evaluate(() => { document.querySelectorAll('.pop').forEach(x => x.remove()); openBgPicker($('#bgTool')); });
  await check('Colours: ten swatches + Custom; a light board shows the light set first (#122)', async () => { await opened();
    const r = await p.evaluate(() => [...document.querySelectorAll('.bgcols .bgcol')].map(b => b.getAttribute('aria-label').replace('Colour: ', '')).join());
    if (r !== 'Paper,Cream,Sand,Sage,Sky,Custom colour,Ink,Walnut,Midnight,Forest,Plum') throw new Error(r); return true; });
  await check('Picking Sage colours the board; texture tint is derived from it (darker tint on light)', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.bgcol')].find(b => b.title === 'Sage').click()); await sleep(120);
    await shot('controls-colour-light.png');
    const r = await p.evaluate(() => { const m = getComputedStyle($('#main')); const tile = document.querySelector('.bgsw[data-tone=light]');
      return { saved: S.boardBg[cur].colour, bg: m.backgroundColor, pc: m.getPropertyValue('--pc').trim(), tile: tile.style.getPropertyValue('--cbg'), ring: getComputedStyle(document.querySelector('.bgcol.on')).boxShadow }; });
    if (!(r.saved === '#E3E8DC' && r.bg === 'rgb(227, 232, 220)' && /color-mix|oklab|rgb/.test(r.pc) && r.tile === '#E3E8DC' && /0px 0px 0px 4px/.test(r.ring) && /241, 90, 36/.test(r.ring) /* VISION 6c: the picked swatch is the one place with an orange ring */)) throw new Error(JSON.stringify(r)); return true; });
  await check('Texture dots are a darker tint of a light colour and a lighter tint of a dark one', () => p.evaluate(() => {
    const probe = (tone, c) => { const d = document.createElement('div'); d.dataset.tone = tone; d.style.setProperty('--cbg', c); d.style.color = 'var(--pc)'; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; };
    const lum = s => { const m = s.match(/[\d.]+/g).map(Number); if (/oklab/.test(s)) return m[0]; return (m[0] + m[1] + m[2]) / 765; };
    const l1 = lum(probe('light', '#E3E8DC')), l0 = lum('rgb(227, 232, 220)'), d1 = lum(probe('dark', '#0F1A16')), d0 = lum('rgb(15, 26, 22)');
    return (l1 < l0 && d1 > d0) || JSON.stringify([probe('light', '#E3E8DC'), probe('dark', '#0F1A16')]); }).then(r => { if (r !== true) throw new Error(r); return true; }));
  await check('A dark colour and another texture: both are saved, and the dark set comes first', async () => {
    await p.evaluate(() => { __col('Forest'); document.querySelector('.bgsw[data-pat=grid]').click(); }); await sleep(120);
    await shot('controls-colour-dark.png');
    const r = await p.evaluate(() => ({ b: JSON.stringify(S.boardBg[cur]), set: [...document.querySelectorAll('.bgcols .bgcol')].map(b => b.title).join() }));
    if (!(/"pat":"grid"/.test(r.b) && /"tone":"dark"/.test(r.b) && /#0F1A16/.test(r.b) && r.set === 'Ink,Walnut,Midnight,Forest,Plum,Custom colour,Paper,Cream,Sand,Sage,Sky')) throw new Error(JSON.stringify(r)); return true; });
  await check('Custom hex: refused when not a colour; low-contrast hint (but allowed) when too light for a dark board', async () => {
    await p.evaluate(() => document.querySelector('.bgcol.custom').click()); await sleep(100);
    const hex = await p.$('.bghex'); await hex.click({ clickCount: 3 }); await p.keyboard.type('zz9'); await sleep(50);
    const bad = await p.evaluate(() => document.querySelector('.bghint').textContent);
    await p.keyboard.press('Enter'); const notSaved = await p.evaluate(() => S.boardBg[cur].colour === '#0F1A16');
    await hex.click({ clickCount: 3 }); await p.keyboard.type('#ddd'); await sleep(50);
    const low = await p.evaluate(() => document.querySelector('.bghint').textContent);
    await shot('controls-colour-custom.png');
    await p.keyboard.press('Enter'); await sleep(120);
    const r = await p.evaluate(() => ({ c: S.boardBg[cur].colour, on: document.querySelector('.bgcol.custom').classList.contains('on'), bg: getComputedStyle($('#main')).backgroundColor }));
    if (!(/hex colour/.test(bad) && notSaved && /Low contrast for a dark board/.test(low) && r.c === '#DDDDDD' && r.on && r.bg === 'rgb(221, 221, 221)')) throw new Error(JSON.stringify({ bad, notSaved, low, r })); return true; });
  await check('Reset board returns to the workspace default', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.bgfoot .pbtn')].find(b => b.textContent === 'Reset board').click()); await sleep(120);
    return p.evaluate(() => canvas().dataset.pat === 'paper' && $('#main').dataset.tone === 'light' && !S.boardBg[cur].colour && getComputedStyle($('#main')).backgroundColor === 'rgb(247, 241, 229)'); });
  await check('Choice survives a reload', async () => { await p.evaluate(() => saveNow && saveNow()); await sleep(800); await p.reload({ waitUntil: 'load' }); await sleep(1500);
    return p.evaluate(bd => { openBoard(bd); return canvas().dataset.pat === 'paper' && $('#main').dataset.tone === 'light'; }, await p.evaluate(() => 0) || (await p.evaluate(() => Object.values(S.cards).find(c => c.type === 'board' && c.title === 'Controls').id))); });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
