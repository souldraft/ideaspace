// Step 2.6: the Outline tool. Lines with depth, Enter / Tab / Shift+Tab / Backspace, "[ ] " to-dos, "# " headings,
// #tags, collapse, move, undo, saving; Send to Slides from a point (Source changed / Update); Make an Outline from a board.
// Usage: node test/outline.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 });
  await p.goto(APP, { waitUntil: 'load' }); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), k = (key, n = 1) => (async () => { for (let i = 0; i < n; i++) await p.keyboard.press(key); })();
  const lines = () => ev(() => OL.doc.items.map(i => '  '.repeat(i.depth) + (i.kind === 'todo' ? (i.done ? '[x] ' : '[ ] ') : i.kind === 'heading' ? '# ' : '') + i.text).join('\n'));
  const stored = () => ev(async () => (await store.v2.toolDocs('outlines'))[0]);

  await check('New outline: the title is focused; Enter starts the first line', async () => {
    await p.click('#viewSwitch [data-tool-tab="outline"]'); await sleep(300); await p.click('#toolView .tvnew'); await sleep(500);
    const t = await ev(() => document.activeElement.classList.contains('oldoctitle'));
    await p.keyboard.type('Trip plan'); await k('Enter'); await sleep(200);
    return t && await ev(() => document.activeElement.classList.contains('oltext') && OL.doc.items.length === 1); });
  await check('Type lines: Enter, Tab nests, Shift+Tab lifts; the tree is kept', async () => {
    await p.keyboard.type('Before'); await k('Enter'); await k('Tab'); await p.keyboard.type('Passport'); await k('Enter'); await p.keyboard.type('Tickets #travel');
    await k('Enter'); await k('Tab', 1); await p.keyboard.down('Shift'); await k('Tab', 2); await p.keyboard.up('Shift'); await p.keyboard.type('During'); await sleep(200);
    const l = await lines(); if (l !== 'Before\n  Passport\n  Tickets #travel\nDuring') throw new Error(l); return true; });
  await check('"[ ] " makes a to-do, "# " a heading; #word shows a tag; Ctrl+Enter ticks', async () => {
    await k('Enter'); await p.keyboard.type('[ ] Pack bag'); await sleep(150); await p.keyboard.down('Control'); await k('Enter'); await p.keyboard.up('Control'); await sleep(150);
    await k('Enter'); await sleep(100);
    const kind = await ev(() => OL.doc.items[OL.doc.items.length - 1].kind); // a new line after a to-do is a to-do
    await k('Backspace'); await p.keyboard.type('# After'); await sleep(200);
    const tag = await ev(() => [...document.querySelectorAll('.olrow .otag')].map(x => x.textContent).join());
    const l = await lines(); await shot('outline-editor.png');
    if (!(l === 'Before\n  Passport\n  Tickets #travel\nDuring\n[x] Pack bag\n# After' && kind === 'todo' && tag === '#travel')) throw new Error(JSON.stringify({ l, kind, tag })); return true; });
  await check('Saved: the outline in storage matches (rev went up)', async () => {
    await sleep(700); const d = await stored();
    return d.title === 'Trip plan' && d.items.length === 6 && d.items[2].tags[0] === 'travel' && d.items[4].done === true && d.rev >= 2; });
  await check('Enter in the middle splits the line; Backspace at the start joins it back', async () => {
    await ev(() => olFocus(OL.doc.items[3].id, 3)); await k('Enter'); await sleep(100);
    const split = await lines();
    await k('Backspace'); await sleep(100);
    const joined = await lines();
    if (!(split.includes('Dur\ning') && joined.includes('\nDuring\n'))) throw new Error(JSON.stringify({ split, joined })); return true; });
  await check('Alt+Shift+↑ moves a point with the lines under it', async () => {
    await ev(() => olFocus(OL.doc.items[3].id)); await p.keyboard.down('Alt'); await p.keyboard.down('Shift'); await k('ArrowUp'); await p.keyboard.up('Shift'); await p.keyboard.up('Alt'); await sleep(100);
    const l = await lines(); if (!l.startsWith('During\nBefore\n  Passport')) throw new Error(l); return true; });
  await check('Ctrl+Z undoes the move; Ctrl+Y redoes it', async () => {
    await p.keyboard.down('Control'); await k('z'); await p.keyboard.up('Control'); const u = await lines();
    await p.keyboard.down('Control'); await k('y'); await p.keyboard.up('Control'); const r = await lines();
    await p.keyboard.down('Control'); await k('z'); await p.keyboard.up('Control');
    if (!(u.startsWith('Before') && r.startsWith('During'))) throw new Error(JSON.stringify({ u, r })); return true; });
  await check('Collapse hides the lines under a point and shows how many', async () => {
    await ev(() => document.querySelector('.olrow button.oltog').click()); await sleep(100);
    const r = await ev(() => ({ rows: document.querySelectorAll('.olrow').length, count: (document.querySelector('.olrow .ocount') || {}).textContent }));
    await ev(() => document.querySelector('.olrow button.oltog').click());
    if (!(r.rows === 4 && r.count === '2')) throw new Error(JSON.stringify(r)); return true; });
  await check('⋯ menu: due date; delete a point (with the lines under it) and Undo', async () => {
    await ev(() => document.querySelectorAll('.olrow .olmore')[0].click()); await sleep(100);
    await ev(() => { const d = document.querySelector('.olmenu input[type=date]'); d.value = '2026-12-24'; d.dispatchEvent(new Event('change')); }); await sleep(100);
    const due = await ev(() => OL.doc.items[0].due === '2026-12-24' && !!document.querySelector('.olrow .oldue'));
    await ev(() => document.querySelectorAll('.olrow .olmore')[0].click()); await ev(() => [...document.querySelectorAll('.olmenu .mitem')].pop().click()); await sleep(100);
    const gone = await ev(() => OL.doc.items.length === 3 && /3 lines deleted/.test($('#toast').innerText));
    await ev(() => $('#toast button').click()); await sleep(100);
    const back = await ev(() => OL.doc.items.length === 6);
    if (!(due && gone && back)) throw new Error(JSON.stringify({ due, gone, back })); return true; });
  await check('Send to Slides from a point: a new deck, one slide with the point and its lines', async () => {
    await ev(() => document.querySelectorAll('.olrow .olmore')[0].click()); await ev(() => [...document.querySelectorAll('.olmenu .mitem')].find(x => /Send to Slides/.test(x.textContent)).click()); await sleep(300);
    await shot('outline-send.png');
    await ev(() => document.querySelector('.modal .mact .btn.pri').click()); await sleep(900);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; const it = d.slides[0].items[0]; return { title: d.slides[0].title, tool: it.ref.tool, lines: it.ref.snapshot.content.items.map(x => x.depth + x.text).join('|'), chip: !!document.querySelector('.olrow .blchip') }; });
    if (!(r.title === 'Before' && r.tool === 'outline' && r.lines === '0Before|1Passport|1Tickets #travel' && r.chip)) throw new Error(JSON.stringify(r)); return true; });
  await check('Change a line under it → the slide says Source changed; Update takes the new lines; Open in Outline', async () => {
    await ev(() => olFocus(OL.doc.items[1].id)); await p.keyboard.type(' (renew)'); await sleep(700);
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); }); await sleep(800);
    const badge = await ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent);
    await shot('outline-slide-changed.png');
    await ev(() => $('.dkupall').click()); await sleep(700);
    const upd = await ev(async () => (await store.v2.toolDocs('decks'))[0].slides[0].items[0].ref.snapshot.content.items[1].text);
    await ev(() => { DK.sel = DK.deck.slides[0].items[0].id; drawDeck(); }); await ev(() => [...document.querySelectorAll('.dkside button')].find(x => x.textContent === 'Open in Outline').click()); await sleep(700);
    const back = await ev(() => document.body.classList.contains('toolmode') && [...document.querySelectorAll('.oltext')].some(t => t.value === 'Passport (renew)'));
    if (!(badge === 'Source changed' && upd === 'Passport (renew)' && back)) throw new Error(JSON.stringify({ badge, upd, back })); return true; });
  await check('Delete the point → Source missing (the copy stays)', async () => {
    await ev(() => { const it = OL.doc.items[0]; olChange(() => { const [a, b2] = olSubtree(OL.doc.items, 0); OL.doc.items.splice(a, b2 - a); olFix(); }); }); await sleep(700);
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); }); await sleep(800);
    return ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent === 'Source missing' && /Passport/.test($('.dkcanvas.edit').innerText)); });
  await check('Make an Outline from this board (⋯ menu): cards become lines, connected ideas nest; the board is unchanged', async () => {
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(300);
    const before = await ev(() => { const bd = makeCard('board', curSpace, { title: 'Ideas' }); const B = bd.id; const a = makeCard('note', B, { x: 100, y: 100, text: 'Root idea' }); const c = makeCard('note', B, { x: 500, y: 100, text: 'Child idea' });
      S.conns.k1 = { id: 'k1', from: a.id, to: c.id }; makeCard('todo', B, { x: 100, y: 400, title: 'Jobs', items: [{ id: 'j1', t: 'Call', d: false }] }); save(); openBoard(B); return JSON.stringify(S.cards); });
    await sleep(600);
    await ev(() => { $('#moreBtn').click(); $('#makeOutlineBtn').click(); }); await sleep(1200);
    const r = await ev(b => ({ same: JSON.stringify(S.cards) === b, lines: OL.doc.items.map(i => i.depth + (i.kind === 'todo' ? '[ ]' : '') + i.text).join('|'), title: OL.doc.title }), before);
    await shot('outline-from-board.png');
    if (!(r.same && r.title === 'Ideas' && r.lines.includes('0Root idea|1Child idea') && r.lines.includes('0Jobs|1[ ]Call'))) throw new Error(JSON.stringify(r)); return true; });
  await check('Outlines survive a reload', async () => { await sleep(600); await p.reload({ waitUntil: 'load' }); await sleep(1500); return (await ev(async () => (await store.v2.toolDocs('outlines')).map(o => o.title).sort().join())) === 'Ideas,Trip plan'; });
  await check('Phone width: an outline fits, no sideways scroll', async () => {
    await p.setViewport({ width: 390, height: 820 }); await p.click('#viewSwitch [data-tool-tab="outline"]'); await sleep(300); await p.click('#toolView .tvopen'); await sleep(600); await shot('outline-phone.png');
    const r = await ev(() => document.querySelector('#toolView').scrollWidth <= innerWidth + 2); await p.setViewport({ width: 1300, height: 860 }); return r; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
