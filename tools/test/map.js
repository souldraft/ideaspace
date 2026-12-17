// Step 2.7: the Map tool. Mind map and flow layouts (right / down / radial), Tab / Enter / F2 / Delete / arrows / Space,
// colour, note, lines with labels, dragging + Tidy, undo, saving; Send to Slides from a branch (Source changed / Update /
// missing); Make a Map from this board; phone width.
// Usage: node test/map.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), k = async (key, n = 1) => { for (let i = 0; i < n; i++) await p.keyboard.press(key); };
  const combo = async (mods, key) => { for (const m of mods) await p.keyboard.down(m); await p.keyboard.press(key); for (const m of mods.reverse()) await p.keyboard.up(m); };
  // the tree as text: "Trip(Pack,Book(Hotel))"
  const tree = () => ev(() => { const t = mpTree(MP.doc), s = id => (MP.doc.nodes[id].text || '') + ((t.children.get(id) || []).length ? '(' + t.children.get(id).map(s).join(',') + ')' : ''); return t.roots.map(s).join(' '); });
  const idOf = text => ev(t => Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === t), text);
  const settled = () => p.waitForFunction(() => ![...document.querySelectorAll('.mpnode')].some(e => e.getAnimations().length), { timeout: 3000 }).catch(() => {});
  const stored = () => ev(async () => (await store.v2.toolDocs('maps'))[0]);

  await check('New map: starts with a central idea being edited', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
    return ev(() => document.activeElement.classList.contains('mpedit') && Object.keys(MP.doc.nodes).length === 1 && MP.doc.rootId === MP.sel); });
  await check('Type ideas: Tab adds a child, Enter adds the next idea beside it', async () => {
    await p.keyboard.type('Trip'); await k('Tab'); await p.keyboard.type('Pack'); await k('Enter');
    await k('Enter'); await p.keyboard.type('Book'); await k('Tab'); await p.keyboard.type('Hotel'); await k('Enter'); await sleep(200);
    const t = await tree(); if (t !== 'Trip(Pack,Book(Hotel))') throw new Error(t);
    return ev(() => document.activeElement.classList.contains('mpnode') && MP.doc.nodes[MP.sel].text === 'Hotel'); });
  await check('Arrow keys move between ideas; F2 edits; Escape cancels the edit', async () => {
    await k('ArrowLeft'); const a = await ev(() => MP.doc.nodes[MP.sel].text);
    await k('ArrowUp'); const b2 = await ev(() => MP.doc.nodes[MP.sel].text);
    await k('F2'); await p.keyboard.type('ing list'); await k('Escape'); await sleep(100);
    const c = await ev(() => MP.doc.nodes[MP.sel].text);
    await k('F2'); await p.keyboard.type('ing list'); await k('Enter'); await sleep(100);
    const d = await ev(() => MP.doc.nodes[MP.sel].text);
    if (!(a === 'Book' && b2 === 'Pack' && c === 'Pack' && d === 'Packing list')) throw new Error(JSON.stringify({ a, b2, c, d })); return true; });
  await check('Typing on a selected idea replaces its text', async () => {
    await k('ArrowDown'); await k('ArrowRight'); await p.keyboard.type('Hostel'); await k('Enter'); await sleep(100);
    return (await tree()) === 'Trip(Packing list,Book(Hostel))'; });
  await check('Saved: the map in storage matches', async () => { await sleep(700); const d = await stored(); return Object.keys(d.nodes).length === 4 && d.edges.length === 3 && d.kind === 'mind' && !!d.rootId; });
  await check('Alt+↑ puts an idea before the one above it', async () => {
    await ev(id => mpSelect(id), await idOf('Book')); await combo(['Alt'], 'ArrowUp'); await sleep(100);
    return (await tree()) === 'Trip(Book(Hostel),Packing list)'; });
  await check('Space folds a branch (shows how many inside) and unfolds it', async () => {
    await k(' '); await sleep(100);
    const r = await ev(() => ({ nodes: document.querySelectorAll('.mpnode').length, fold: (document.querySelector('.mpfold') || {}).textContent }));
    await k(' '); await sleep(100);
    const back = await ev(() => document.querySelectorAll('.mpnode').length);
    if (!(r.nodes === 3 && r.fold === '+1' && back === 4)) throw new Error(JSON.stringify({ r, back })); return true; });
  await check('Colour, note and a label on a line, from the side panel', async () => {
    await ev(() => document.querySelectorAll('.mpside .mpsw')[2].click()); await sleep(100);
    await p.focus('.mpside textarea[aria-label="Note"]'); await p.keyboard.type('Before May'); await sleep(400);
    await p.focus('.mplinkrow input'); await p.keyboard.type('cheap'); await sleep(500);
    const r = await ev(() => { const id = MP.sel, n = MP.doc.nodes[id], e = MP.doc.edges.find(x => x.from === id); return { color: n.color, note: n.note, label: e.label, drawn: [...document.querySelectorAll('.mplabel')].map(t => t.textContent).join(), mark: !!document.querySelector(`.mpnode[data-id="${id}"] .mpnote`) }; });
    await shot('map-editor.png');
    if (!(r.color === '#BBF7D0' && r.note === 'Before May' && r.label === 'cheap' && r.drawn === 'cheap' && r.mark)) throw new Error(JSON.stringify(r)); return true; });
  await check('Join to… adds a line to another idea (drawn dashed in a mind map)', async () => {
    await ev(async id => { mpSelect(id); }, await idOf('Packing list'));
    const target = await idOf('Hostel');
    await p.select('.mpside select[aria-label="Join to another idea"]', target); await sleep(200);
    return ev(() => MP.doc.edges.length === 4 && document.querySelectorAll('.mpline.cross').length === 1); });
  await check('Flow: every line with arrows, loops allowed; Down; Radial for mind maps', async () => {
    await ev(() => document.querySelector('.mprail [data-tool=mode]').click()); await sleep(200);
    const f = await ev(() => ({ kind: MP.doc.kind, arrows: document.querySelectorAll('.mpline[marker-end]').length, dirs: [...document.querySelectorAll('.mpbar [aria-label="Direction"] .vbtn')].map(x => x.textContent).join('|') }));
    await shot('map-flow.png');
    await ev(() => document.querySelector('.mprail [data-tool=mode]').click()); await sleep(100);
    await ev(() => [...document.querySelectorAll('.mpbar .vbtn')].find(x => /Radial/.test(x.textContent)).click()); await sleep(200);
    const r = await ev(() => MP.doc.direction);
    await ev(() => [...document.querySelectorAll('.mpbar .vbtn')].find(x => /Right/.test(x.textContent)).click()); await sleep(100);
    if (!(f.kind === 'flow' && f.arrows === 4 && f.dirs === 'Right|Down' /* #101: icons, not arrow glyphs */ && r === 'radial')) throw new Error(JSON.stringify({ f, r })); return true; });
  await check('Drag an idea to place it; Layout puts it back', async () => {
    await settled(); // #74: ideas glide after a change; grab one once it is still
    const id = await idOf('Hostel'), box = await ev(id => { const r = document.querySelector(`.mpnode[data-id="${id}"]`).getBoundingClientRect(); return { x: r.x + 20, y: r.y + 10 }; }, id);
    await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x + 60, box.y + 90, { steps: 6 }); await p.mouse.up(); await sleep(200);
    const moved = await ev(id => Number.isFinite(MP.doc.nodes[id].x), id);
    const tidyOn = await ev(() => !document.querySelector('.mprail [data-tool=layout]').hasAttribute('aria-disabled'));
    await ev(() => document.querySelector('.mprail [data-tool=layout]').click()); await sleep(100);
    const tidy = await ev(() => Object.values(MP.doc.nodes).every(n => !Number.isFinite(n.x)));
    if (!(moved && tidyOn && tidy)) throw new Error(JSON.stringify({ moved, tidyOn, tidy })); return true; });
  await check('Ctrl+Z undoes; Ctrl+Y redoes', async () => {
    await ev(id => mpSelect(id), await idOf('Trip'));
    await combo(['Control'], 'z'); const u = await ev(() => Object.values(MP.doc.nodes).some(n => Number.isFinite(n.x)));
    await combo(['Control'], 'y'); const r = await ev(() => Object.values(MP.doc.nodes).every(n => !Number.isFinite(n.x)));
    return u && r; });
  await check('Delete removes an idea with its branch; Undo brings it back', async () => {
    await ev(id => mpSelect(id), await idOf('Book')); await k('Delete'); await sleep(100);
    const gone = await ev(() => Object.keys(MP.doc.nodes).length === 2 && /2 ideas deleted/.test($('#toast').innerText));
    await ev(() => $('#toast button').click()); await sleep(100);
    return gone && (await tree()) === 'Trip(Book(Hostel),Packing list)'; });
  await check('Send to Slides from a branch: a new deck, one slide with a picture of the branch; the idea shows In 1 deck', async () => {
    await ev(id => mpSelect(id), await idOf('Book'));
    await ev(() => [...document.querySelectorAll('.mpside button')].find(x => /Send to Slides/.test(x.textContent)).click()); await sleep(300);
    await ev(() => document.querySelector('.modal .mact .btn.pri').click()); await sleep(900);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0], it = d.slides[0].items[0]; return { title: d.slides[0].title, tool: it.ref.tool, texts: it.ref.snapshot.content.nodes.map(n => n.lines.join(' ')).join('|'), chip: !!document.querySelector('.mpnode .mpbl') }; });
    if (!(r.title === 'Book' && r.tool === 'map' && r.texts === 'Book|Hostel' && r.chip)) throw new Error(JSON.stringify(r)); return true; });
  await check('Change the branch → Source changed; Update takes it; Open in Map selects the idea', async () => {
    await ev(id => mpSelect(id), await idOf('Hostel')); await k('F2'); await p.keyboard.type(' by the sea'); await k('Enter'); await sleep(700);
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); }); await sleep(800);
    const badge = await ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent), pic = await ev(() => !!document.querySelector('.dkcanvas.edit .dk-map .mplines'));
    await shot('map-slide.png');
    await ev(() => $('.dkupall').click()); await sleep(700);
    const upd = await ev(async () => (await store.v2.toolDocs('decks'))[0].slides[0].items[0].ref.snapshot.content.nodes[1].lines.join(' '));
    await ev(() => { DK.sel = DK.deck.slides[0].items[0].id; drawDeck(); }); await ev(() => [...document.querySelectorAll('.dkside button')].find(x => x.textContent === 'Open in Map').click()); await sleep(700);
    const back = await ev(() => document.body.classList.contains('toolmode') && MP.doc && MP.doc.nodes[MP.sel].text === 'Book');
    if (!(badge === 'Source changed' && pic && upd === 'Hostel by the sea' && back)) throw new Error(JSON.stringify({ badge, pic, upd, back })); return true; });
  await check('Delete the idea → Source missing (the copy stays)', async () => {
    await k('Delete'); await sleep(700);
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); }); await sleep(800);
    return ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent === 'Source missing' && /Hostel/.test($('.dkcanvas.edit').textContent)); });
  await check('Make a Map from this board (⋯ menu): the board title in the middle, connected ideas nest; the board is unchanged', async () => {
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(300);
    const before = await ev(() => { const bd = makeCard('board', curSpace, { title: 'Ideas' }); const B = bd.id; const a = makeCard('note', B, { x: 100, y: 100, text: 'Root idea' }); const c = makeCard('note', B, { x: 500, y: 100, text: 'Child idea' });
      S.conns.k1 = { id: 'k1', from: a.id, to: c.id }; makeCard('todo', B, { x: 100, y: 400, title: 'Jobs', items: [{ id: 'j1', t: 'Call', d: false }] }); save(); openBoard(B); return JSON.stringify(S.cards); });
    await sleep(600);
    await ev(() => { $('#moreBtn').click(); $('#makeMapBtn').click(); }); await sleep(1200);
    const r = await ev(b => ({ same: JSON.stringify(S.cards) === b, title: MP.doc.title, links: 0 }), before);
    const t = await tree(); r.links = await ev(async () => (await store.v2.links()).filter(l => l.to.tool === 'map' && l.mode === 'copy').length);
    await shot('map-from-board.png');
    if (!(r.same && r.title === 'Ideas' && t === 'Ideas(Root idea(Child idea),Jobs(☐ Call))' && r.links === 3)) throw new Error(JSON.stringify({ r, t })); return true; });
  await check('Maps survive a reload', async () => { await sleep(600); await p.reload({ waitUntil: 'load' }); await sleep(1500); const t = await ev(async () => (await store.v2.toolDocs('maps')).map(o => o.title).sort().join('|')); if (t !== '|Ideas') throw new Error(t); return true; });
  await check('Escape on an idea leaves the map canvas (focus goes to the rail Select button), not the document', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(300); await p.click('#toolView .tvopen'); await sleep(700);
    await ev(() => mpFocus(MP.sel)); await k('Escape'); await sleep(100);
    return ev(() => document.activeElement.matches('.mprail [data-tool=select]') && !!MP.root && MP.root.isConnected); });
  await check('Phone width: the map and its panel fit, no sideways scroll of the page', async () => {
    await p.setViewport({ width: 390, height: 820 }); await sleep(400); await ev(() => drawMap()); await sleep(200); await shot('map-phone.png');
    const r = await ev(() => document.querySelector('#toolView').scrollWidth <= innerWidth + 2); await p.setViewport({ width: 1300, height: 860 }); return r; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
