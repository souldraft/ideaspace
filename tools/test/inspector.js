// #114: one inspector pattern. Board, Map and Slides show the same right-side inspector: same width (within 2px),
// same header font size, sections in the order Content, Look, Arrange, Links, Danger, and Delete last. It closes
// with ✕ or Esc; on the board it is closed by default and opens from the Style popover.
// Usage: node test/inspector.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const measure = sel => ev(sel => { const a = document.querySelector(sel); if (!a) return null;
    const btns = [...a.querySelectorAll('button')].filter(x => x.offsetParent);
    return { w: Math.round(a.getBoundingClientRect().width), fs: getComputedStyle(a.querySelector('.insp-title')).fontSize, title: a.querySelector('.insp-title').textContent,
      secs: [...a.querySelectorAll(':scope > .insp-sec')].map(s => s.dataset.sec), lastDanger: btns.length && btns[btns.length - 1].classList.contains('danger'),
      labFs: [...new Set([...a.querySelectorAll('.insp-lab')].map(l => getComputedStyle(l).fontSize))] }; }, sel);
  const ORDER = ['Content', 'Look', 'Arrange', 'Links', 'Danger'];
  const inOrder = secs => secs.every((s, i) => i === 0 || ORDER.indexOf(s) > ORDER.indexOf(secs[i - 1])) && secs[secs.length - 1] === 'Danger';
  const got = {};

  const note = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Inspector', x: 60, y: 60 }); openBoard(bd.id);
    const n = makeCard('note', bd.id, { x: 300, y: 260, text: 'Plan the trip' }); await saveNow(); render(); select(n.id); return n.id; });
  await sleep(400);
  await check('Board: the inspector is closed by default (the slim bar is the quick path)', () => ev(() => !document.querySelector('#boardInsp') && !!document.querySelector('.card.sel > .ctb, .card > .ctb')));
  await check('Board: the Style popover’s eye opens it; “Selected card”, sections in order, Delete last', async () => {
    await ev(id => openStyle(id), note); await sleep(300); await p.click('#stylePanel .stinsp'); await sleep(300);
    got.board = await measure('#boardInsp'); const m = got.board;
    if (!(m && m.title === 'Selected card' && inOrder(m.secs) && m.lastDanger)) throw new Error(JSON.stringify(m)); return true; });
  await check('Board: Esc closes it, and it stays closed for the next card until opened again', async () => {
    await ev(() => $('#boardInsp .insp-x').focus()); await p.keyboard.press('Escape'); await sleep(200);
    const gone = await ev(() => !document.querySelector('#boardInsp')); await ev(id => { select(null); select(id); }, note); await sleep(200);
    return gone && ev(() => !document.querySelector('#boardInsp')); });

  await check('Map: “Selected idea” in the same inspector, sections in order, Delete last', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(400); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(800);
    await p.keyboard.type('Trip'); await p.keyboard.press('Tab'); await p.keyboard.type('Pack'); await p.keyboard.press('Enter'); await sleep(300);
    await ev(() => mpSelect(MP.doc.rootId, false)); await sleep(300);
    got.map = await measure('.mpside.insp'); const m = got.map;
    if (!(m && m.title === 'Selected idea' && inOrder(m.secs) && m.lastDanger && m.secs.includes('Look') && m.secs.includes('Links'))) throw new Error(JSON.stringify(m)); return true; });
  await check('Map: ✕ closes it to a small “Details” button, which opens it again', async () => {
    await p.click('.mpside.insp .insp-x'); await sleep(300);
    const closed = await ev(() => !document.querySelector('.mpside.insp') && !!document.querySelector('.insp-collapsed[data-insp="map"] .insp-open'));
    await p.click('.insp-collapsed[data-insp="map"] .insp-open'); await sleep(300);
    return closed && ev(() => !!document.querySelector('.mpside.insp')); });

  await check('Slides: “Selected item” in the same inspector, sections in order, Remove last', async () => {
    await ev(async () => { const d = await store.tools.putToolDoc('decks', { id: 'insp114', title: 'Deck', spaceId: null, tags: [], size: '16:9',
      slides: [{ id: 's1', title: '', items: [{ id: 't', x: 100, y: 100, w: 400, h: 120, own: { type: 'text', text: 'Hello', style: { size: 24 } } }] }] });
      await setTool('slides'); toolDocOpen = d.id; await renderTool(); });
    await sleep(800); await ev(() => { DK.sel = 't'; drawDeck(); }); await sleep(300);
    got.slides = await measure('.dkside.insp'); const m = got.slides;
    if (!(m && m.title === 'Selected item' && inOrder(m.secs) && m.lastDanger)) throw new Error(JSON.stringify(m)); return true; });

  await check('Same width (within 2px), same header and label font sizes in Board, Map and Slides', () => {
    const all = [got.board, got.map, got.slides]; if (all.some(x => !x)) throw new Error(JSON.stringify(got));
    const ws = all.map(x => x.w), fs = new Set(all.map(x => x.fs)), lab = new Set(all.flatMap(x => x.labFs));
    if (Math.max(...ws) - Math.min(...ws) > 2 || Math.abs(ws[0] - 280) > 2 || fs.size !== 1 || lab.size !== 1) throw new Error(JSON.stringify({ ws, fs: [...fs], lab: [...lab] })); return true; });
  await check('Slides: Esc inside the inspector closes it (and not the deck)', async () => {
    await ev(() => $('.dkside.insp .insp-x').focus()); await p.keyboard.press('Escape'); await sleep(300);
    return ev(() => !document.querySelector('.dkside.insp') && !!document.querySelector('.insp-collapsed[data-insp="slides"]') && !!toolDocOpen); });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
