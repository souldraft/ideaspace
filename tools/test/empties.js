// New Page: Enter in the title goes to the body. New Outline: the title has focus on open. Empty "Untitled" notes,
// maps, outlines, pages and decks you leave with nothing in them aren't kept; ones with content are.
// Usage: node test/empties.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const tab = async t => { await p.click(`#viewSwitch [data-tool-tab="${t}"]`); await sleep(500); };
  const count = st => p.evaluate(st => store.tools.toolDocs(st).then(d => d.length), st);
  const newDoc = async () => { await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(600); };
  const back = async () => { await p.click('.tvback'); await sleep(600); };

  await check('New Page: Enter in the title goes to the body (a text block, typing lands there)', async () => {
    await tab('page'); const n0 = await count('pages'); await newDoc();
    const f1 = await p.evaluate(() => document.activeElement.classList.contains('pgdoctitle'));
    if (!f1) await p.click('.pgdoctitle');
    await p.keyboard.type('Trip plan'); await p.keyboard.press('Enter'); await sleep(300); await p.keyboard.type('Day one'); await sleep(700);
    const r = await p.evaluate(() => ({ title: PG.doc.title, blocks: PG.doc.blocks.map(b => [b.type, b.text]), inTitle: document.activeElement.classList.contains('pgdoctitle') }));
    await back(); const n1 = await count('pages');
    if (!(r.title === 'Trip plan' && r.blocks.length === 1 && r.blocks[0][0] === 'p' && r.blocks[0][1] === 'Day one' && !r.inTitle && n1 === n0 + 1)) throw new Error(JSON.stringify({ r, n0, n1 })); return true; });
  await check('An empty page you leave (← All pages) is not kept', async () => { const n0 = await count('pages'); await newDoc(); await back(); return (await count('pages')) === n0; });
  await check('An empty page you leave by switching to another tab is not kept', async () => { await tab('page'); const n0 = await count('pages'); await newDoc(); await tab('board'); await tab('page'); return (await count('pages')) === n0; });
  await check('New Outline: the title has focus on open; an empty one is not kept, one with a line is', async () => {
    await tab('outline'); const n0 = await count('outlines'); await newDoc();
    const focus = await p.evaluate(() => document.activeElement.classList.contains('oldoctitle')); await back(); const n1 = await count('outlines');
    await newDoc(); await p.keyboard.press('Enter'); await sleep(200); await p.keyboard.type('Buy maps'); await sleep(700); await back(); const n2 = await count('outlines');
    if (!(focus && n1 === n0 && n2 === n0 + 1)) throw new Error(JSON.stringify({ focus, n0, n1, n2 })); return true; });
  await check('An empty map is not kept; a map with a typed idea is', async () => {
    await tab('map'); const n0 = await count('maps'); await newDoc(); await back(); const n1 = await count('maps');
    await newDoc(); await p.keyboard.type('Holiday'); await sleep(700); await back(); const n2 = await count('maps');
    if (!(n1 === n0 && n2 === n0 + 1)) throw new Error(JSON.stringify({ n0, n1, n2 })); return true; });
  await check('An empty deck is not kept', async () => { await tab('slides'); const n0 = await count('decks'); await newDoc(); await back(); return (await count('decks')) === n0; });
  for (const [how, go] of [['a click on another tab', t => p.click(`#viewSwitch [data-tool-tab="${t}"]`)], ['no click (a search result, a link)', t => p.evaluate(t => setTool(t), t)]])
    await check(`#159: leaving an empty map, outline, page or deck by ${how}: gone for good, also after its last save would have run`, async () => { const out = {};
      for (const [t, st] of [['map', 'maps'], ['outline', 'outlines'], ['page', 'pages'], ['slides', 'decks']]) { await tab(t); const n0 = await count(st); await newDoc(); await go('board'); await sleep(1100); out[t] = (await count(st)) - n0; }
      if (Object.values(out).some(Boolean)) throw new Error('left behind: ' + JSON.stringify(out)); return true; });
  await check('#159: an idea you are still typing when you leave (no click, no Enter) is saved', async () => {
    await tab('map'); const n0 = await count('maps'); await newDoc(); await p.keyboard.type('Half a thou'); await p.evaluate(() => setTool('board')); await sleep(1100);
    const r = await p.evaluate(async () => (await store.tools.toolDocs('maps')).some(d => Object.values(d.nodes).some(n => n.text === 'Half a thou'))); return r && (await count('maps')) === n0 + 1; });
  await check('A titled but otherwise empty page is kept (a title is content)', async () => {
    await tab('page'); const n0 = await count('pages'); await newDoc(); await p.evaluate(() => document.querySelector('.pgdoctitle').focus()); await p.keyboard.type('Ideas later'); await sleep(700); await back(); return (await count('pages')) === n0 + 1; });
  await check('Board: a new note you leave empty (click away) is removed; one you typed in stays', async () => {
    await tab('board'); const n0 = await p.evaluate(() => Object.keys(S.cards).length);
    await p.evaluate(() => addCard('note', 0, 0, {}, { centre: true })); await sleep(300); const id = await p.evaluate(() => selected);
    await p.mouse.click(1000, 780); await sleep(400);
    const gone = await p.evaluate(id => !S.cards[id] && !document.querySelector(`.card[data-id="${id}"]`), id);
    await p.evaluate(() => addCard('note', 0, 0, {}, { centre: true })); await sleep(300); const id2 = await p.evaluate(() => selected);
    await p.keyboard.type('Keep me'); await sleep(200); await p.mouse.click(1000, 780); await sleep(400);
    const kept = await p.evaluate(id => S.cards[id] && (S.cards[id].title || S.cards[id].text) === 'Keep me', id2);
    const n1 = await p.evaluate(() => Object.keys(S.cards).length);
    if (!(gone && kept && n1 === n0 + 1)) throw new Error(JSON.stringify({ gone, kept, n0, n1 })); return true; });
  await check('Board: an old empty note (not just added) is never removed', async () => {
    const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 60, y: 900, w: 220, text: '' }); save(); render(); select(c.id); return c.id; }); await sleep(200);
    await p.evaluate(() => select(null)); await sleep(300); return p.evaluate(id => !!S.cards[id], id); });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
