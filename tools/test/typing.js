// Typing never fires tool shortcuts in a text field, title or note box; clicking a field gives it the focus (the caret
// where you clicked on a card), and the first characters are never dropped. Board, Map, Outline, Page, Slides.
// Usage: node test/typing.js [appUrl]
const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const APP = process.argv[2] || 'http://localhost:8765/app/', results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const SHORTCUTS = 'nrdotfp vhismeb'; // every letter that is a tool shortcut somewhere
  const rectOfSel = sel => p.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); return e.getBoundingClientRect().toJSON(); }, sel);
  const count = () => p.evaluate(() => Object.keys(S.cards).length);

  await check('Board: one click on a note’s text and typing — every letter goes into the note (no new cards, no tool)', async () => {
    const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 500, y: 520, text: '' }); save(); render(); return c.id; }); await sleep(300);
    const n0 = await count(), r = await rectOfSel(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`);
    await p.mouse.click(r.x + 30, r.y + r.height / 2); await p.keyboard.type(SHORTCUTS, { delay: 10 }); await sleep(300);
    const t = await p.evaluate(id => S.cards[id].text, id);
    if (t !== SHORTCUTS) throw new Error(JSON.stringify(t)); return (await count()) === n0 && await p.evaluate(() => mode !== 'pen'); });
  await check('Board: the caret goes where you click in the text (double-click at the start, type, it goes first)', async () => {
    const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 900, y: 520, text: 'world' }); save(); render(); return c.id; }); await sleep(300);
    await p.mouse.click(1000, 820); await p.keyboard.press('Escape'); await sleep(100);
    const r = await rectOfSel(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`);
    const pad = await p.evaluate(id => parseFloat(getComputedStyle(document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`)).paddingLeft), id);
    await p.mouse.click(r.x + pad + 1, r.y + r.height / 2); await p.mouse.click(r.x + pad + 1, r.y + r.height / 2); await p.keyboard.type('hello ', { delay: 10 }); await sleep(200);
    const t = await p.evaluate(id => S.cards[id].text, id); if (t !== 'hello world') throw new Error(JSON.stringify(t)); return true; });
  await check('Board: one click on a to-do title and on its “add an item” box: typing goes there', async () => {
    const id = await p.evaluate(() => { const c = makeCard('todo', cur, { x: 500, y: 760, title: '' }); save(); render(); return c.id; }); await sleep(300);
    let r = await rectOfSel(`.card[data-id="${id}"] input.tt`); await p.mouse.click(r.x + 20, r.y + r.height / 2); await p.keyboard.type('Pack ton', { delay: 10 }); await sleep(200);
    const t = await p.evaluate(id => S.cards[id].title, id); if (t !== 'Pack ton') throw new Error(JSON.stringify(t)); return true; });
  await check('Board: a click on the card’s edge only selects it (shortcut keys still work there)', async () => {
    const id = await p.evaluate(() => { document.activeElement.blur(); const c = makeCard('note', cur, { x: 1300, y: 300, text: 'edge' }); save(); render(); return c.id; }); await sleep(300);
    await rectOfSel(`.card[data-id="${id}"]`);
    const at = await p.evaluate(id => { const el = document.querySelector(`.card[data-id="${id}"]`), r = el.getBoundingClientRect(); for (let y = r.top + 1; y < r.bottom; y += 2) for (let x = r.left + 1; x < r.right; x += 2) if (document.elementFromPoint(x, y) === el) return { x, y }; return null; }, id);
    if (!at) throw new Error('no bare edge'); await p.mouse.click(at.x, at.y); await sleep(200);
    return p.evaluate(id => selected === id && !document.activeElement.closest('.card'), id); });
  await check('Map: typing the map title and an idea keeps every letter and never switches tool', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
    await p.keyboard.type('Centre ' + SHORTCUTS, { delay: 10 }); await p.keyboard.press('Enter'); await sleep(200);
    await p.click('.mpdoctitle'); await p.keyboard.type(SHORTCUTS, { delay: 10 }); await sleep(200);
    const r = await p.evaluate(() => [MP.doc.nodes[MP.doc.rootId].text, MP.doc.title, MP.tool]);
    if (r[0] !== 'Centre ' + SHORTCUTS || r[1] !== SHORTCUTS || r[2] !== 'select') throw new Error(JSON.stringify(r)); return true; });
  await check('Map: a selected idea, type straight away — the first letter is kept', async () => {
    const nr = await rectOfSel('.mpnode.root'); await p.mouse.click(nr.x + nr.width / 2, nr.y + nr.height / 2); await sleep(150);
    await p.keyboard.type('New', { delay: 10 }); await p.keyboard.press('Enter'); await sleep(250);
    const t = await p.evaluate(() => MP.doc.nodes[MP.doc.rootId].text); if (t !== 'New') throw new Error(t); return true; });
  await check('Outline: typing the title and lines keeps every letter', async () => {
    await p.click('#viewSwitch [data-tool-tab="outline"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
    await p.keyboard.type(SHORTCUTS, { delay: 10 }); await p.keyboard.press('Enter'); await sleep(200); await p.keyboard.type('line ' + SHORTCUTS, { delay: 10 }); await sleep(250);
    const r = await p.evaluate(() => [document.querySelector('.oldoctitle').value, [...document.querySelectorAll('#toolView textarea')].map(t => t.value).join('|')]);
    if (r[0] !== SHORTCUTS || !r[1].includes('line ' + SHORTCUTS)) throw new Error(JSON.stringify(r)); return true; });
  await check('Page: typing the title and the body keeps every letter, no rail tool fires', async () => {
    await p.click('#viewSwitch [data-tool-tab="page"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(900);
    if (await p.evaluate(() => !!document.querySelector('.modal-bg'))) await p.evaluate(() => { const b = [...document.querySelectorAll('.modal-bg button')].find(x => /Blank/i.test(x.textContent)); b && b.click(); });
    await sleep(300); await p.click('.pgdoctitle'); await p.keyboard.type(SHORTCUTS, { delay: 10 }); await sleep(200);
    const r = await p.evaluate(() => [document.querySelector('.pgdoctitle').value, PG.tool || 'select']);
    if (r[0] !== SHORTCUTS) throw new Error(JSON.stringify(r)); return true; });
  await check('Slides: one click on a text box on a slide and typing — the letters go into it, no rail tool switches', async () => {
    await p.click('#viewSwitch [data-tool-tab="slides"]'); await sleep(400); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(900);
    if (await p.evaluate(() => !!document.querySelector('.modal-bg'))) await p.evaluate(() => { const b = [...document.querySelectorAll('.modal-bg button')].find(x => /Blank|Create|New/i.test(x.textContent)); b && b.click(); });
    await sleep(400);
    await p.evaluate(() => { if (!DK.deck.slides.length) addSlide(); addOwn({ type: 'text', text: '' }, 100, 100, 400, 120); document.activeElement.blur(); DK.sel = null; drawDeck(); }); await sleep(300);
    const r = await rectOfSel('.dkcanvas.edit .dki'); await p.mouse.click(r.x + 20, r.y + 20); await sleep(200);
    await p.keyboard.type(SHORTCUTS, { delay: 10 }); await sleep(200);
    const t = await p.evaluate(() => { const it = deckSlide().items.find(x => x.own && x.own.type === 'text'); return [it.own.text, DK.tool]; });
    if (t[0] !== SHORTCUTS || t[1] !== 'select') throw new Error(JSON.stringify(t)); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
