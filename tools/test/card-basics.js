// #181 alignment of one part of a note, #182 resizing long notes at every zoom, #183 one click selects and a double click types.
// Usage: node test/card-basics.js [appUrl]   (SHOT=dir also saves pictures)
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 800 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 15000 }); await sleep(500);
  const check = async (name, fn) => { const n = errors.length; try { await fn(); results.push([errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const need = (ok, v) => { if (!ok) throw new Error(JSON.stringify(v)); };
  const board = async cards => { const ids = await p.evaluate(async cs => { openBoard(curSpace); const bd = makeCard('board', cur, { title: 'Basics' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); setZoom(1); const o = cs.map(([t, c]) => makeCard(t, cur, c).id); save(); render(); select(null); $('#wrap').scrollTo(0, 0); return o; }, cards); await sleep(400); return ids; };
  const box = (id, sel = '') => p.evaluate((i, s) => { const e = document.querySelector(`#canvas .card[data-id="${i}"] ${s}`.trim()), r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, id, sel);
  const mid = async (id, sel) => { const r = await box(id, sel); return [r.x + r.w / 2, r.y + r.h / 2]; };
  const state = id => p.evaluate(i => { const a = document.activeElement, c = a && a.closest && a.closest('#canvas .card'); return { selected, sel: selected === i, typing: !!c && c.dataset.id === i && a.matches('textarea, input'), field: a && a.className, at: a && a.selectionStart, there: !!S.cards[i] && !S.cards[i].trashed && !S.cards[i].deletedAt && S.cards[i].board === cur }; }, id);
  const shot = async n => { if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${n}.png` }); };
  const esc = async () => { await p.evaluate(() => { document.activeElement && document.activeElement.blur(); select(null); }); await sleep(520); };

  let [note, md, todo, shape, brd, frame] = await board([['note', { x: 120, y: 120, w: 260, text: 'Plain words in a note' }], ['note', { x: 460, y: 120, w: 300, title: 'My title', text: '# Big heading\nfirst **bold** line here\n- a point\nlast line' }], ['todo', { x: 120, y: 420, w: 260, title: 'List', items: [{ id: 'a', t: 'Task one', d: false }] }], ['shape', { x: 460, y: 460, w: 160, h: 90, kind: 'rect', text: 'Shape words', stroke: '#333', fill: 'none' }], ['board', { x: 860, y: 120, title: 'Inner' }], ['frame', { x: 860, y: 420, w: 300, h: 200, title: 'Slide A' }]]);
  for (const [name, id, sel] of [['a note’s text', () => note, 'textarea:not(.nhead):not(.nsub)'], ['a note with a heading and a list', () => md, '.md'], ['a note’s own title', () => md, '.nhead'], ['a task', () => todo, '.tdx'], ['a shape’s text', () => shape, '.stext textarea'], ['a board’s name', () => brd, 'input.bt'], ['a slide’s title', () => frame, '.ftitle input']])
    await check(`One click on ${name} only selects the card; a double click types there`, async () => {
      await esc(); const [x, y] = await mid(id(), sel); await p.mouse.click(x, y); await sleep(560); const one = await state(id());
      const [x2, y2] = await mid(id(), sel); await p.mouse.click(x2, y2); await sleep(560); const again = await state(id());
      await p.mouse.click(x2, y2); await p.mouse.click(x2, y2); await sleep(200); const two = await state(id());
      const right = await p.evaluate(s => s === '.md' ? !/nhead|nsub/.test(document.activeElement.className) : document.activeElement.matches(s), sel);
      need(one.sel && !one.typing && again.sel && !again.typing && two.typing && right, { one, again, two, right }); });
  await check('A quick double click on a card that is not selected yet types in the text under the pointer; selecting does not move it', async () => {
    await esc(); const q = await mid(note, 'textarea:not(.nhead):not(.nsub)'), h0 = (await box(note)).h; await p.mouse.click(...q); await sleep(100); const h1 = (await box(note)).h; await p.mouse.click(...q); await sleep(200); const s = await state(note); need(h0 === h1 && s.typing && !/nhead/.test(s.field) && s.at > 3 && s.at < 18, { h0, h1, s }); });
  await check('A selected note with headings looks the same as before the click (no raw text)', async () => {
    await esc(); const a = await box(md, '.md'); await p.mouse.click(...await mid(md, '.md')); await sleep(300); const z = await box(md, '.md'); need(z.h > 0 && Math.abs(a.h - z.h) < 1 && Math.abs(a.w - z.w) < 1, { a, z }); await shot('selected'); });
  await check('A double click on a word of such a note puts the cursor at that word', async () => {
    await esc(); const at = await p.evaluate(i => { const b = [...document.querySelectorAll(`#canvas .card[data-id="${i}"] .md b`)].find(x => x.textContent === 'bold').getBoundingClientRect(); return [b.left + 1, b.top + b.height / 2]; }, md);
    await p.mouse.click(...at); await p.mouse.click(...at); await sleep(200); const s = await state(md), want = '# Big heading\nfirst **'.length; need(s.typing && Math.abs(s.at - want) <= 2, { s, want }); });
  await check('One click, then Delete: the card is gone; Ctrl+Z brings it back', async () => {
    await esc(); await p.mouse.click(...await mid(note, 'textarea:not(.nhead):not(.nsub)')); await sleep(200); await p.keyboard.press('Delete'); await sleep(400);
    const gone = await p.evaluate(i => !document.querySelector(`#canvas .card[data-id="${i}"]`), note); await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(500);
    const back = await p.evaluate(i => !!document.querySelector(`#canvas .card[data-id="${i}"]`), note); need(gone && back, { gone, back }); });
  await check('While typing, Delete deletes letters, not the card; a click moves the cursor', async () => {
    await esc(); const [x, y] = await mid(note, 'textarea:not(.nhead):not(.nsub)'); await p.mouse.click(x, y); await p.mouse.click(x, y); await sleep(600); const r = await box(note, 'textarea:not(.nhead):not(.nsub)'); await p.mouse.click(r.x + 18, r.y + r.h / 2); await sleep(100); const s = await state(note);
    await p.keyboard.press('Delete'); await sleep(200); const t = await p.evaluate(i => S.cards[i].text, note); need(s.typing && s.at <= 1 && t.length === 'Plain words in a note'.length - 1, { s, t }); });
  await check('The cursor stays in the text when another window comes to the front', async () => {
    await esc(); const [x, y] = await mid(md, '.md'); await p.mouse.click(x, y); await p.mouse.click(x, y); await sleep(200); const q = await b.newPage(); await q.bringToFront(); await sleep(300); await p.bringToFront(); await q.close(); await sleep(200); const s = await state(md); need(s.typing, s); });
  await check('From the title into the text with Enter', async () => {
    await esc(); const [x, y] = await mid(md, '.nhead'); await p.mouse.click(x, y); await p.mouse.click(x, y); await sleep(200); await p.keyboard.press('Enter'); await sleep(50); await p.keyboard.press('Enter'); await sleep(150); const s = await state(md); need(s.typing && !/nhead|nsub/.test(s.field), s); });
  await check('“+ Add a task”: the first click selects the list, the next one types', async () => {
    await esc(); await p.mouse.click(...await mid(todo, '.add')); await sleep(560); const a = await state(todo); await p.mouse.click(...await mid(todo, '.add')); await sleep(150); const z = await state(todo); need(a.sel && !a.typing && z.typing, { a, z }); });
  await check('A new note can be typed in at once', async () => {
    await esc(); await p.evaluate(() => addCard('note', 120, 640)); await sleep(300); await p.keyboard.type('Hello'); await sleep(200); const t = await p.evaluate(() => S.cards[selected].title); need(t === 'Hello', t); });

  // #181
  const al = (id, sel) => p.evaluate((i, s) => { const e = document.querySelector(`#canvas .card[data-id="${i}"] ${s}`); return getComputedStyle(e).textAlign; }, id, sel);
  const lines = id => p.evaluate(i => [...document.querySelectorAll(`#canvas .card[data-id="${i}"] .md [data-l]`)].map(e => getComputedStyle(e).textAlign.replace('start', 'left')), id);
  const menu = async () => { await p.evaluate(() => { const r = [...document.querySelectorAll('#cardRail button')].find(x => x.dataset.k === 'align'); window.__a = r; }); const r = await p.evaluate(() => { const q = __a.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await p.mouse.click(...r); await sleep(250); };
  const pick = async name => { const r = await p.evaluate(n => { const e = [...document.querySelectorAll('.pop .ctbpop button')].find(x => x.getAttribute('aria-label') === n); if (!e) return [...document.querySelectorAll('.pop .ctbpop button')].map(x => x.getAttribute('aria-label')); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, name); if (typeof r[0] !== 'number') throw new Error('no ' + name + ' in ' + r); await p.mouse.click(...r); await sleep(300); };
  let [n1, n2, n3] = await board([['note', { x: 160, y: 140, w: 280, title: 'EFE', sub: 'OWEC', text: 'cc' }], ['note', { x: 520, y: 140, w: 320, text: 'one\ntwo\nthree\nfour' }], ['note', { x: 900, y: 140, w: 280, align: 'center', title: 'Old', text: 'from before' }]]);
  await check('The heading to the middle: sub-heading and text stay on the left', async () => {
    await p.mouse.click(...await mid(n1, '.nhead')); await sleep(300); await menu(); await shot('align-menu'); await pick('Align heading: Centre'); const v = [await al(n1, '.nhead'), await al(n1, '.nsub'), await al(n1, 'textarea:not(.nhead):not(.nsub)')]; need(v[0] === 'center' && !/center|right/.test(v[1] + v[2]), v); await shot('align-heading'); });
  await check('While typing in the heading, “Heading” changes only that, and the cursor stays', async () => {
    await esc(); const q = await mid(n1, '.nhead'); await p.mouse.click(...q); await p.mouse.click(...q); await sleep(300); await menu(); await pick('Align heading: Right'); const s = await state(n1), v = [await al(n1, '.nhead'), await al(n1, '.nsub')]; need(v[0] === 'right' && v[1] !== 'right' && s.typing, { v, s }); });
  await check('One line of a text: the cursor in it, Align, Centre; only that line moves, and it shows at once', async () => {
    await esc(); await p.evaluate(i => editCard(i), n2); await p.evaluate(() => document.activeElement.setSelectionRange(5, 5)); await sleep(200); await menu(); await pick('Align this line: Centre'); const v = await lines(n2); need(v.join() === 'left,center,left,left', v); await shot('align-line'); });
  await check('Typing above it: the alignment stays with its line; a split line keeps it, a line after a heading starts on the left', async () => {
    await p.evaluate(i => { editCard(i); document.activeElement.setSelectionRange(0, 0); }, n2); await p.keyboard.type('zero'); await p.keyboard.press('Enter'); await sleep(100); await p.evaluate(() => { const t = document.activeElement, i = t.value.indexOf('two') + 2; t.setSelectionRange(i, i); }); await p.keyboard.press('Enter'); await sleep(100); await esc(); const v = await lines(n2), t = await p.evaluate(i => S.cards[i].text, n2);
    const h = await p.evaluate(() => [shiftAlign({ 0: 'center' }, '# Head', '# Head\nbody'), shiftAlign({ 0: 'center', 3: 'right' }, 'a\nb\nc\nd', 'a\nd'), shiftAlign({ title: 'right' }, 'a', '')]);
    need(t === 'zero\none\ntw\no\nthree\nfour' && v.join() === 'left,left,center,center,left,left' && JSON.stringify(h) === '[{"0":"center"},{"0":"center","1":"right"},{"title":"right"}]', { t, v, h }); });
  await check('Lines selected together move together; “Whole note” puts everything in one place again', async () => {
    await p.evaluate(i => { editCard(i); document.activeElement.setSelectionRange(0, document.activeElement.value.indexOf('one') + 1); }, n2); await menu(); await pick('Align these lines: Right'); const v = await lines(n2); await p.evaluate(i => editCard(i), n2); await sleep(150); await menu(); await pick('Align whole note: Centre'); const c = await p.evaluate(i => [S.cards[i].align, S.cards[i].la || null], n2);
    need(v.join() === 'right,right,center,center,left,left' && c[0] === 'center' && c[1] === null, { v, c }); });
  await check('Notes aligned before this version look the same; the alignment is still there after a reload, and Ctrl+Z takes it back', async () => {
    const o = [await al(n3, '.nhead'), await al(n3, 'textarea:not(.nhead):not(.nsub)')]; await esc(); await p.mouse.click(...await mid(n3, '.nhead')); await sleep(600); await menu(); await pick('Align text: Left'); await sleep(900); const one = [await al(n3, '.nhead'), await al(n3, 'textarea:not(.nhead):not(.nsub)')];
    await p.evaluate(() => { document.querySelectorAll('.pop').forEach(x => x.remove()); document.activeElement.blur(); }); await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(500); const undone = await p.evaluate(i => S.cards[i].la || null, n3);
    await p.evaluate(i => { setAlign(S.cards[i], ['title'], 'right'); save(); }, n3); await sleep(1200); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(i => typeof S !== 'undefined' && S && S.cards && S.cards[i], { timeout: 15000 }, n3); const kept = await p.evaluate(i => S.cards[i].la, n3);
    need(o.join() === 'center,center' && one.join() === 'center,left' && undone === null && kept && kept.title === 'right', { o, one, undone, kept }); });

  await check('Share links, files and copies keep the alignment; anything odd in it is dropped', async () => {
    const r = await p.evaluate(() => JSON.stringify(sanitizeCard({ id: 'abcdefgh', type: 'note', x: 0, y: 0, text: 'a', la: { title: 'center', 3: 'right', 4: 'x"><b>', bad: 'left', __proto__: null } }).la)); need(r === '{"3":"right","title":"center"}', r); });

  // #182
  const long = (md, n = 200) => (md ? '# Head\n' : '') + Array.from({ length: n }, (_, i) => `${md ? '- ' : ''}Line ${i} of a long note with enough words in it to wrap when it gets narrow`).join('\n');
  for (const isMd of [false, true]) {
    const [id] = await board([['note', { x: 200, y: 100, w: 420, text: long(isMd) }]]);
    for (const z of [0.2, 0.25, 0.39, 0.6, 1, 1.6])
      await check(`A ${isMd ? 'list' : 'text'} of 200 lines at ${Math.round(z * 100)}%: its side can be dragged and follows the pointer`, async () => {
        await p.evaluate((i, z) => { S.cards[i].w = 420; render(); setZoom(z); select(null); $('#wrap').scrollTo(0, 0); select(i); }, id, z); await sleep(450);
        const a = await box(id), y = Math.min(a.b - 4, 420), x = a.r + 3, d = Math.round(100 * z); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(x + d * i / 10, y); const m = await box(id); await p.mouse.up(); await sleep(200); const w = await p.evaluate(i => S.cards[i].w, id);
        need(Math.abs(m.r - a.r - d) < 2 && Math.abs(w - 420 - d / z) <= 1, { a, m, w, d }); if (z === 0.25 && isMd) await shot('zoom25'); });
    await check(`In the middle of a ${isMd ? 'list' : 'text'} of 200 lines, the lines you look at stay in view while it gets narrower`, async () => {
      await p.evaluate(i => { S.cards[i].w = 420; render(); setZoom(1); select(i); const r = document.querySelector(`#canvas .card[data-id="${i}"]`); $('#wrap').scrollTop = r.offsetTop + r.offsetHeight / 2 - 300; }, id); await sleep(450);
      const f = async () => { const r = await box(id); return (400 - r.y) / r.h; }, a = await f(), r = await box(id); await p.mouse.move(r.r + 3, 400); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(r.r + 3 - i * 18, 400); const m = await f(); await p.mouse.up(); await sleep(300); const c = await f(), w = await p.evaluate(i => S.cards[i].w, id);
      need(w === 240 && Math.abs(m - a) < 0.01 && Math.abs(c - a) < 0.01, { a, m, c, w }); });
  }
  await check('Zoomed in, holding the side at the window’s edge makes the card wider than the window; letting go stops it', async () => {
    const [id] = await board([['note', { x: 40, y: 60, w: 300, text: 'Some words' }]]); await p.evaluate(i => { setZoom(2); $('#wrap').scrollTo(0, 0); select(i); }, id); await sleep(400);
    const a = await box(id), y = a.y + a.h / 2; await p.mouse.move(a.r + 3, y); await p.mouse.down(); await p.mouse.move(1000, y); await p.mouse.move(1290, y); await sleep(1600); await p.mouse.up(); const w = await p.evaluate(i => S.cards[i].w, id); await sleep(300); const z = await p.evaluate(i => S.cards[i].w, id); need(w > 660 && w === z, { w, z }); });
  for (const [ok, n, m] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + m));
  const bad = results.filter(r => !r[0]).length; console.log(`\n${results.length - bad} passed, ${bad} failed.`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
