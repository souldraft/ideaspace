// The view switcher and the Map and Outline views. Usage: node test/views.js [appUrl] [screenshotDir]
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
  await p.goto(APP, { waitUntil: 'load' }); await sleep(1500);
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

  await check('⋯ menu: Make an Outline / a Map / a Page from this board (the board views are hidden in the browser)', async () => (await p.evaluate(() => [...document.querySelectorAll('#moreMenu .fbtn')].filter(b => getComputedStyle(b).display !== 'none' && (b.dataset.view || b.classList.contains('mkfrom'))).map(b => b.dataset.view || b.id).join(' · '))) === 'makeMapBtn · makeOutlineBtn · makePageBtn');
  await check('Without tool storage (the Windows app), the ⋯ menu shows the board views instead', async () => {
    const r = await p.evaluate(() => { document.body.classList.remove('v3'); const v = [...document.querySelectorAll('#moreMenu .fbtn')].filter(b => getComputedStyle(b).display !== 'none' && (b.dataset.view || b.classList.contains('mkfrom'))).map(b => b.dataset.view || b.id).join(' · '); document.body.classList.add('v3'); return v; });
    if (r !== 'map · outline · page · slides') throw new Error(r); return true; });
  await check('Map shows the connected ideas as a tree, and leaves the board as it was', async () => {
    const before = await p.evaluate(() => JSON.stringify(Object.values(S.cards).map(c => [c.id, c.x, c.y])));
    await p.evaluate(() => setView('map')); await sleep(700); await shot('view-map.png');
    const r = await p.evaluate(() => ({ nodes: [...document.querySelectorAll('.mnode .mtext')].map(e => e.textContent), lines: document.querySelectorAll('.maplines path').length, on: currentView() }));
    const after = await p.evaluate(() => JSON.stringify(Object.values(S.cards).map(c => [c.id, c.x, c.y])));
    if (!(r.nodes.length === 7 && r.lines === 6 && r.on === 'map' && !r.nodes.includes('Not connected') && before === after)) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Map direction Down lays it out top to bottom', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.mapbar .vbtn')].find(b => /Down/.test(b.textContent)).click()); await sleep(500);
    const r = await p.evaluate(() => { const n = [...document.querySelectorAll('.mnode')]; const root = n.find(e => /Summer/.test(e.textContent)), kid = n.find(e => /Budget/.test(e.textContent)); return parseFloat(kid.style.top) > parseFloat(root.style.top) + 40; });
    await p.evaluate(() => [...document.querySelectorAll('.mapbar .vbtn')].find(b => /Right/.test(b.textContent)).click()); await sleep(400);
    return r;
  });
  await check('“Keep this layout” moves the cards like the map, back on the Board, and Undo puts them back', async () => {
    const before = await p.evaluate(() => [S.cards.t11.x, S.cards.t11.y, S.cards.t21.y]);
    await p.evaluate(() => [...document.querySelectorAll('.mapbar .btn')].find(b => /Keep this layout/.test(b.textContent)).click()); await sleep(900);
    const r = await p.evaluate(() => ({ view: currentView(), t11: [S.cards.t11.x, S.cards.t11.y], t21: S.cards.t21.y, rootX: S.cards.root.x, loose: [S.cards.loose.x, S.cards.loose.y] }));
    await p.evaluate(() => undo()); await sleep(500);
    const back = await p.evaluate(() => [S.cards.t11.x, S.cards.t11.y, S.cards.t21.y]);
    if (!(r.view === 'board' && r.t11[0] > r.rootX && r.loose[0] === 60 && r.loose[1] === 700 && JSON.stringify(back) === JSON.stringify(before))) throw new Error(JSON.stringify({ r, before, back })); return true;
  });
  await check('Outline lists the board: slides hold their cards, ideas sit under the idea they come from', async () => {
    await p.evaluate(() => setView('outline')); await sleep(700); await shot('view-outline.png');
    const rows = await p.evaluate(() => [...document.querySelectorAll('.orow[data-id]')].map(r => `${parseInt(r.style.paddingLeft) / 22}:${r.dataset.id}`));
    const want = ['0:sl', '1:ins', '0:root', '1:t1', '2:t11', '2:t12', '1:t2', '2:t21', '1:t3', '0:loose'];
    if (JSON.stringify(rows) !== JSON.stringify(want)) throw new Error(rows.join(' ')); return true;
  });
  await check('Typing in the Outline changes the card', async () => {
    await p.click('.orow[data-id="t3"] .otext', { clickCount: 3 }); await p.keyboard.type('Packing list');
    await sleep(500); return p.evaluate(() => S.cards.t3.text === 'Packing list');
  });
  await check('Enter adds a new card after it, connected to the same idea, with the cursor in it', async () => {
    const n0 = await p.evaluate(() => Object.keys(S.cards).length);
    await p.keyboard.press('Enter'); await sleep(900);
    const r = await p.evaluate(() => { const id = document.activeElement.closest('.orow') && document.activeElement.closest('.orow').dataset.id; return { id, n: Object.keys(S.cards).length, linked: Object.values(S.conns).some(k => k.from === 'root' && k.to === id) }; });
    await p.keyboard.type('Snacks'); await sleep(500);
    const text = await p.evaluate(id => S.cards[id] && S.cards[id].text, r.id);
    if (!(r.n === n0 + 1 && r.linked && text === 'Snacks')) throw new Error(JSON.stringify({ ...r, text })); return true;
  });
  await check('Collapsing a branch hides what is inside it', async () => {
    await p.evaluate(() => document.activeElement.blur());
    await p.click('.orow[data-id="t1"] .otog'); await sleep(500);
    const r = await p.evaluate(() => ({ t11: !!document.querySelector('.orow[data-id="t11"]'), count: (document.querySelector('.orow[data-id="t1"] .ocount') || {}).textContent }));
    await p.click('.orow[data-id="t1"] .otog'); await sleep(400);
    return !r.t11 && r.count === '2';
  });
  await check('↗ shows the card on the Board, selected', async () => {
    await p.evaluate(() => document.querySelector('.orow[data-id="t21"] .oshow').click()); await sleep(700);
    return p.evaluate(() => currentView() === 'board' && selected === 't21');
  });
  await check('The old board Page view (code only, until it is removed) still works; the Board tab goes back to the canvas', async () => {
    const s = await p.evaluate(() => SLIDES_TOOL && getComputedStyle($('#slidesBtn')).display === 'none');
    await p.evaluate(() => setView('page')); await sleep(500);
    const pg = await p.evaluate(() => pageMode && !slidesOpen && document.querySelectorAll('#pageView .pblock').length > 0 && currentView() === 'page');
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(400);
    const bd = await p.evaluate(() => !pageMode && !slidesOpen && !altMode && currentView() === 'board');
    if (!(s && pg && bd)) throw new Error(JSON.stringify({ s, pg, bd, st: await p.evaluate(() => [slidesOpen, pageMode, altMode, currentView(), document.elementFromPoint(...(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('#viewSwitch').getBoundingClientRect())).outerHTML.slice(0, 80)]) }));
    return true;
  });
  await check('Undo in the Outline undoes the last edit there', async () => {
    await p.evaluate(() => setView('outline')); await sleep(600);
    await p.click('.orow[data-id="t2"] .otext', { clickCount: 3 }); await p.keyboard.type('Money'); await sleep(450);
    await p.evaluate(() => { document.activeElement.blur(); }); await sleep(200);
    await p.evaluate(() => undo()); await sleep(600);
    return p.evaluate(() => S.cards.t2.text === 'Budget' && document.querySelector('.orow[data-id="t2"] .otext').value === 'Budget');
  });
  await check('Dark mode: Map and Outline are readable', async () => {
    await p.evaluate(() => document.body.classList.add('dark')); await sleep(200); await shot('view-outline-dark.png');
    await p.evaluate(() => setView('map')); await sleep(600); await shot('view-map-dark.png');
    const ok = await p.evaluate(() => { const t = document.querySelector('.mapbar b'); return getComputedStyle(t).color !== getComputedStyle(document.querySelector('#altView')).backgroundColor; });
    await p.evaluate(() => document.body.classList.remove('dark'));
    return ok;
  });
  await check('Phone width: the switcher fits and the Outline is usable', async () => {
    await p.setViewport({ width: 390, height: 800 }); await p.evaluate(() => setView('outline')); await sleep(600); await shot('view-outline-phone.png');
    const r = await p.evaluate(() => { const s = document.querySelector('#viewSwitch').getBoundingClientRect(); return { fits: s.right <= innerWidth + 1 && s.left >= -1, rows: document.querySelectorAll('.orow').length, scroll: document.querySelector('#altView').scrollWidth <= innerWidth + 2 }; });
    await p.setViewport({ width: 1300, height: 820 }); await p.evaluate(() => setView('board'));
    if (!(r.fits && r.rows > 5 && r.scroll)) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Keyboard: Make a Map from this board can be reached in the ⋯ menu and pressed with Enter', async () => {
    await p.evaluate(() => { $('#moreBtn').click(); }); await p.focus('#moreMenu #makeMapBtn'); await p.keyboard.press('Enter'); await sleep(1200);
    const ok = await p.evaluate(() => tool === 'map' && !!MP.doc);
    await p.evaluate(() => setTool('board')); await sleep(400); return ok;
  });
  await check('Map: Flow layout shows every line, loops included, with arrows', async () => {
    await p.evaluate(async () => { checkpoint(); S.conns.loop = { id: 'loop', from: 't21', to: 'root', head: 'end', color: '#5d5953' }; save(); await saveNow(); localStorage.removeItem('ideaspace.map.mm'); await setView('map'); });
    await sleep(500);
    await p.evaluate(() => [...document.querySelectorAll('.mapbar .vbtn')].find(b => b.textContent === 'Flow').click()); await sleep(600); await shot('view-flow.png');
    const r = await p.evaluate(() => ({ nodes: document.querySelectorAll('.mnode').length, lines: document.querySelectorAll('.maplines path.mapline').length, back: document.querySelectorAll('.mapline.back').length, arrows: !!document.querySelector('#mapArrow'), pref: JSON.parse(localStorage.getItem('ideaspace.map.mm')).layout }));
    if (!(r.nodes >= 7 && r.lines === r.nodes && r.back === 1 && r.arrows && r.pref === 'flow')) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Map: Mind map radial puts the root in the middle of its ideas', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.mapbar .vbtn')].find(b => b.textContent === 'Mind map').click()); await sleep(400);
    await p.evaluate(() => [...document.querySelectorAll('.mapbar .vbtn')].find(b => /Radial/.test(b.textContent)).click()); await sleep(600); await shot('view-radial.png');
    const r = await p.evaluate(() => { const n = [...document.querySelectorAll('.mnode')], x = e => parseFloat(e.style.left) + e.offsetWidth / 2; const root = n.find(e => /Summer/.test(e.textContent)); const xs = n.filter(e => e !== root).map(x); return { left: Math.min(...xs) < x(root), right: Math.max(...xs) > x(root), n: n.length }; });
    await p.evaluate(async () => { localStorage.removeItem('ideaspace.map.mm'); checkpoint(); delete S.conns.loop; save(); await saveNow(); });
    if (!(r.left && r.right && r.n >= 7)) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Outline: Tab nests a card under the one above, Shift+Tab lifts it back (one undo step each)', async () => {
    await p.evaluate(() => setView('outline')); await sleep(600);
    await p.click('.orow[data-id="t2"] .otext'); await p.keyboard.press('Tab'); await sleep(600);
    const nested = await p.evaluate(() => ({ line: Object.values(S.conns).some(k => k.from === 't1' && k.to === 't2'), old: Object.values(S.conns).some(k => k.from === 'root' && k.to === 't2'), level: document.querySelector('.orow[data-id="t2"]').getAttribute('aria-level') }));
    await p.keyboard.down('Shift'); await p.keyboard.press('Tab'); await p.keyboard.up('Shift'); await sleep(600);
    const lifted = await p.evaluate(() => ({ line: Object.values(S.conns).some(k => k.from === 'root' && k.to === 't2'), gone: !Object.values(S.conns).some(k => k.from === 't1' && k.to === 't2'), level: document.querySelector('.orow[data-id="t2"]').getAttribute('aria-level') }));
    if (!(nested.line && !nested.old && nested.level === '3' && lifted.line && lifted.gone && lifted.level === '2')) throw new Error(JSON.stringify({ nested, lifted })); return true;
  });
  await check('Outline: "[ ] " makes a to-do and #word shows a tag', async () => {
    await p.click('.orow[data-id="t3"] .otext'); await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control');
    await p.keyboard.type('[ ] Buy sun cream #beach'); await sleep(400);
    await p.keyboard.press('Tab'); // leaves the item without nesting anything (items are not cards)
    await p.evaluate(() => document.activeElement.blur()); await saveNowP(p); await p.evaluate(() => renderAlt()); await sleep(500); await shot('view-outline-todo.png');
    const r = await p.evaluate(() => ({ type: S.cards.t3.type, items: S.cards.t3.items, tag: [...document.querySelectorAll('.orow[data-id="t3"] .otag')].map(e => e.textContent), box: !!document.querySelector('.oitem input[type=checkbox]') }));
    if (!(r.type === 'todo' && r.items.length === 1 && r.items[0].t === 'Buy sun cream #beach' && !r.items[0].d && r.box && r.tag.includes('#beach'))) throw new Error(JSON.stringify(r)); return true;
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
