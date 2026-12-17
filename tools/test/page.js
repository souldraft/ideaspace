// Step 2.8: the Page tool (step A). Templates (SOP fields), typing shortcuts, Enter / Backspace, lists and to-dos,
// "/" menu, table, picture, callout, move, undo, delete; live embeds of an outline / a map / a board card;
// Send to Slides from a heading with its section (Source changed / Update / missing); Make a Page from this board.
// Usage: node test/page.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 900 });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async (n, full) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n), fullPage: !!full }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), k = async (key, n = 1) => { for (let i = 0; i < n; i++) await p.keyboard.press(key); };
  const combo = async (mods, key) => { for (const m of mods) await p.keyboard.down(m); await p.keyboard.press(key); for (const m of [...mods].reverse()) await p.keyboard.up(m); };
  const kinds = () => ev(() => PG.doc.blocks.map(b => b.type + (b.type === 'list' && b.ordered ? '#' : '') + ':' + (b.text ?? (b.items ? b.items.map(i => typeof i === 'string' ? i : (i.d ? 'x' : '') + i.t).join('/') : ''))).join(' | '));
  const stored = () => ev(async () => (await store.v2.toolDocs('pages')).find(x => x.id === PG.doc.id));
  const openPage = async () => { await p.click('#viewSwitch [data-tool-tab="page"]'); await sleep(300); await p.click('#toolView .tvopen'); await sleep(700); };

  await check('New page: title focused, a template chooser (Blank, Portfolio, Presentation, Notes, SOP)', async () => {
    await p.click('#viewSwitch [data-tool-tab="page"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
    const r = await ev(() => ({ t: document.activeElement.classList.contains('pgdoctitle'), cards: [...document.querySelectorAll('.pgtplcard b')].map(x => x.textContent).join() }));
    await shot('page-chooser.png');
    return r.t && r.cards === 'Blank,Portfolio,Presentation,Notes,SOP'; });
  await check('Blank: write with Enter; "# " "## " "> " "- " "1. " "[ ] " and "---" change the block', async () => {
    await p.keyboard.type('Field guide'); await ev(() => document.querySelector('.pgtplcard').click()); await sleep(200);
    await p.keyboard.type('# Intro'); await k('Enter'); await p.keyboard.type('Welcome.'); await k('Enter');
    await p.keyboard.type('## Gear'); await k('Enter'); await p.keyboard.type('- Gloves'); await k('Enter'); await p.keyboard.type('Mask'); await k('Enter'); await k('Enter');
    await p.keyboard.type('1. Wash'); await k('Enter'); await p.keyboard.type('Dry'); await k('Enter'); await k('Enter');
    await p.keyboard.type('[ ] Sign out'); await k('Enter'); await k('Enter');
    await p.keyboard.type('> Safety first'); await k('Enter'); await k('Enter'); await p.keyboard.type('---'); await sleep(100); await p.keyboard.type('The end');
    const t = await kinds();
    if (t !== 'h1:Intro | p:Welcome. | h2:Gear | list:Gloves/Mask | list#:Wash/Dry | todo:Sign out | quote:Safety first | divider: | p:The end') throw new Error(t); return true; });
  await check('Saved: the page in storage matches', async () => { await sleep(700); const d = await stored(); return d.title === 'Field guide' && d.blocks.length === 9 && d.blocks[3].items[1] === 'Mask' && d.template === 'blank'; });
  await check('Backspace at the start joins a text block to the one above; on a heading it makes text', async () => {
    await ev(() => pgFocus(PG.doc.blocks[1].id, 0)); await k('Backspace'); await sleep(100);
    const a = await kinds();
    await ev(() => pgFocus(PG.doc.blocks[0].id, 0)); await k('Backspace'); await sleep(100);
    const b2 = await ev(() => PG.doc.blocks[0].type);
    await combo(['Control'], 'z'); await combo(['Control'], 'z'); await sleep(100);
    const back = await kinds();
    if (!(a.startsWith('h1:IntroWelcome. | h2:Gear') && b2 === 'p' && back.startsWith('h1:Intro | p:Welcome.'))) throw new Error(JSON.stringify({ a, b2, back })); return true; });
  await check('Lists: Enter in an item splits it; Backspace at the start of an item joins it; Ctrl+Enter ticks a to-do', async () => {
    await ev(() => pgFocus(PG.doc.blocks[3].id, 3, 0)); await k('Enter'); await sleep(50);
    const s = await ev(() => PG.doc.blocks[3].items.join('/'));
    await k('Backspace'); await sleep(50);
    const j = await ev(() => PG.doc.blocks[3].items.join('/'));
    await ev(() => pgFocus(PG.doc.blocks[5].id, 0, 0)); await combo(['Control'], 'Enter'); await sleep(50);
    const d = await ev(() => PG.doc.blocks[5].items[0].d);
    if (!(s === 'Glo/ves/Mask' && j === 'Gloves/Mask' && d === true)) throw new Error(JSON.stringify({ s, j, d })); return true; });
  await check('"/" opens the block menu; picking Callout makes a callout; its menu changes the kind', async () => {
    await ev(() => pgFocus(PG.doc.blocks[8].id)); await k('Enter'); await p.keyboard.type('/'); await sleep(150);
    const open = await ev(() => !!document.querySelector('.pgtypemenu'));
    await ev(() => [...document.querySelectorAll('.pgtypemenu .mitem')].find(x => /Callout/.test(x.textContent)).click()); await sleep(100);
    await p.keyboard.type('Wear gloves'); await sleep(50);
    await ev(() => document.querySelectorAll('.pgrow')[9].querySelector('.pgmore').click()); await ev(() => [...document.querySelectorAll('.pgmenu .mitem')].find(x => /Warning/.test(x.textContent)).click()); await sleep(100);
    const b7 = await ev(() => PG.doc.blocks[9]);
    if (!(open && b7.type === 'callout' && b7.text === 'Wear gloves' && b7.tone === 'warn')) throw new Error(JSON.stringify({ open, b7 })); return true; });
  await check('Add a table (＋ Add a block), type in cells, ＋ Row from its menu', async () => {
    await ev(() => document.querySelector('.pgadd .btn').click()); await ev(() => [...document.querySelectorAll('.pgtypemenu .mitem')].find(x => /Table/.test(x.textContent)).click()); await sleep(100);
    await p.keyboard.type('Item'); await k('Tab'); await p.keyboard.type('Qty');
    const last = await ev(() => PG.doc.blocks.length - 1);
    await ev(i => document.querySelectorAll('.pgrow')[i].querySelector('.pgmore').click(), last); await ev(() => [...document.querySelectorAll('.pgmenu .mitem')].find(x => /＋ Row/.test(x.textContent)).click()); await sleep(100);
    const t = await ev(() => PG.doc.blocks[PG.doc.blocks.length - 1].rows);
    if (JSON.stringify(t) !== '[["Item","Qty"],["",""],["",""]]') throw new Error(JSON.stringify(t)); return true; });
  await check('A picture block shows the picture with a caption and a description for screen readers', async () => {
    const id = await ev(() => { const b = pgBlock('image'); pgChange(() => PG.doc.blocks.push(b)); return b.id; });
    await ev((id, src) => pgSetPicture({ id }, src), id, PNG); await sleep(100);
    await p.focus('.pgfig .pgalt'); await p.keyboard.type('A grey square'); await sleep(500);
    return ev(id => { const b = PG.doc.blocks.find(x => x.id === id), img = document.querySelector('.pgfig img'); return b.src.startsWith('data:image/png') && b.alt === 'A grey square' && !!img; }, id); });
  await check('Alt+Shift+↑ moves a block up; Ctrl+Z / Ctrl+Y', async () => {
    await ev(() => pgFocus(PG.doc.blocks[2].id)); await combo(['Alt', 'Shift'], 'ArrowUp'); await sleep(100);
    const m = await ev(() => PG.doc.blocks[1].type + PG.doc.blocks[2].type);
    await combo(['Control'], 'z'); const u = await ev(() => PG.doc.blocks[1].type + PG.doc.blocks[2].type);
    await combo(['Control'], 'y'); const r = await ev(() => PG.doc.blocks[1].type + PG.doc.blocks[2].type);
    await combo(['Control'], 'z');
    if (!(m === 'h2p' && u === 'ph2' && r === 'h2p')) throw new Error(JSON.stringify({ m, u, r })); return true; });
  await check('Delete a block from its menu, with Undo', async () => {
    const n = await ev(() => PG.doc.blocks.length);
    await ev(() => document.querySelectorAll('.pgrow')[1].querySelector('.pgmore').click()); await ev(() => [...document.querySelectorAll('.pgmenu .mitem')].pop().click()); await sleep(100);
    const gone = await ev(n => PG.doc.blocks.length === n - 1 && /Block deleted/.test($('#toast').innerText), n);
    await ev(() => $('#toast button').click()); await sleep(100);
    return gone && await ev(n => PG.doc.blocks.length === n, n); });
  await check('Template SOP: version, owner, review date and status are kept; a past review date is flagged', async () => {
    await p.select('.pgtpl', 'sop'); await sleep(200);
    await p.focus('.pgprops input[aria-label="Owner"]'); await p.keyboard.type('Quality team');
    await ev(() => { const d = document.querySelector('.pgprops input[type=date]'); d.value = '2020-01-31'; d.dispatchEvent(new Event('change')); });
    await p.select('.pgprops select', 'approved'); await sleep(700);
    const d = await stored(), flag = await ev(() => !!document.querySelector('.pgdue'));
    await shot('page-sop.png');
    if (!(d.template === 'sop' && d.props.version === '1.0' && d.props.owner === 'Quality team' && d.props.reviewDate === '2020-01-31' && d.props.status === 'approved' && flag)) throw new Error(JSON.stringify(d.props)); return true; });
  await check('Embed an outline (live, read-only): it shows the outline; change the outline and the page shows the change', async () => {
    const oid = await ev(async () => (await store.v2.putToolDoc('outlines', { id: uid(), title: 'Checklist', spaceId: null, tags: [], items: [{ id: 'o1', text: 'Lock the door', depth: 0, kind: 'todo', done: false }] })).id);
    await openPage();
    await ev(() => pgAddAt(PG.doc.blocks.length, 'embed')); await sleep(300);
    await p.select('.modal select[aria-label="Tool"]', 'outline'); await p.select('.modal select[aria-label="Document"]', oid); await sleep(50);
    await ev(() => document.querySelector('.modal .mact .btn.pri').click()); await sleep(700);
    const a = await ev(() => (document.querySelector('.pgembed') || {}).textContent || '');
    await ev(async oid => { const o = await store.v2.toolDoc('outlines', oid); o.items[0].text = 'Lock the back door'; await store.v2.putToolDoc('outlines', o); }, oid);
    await p.click('#toolView .tvback'); await sleep(300); await p.click('#toolView .tvopen'); await sleep(700);
    const b2 = await ev(() => (document.querySelector('.pgembed') || {}).textContent || '');
    const link = await ev(async () => (await store.v2.links()).some(l => l.mode === 'embed' && l.to.tool === 'page'));
    await shot('page-embed.png');
    if (!(/Live from Outline “Checklist”/.test(a) && /Lock the door/.test(a) && /Lock the back door/.test(b2) && link)) throw new Error(JSON.stringify({ a, b2, link })); return true; });
  await check('Embed a map: a picture of the map; Open goes to the Map tool', async () => {
    await ev(async () => { await store.v2.putToolDoc('maps', { id: 'mapE1', title: 'Plan', spaceId: null, tags: [], kind: 'mind', direction: 'right', nodes: { r1: { text: 'Goal' }, c1: { text: 'Step' } }, edges: [{ id: 'e1', from: 'r1', to: 'c1' }], rootId: 'r1' }); });
    await openPage();
    await ev(() => pgAddAt(PG.doc.blocks.length, 'embed')); await sleep(300);
    await p.select('.modal select[aria-label="Tool"]', 'map'); await p.select('.modal select[aria-label="Document"]', 'mapE1'); await sleep(50);
    await ev(() => document.querySelector('.modal .mact .btn.pri').click()); await sleep(600);
    const pic = await ev(() => { const e = [...document.querySelectorAll('.pgembed')].pop(); return !!e.querySelector('.mplines') && /Goal/.test(e.textContent); });
    await ev(() => [...document.querySelectorAll('.pgembedopen')].pop().click()); await sleep(700);
    const inMap = await ev(() => tool === 'map' && MP.doc && MP.doc.id === 'mapE1');
    return pic && inMap; });
  await check('Send to Slides from a heading: the heading and its section become one slide', async () => {
    await openPage();
    const hid = await ev(() => PG.doc.blocks.find(b => b.type === 'h2').id);
    await ev(id => pgOpenSend(PG.doc.blocks.find(b => b.id === id)), hid); await sleep(300);
    await ev(() => document.querySelector('.modal .mact .btn.pri').click()); await sleep(900);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0], it = d.slides[0].items[0]; return { title: d.slides[0].title, tool: it.ref.tool, types: it.ref.snapshot.content.blocks.map(b => b.type).join(','), chip: !!document.querySelector('.pgrow .blchip') }; });
    if (!(r.title === 'Gear' && r.tool === 'page' && r.types.startsWith('h2,list,list,todo') && r.chip)) throw new Error(JSON.stringify(r));
    return true; });
  await check('Change the section → Source changed; Update takes it; Open in Page', async () => {
    await ev(() => { const b = PG.doc.blocks.find(x => x.type === 'list'); pgFocus(b.id, null, 1); }); await p.keyboard.type(' (N95)'); await sleep(700);
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); }); await sleep(800);
    const badge = await ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent), pic = await ev(() => !!document.querySelector('.dkcanvas.edit .dk-page h2'));
    await shot('page-slide.png');
    await ev(() => $('.dkupall').click()); await sleep(700);
    const upd = await ev(async () => (await store.v2.toolDocs('decks'))[0].slides[0].items[0].ref.snapshot.content.blocks[1].items[1]);
    await ev(() => { DK.sel = DK.deck.slides[0].items[0].id; drawDeck(); }); await ev(() => [...document.querySelectorAll('.dkside button')].find(x => x.textContent === 'Open in Page').click()); await sleep(700);
    const back = await ev(() => tool === 'page' && !!PG.root && PG.root.isConnected);
    if (!(badge === 'Source changed' && pic && upd === 'Mask (N95)' && back)) throw new Error(JSON.stringify({ badge, pic, upd, back })); return true; });
  await check('Delete the heading → Source missing (the copy stays)', async () => {
    await ev(() => { const b = PG.doc.blocks.find(x => x.type === 'h2'); pgChange(() => PG.doc.blocks.splice(PG.doc.blocks.indexOf(b), 1)); }); await sleep(700);
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); }); await sleep(800);
    return ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent === 'Source missing' && /Gear/.test($('.dkcanvas.edit').textContent)); });
  await check('Make a Page from this board (⋯ menu): cards become blocks, connected ideas a list; the board is unchanged', async () => {
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(300);
    const before = await ev(() => { const bd = makeCard('board', curSpace, { title: 'Trip ideas' }); const B = bd.id; const a = makeCard('note', B, { x: 100, y: 100, text: 'Root idea' }); const c = makeCard('note', B, { x: 500, y: 100, text: 'Child idea' });
      S.conns.k1 = { id: 'k1', from: a.id, to: c.id }; makeCard('todo', B, { x: 100, y: 400, title: 'Jobs', items: [{ id: 'j1', t: 'Call', d: false }] }); save(); openBoard(B); return JSON.stringify(S.cards); });
    await sleep(600);
    await ev(() => { $('#moreBtn').click(); $('#makePageBtn').click(); }); await sleep(1200);
    const r = await ev(b => ({ same: JSON.stringify(S.cards) === b, title: PG.doc.title }), before);
    const t = await kinds(), links = await ev(async () => (await store.v2.links()).filter(l => l.to.tool === 'page' && l.mode === 'copy').length);
    await shot('page-from-board.png');
    if (!(r.same && r.title === 'Trip ideas' && /p:Root idea \| list:Child idea/.test(t) && /h3:Jobs \| todo:Call/.test(t) && links === 3)) throw new Error(JSON.stringify({ r, t, links })); return true; });
  await check('Pages survive a reload', async () => { await sleep(600); await p.reload({ waitUntil: 'load' }); await sleep(1500); const t = await ev(async () => (await store.v2.toolDocs('pages')).map(o => o.title).sort().join('|')); if (t !== 'Field guide|Trip ideas') throw new Error(t); return true; });
  await check('Phone width: a page fits, no sideways scroll', async () => {
    await p.setViewport({ width: 390, height: 820 }); await p.click('#viewSwitch [data-tool-tab="page"]'); await sleep(300);
    await ev(() => [...document.querySelectorAll('#toolView .tvopen')].find(x => /Field guide/.test(x.textContent)).click()); await sleep(700); await shot('page-phone.png');
    const r = await ev(() => document.querySelector('#toolView').scrollWidth <= innerWidth + 2); await p.setViewport({ width: 1300, height: 900 }); return r; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
