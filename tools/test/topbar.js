// The top bar is the same on every screen (#17): the tabs never move; Undo / Redo work in the tools; Present plays an
// open deck; Share says it is for boards. Usage: node test/topbar.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const tab = async t => { await p.click(`#viewSwitch [data-tool-tab="${t}"]`); await sleep(500); };
  const pos = () => p.evaluate(() => { const r = document.querySelector('#viewSwitch').getBoundingClientRect(); return Math.round(r.x) + ',' + Math.round(r.y); });
  for (const W of [1300, 1000, 800, 390]) {
    await check(`At ${W} px wide the tabs stay in the same place on Board, Map, Outline, Page and Slides (hubs and open documents)`, async () => {
      await p.setViewport({ width: W, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1400);
      const seen = { board: await pos() };
      for (const t of ['map', 'outline', 'page', 'slides']) { await tab(t); seen[t] = await pos(); await p.click('.tvnew, .tvemptynew'); await sleep(700); seen[t + ' open'] = await pos(); }
      await tab('board'); seen['board again'] = await pos();
      if (new Set(Object.values(seen)).size !== 1) throw new Error(JSON.stringify(seen)); return true; });
  }
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1400);
  await check('Undo and Redo in the top bar undo the open outline (and are off in the list)', async () => {
    await tab('outline'); const offInList = await p.evaluate(() => document.querySelector('#undoBtn').disabled && !!document.querySelector('#undoBtn').offsetParent);
    await p.click('.tvnew, .tvemptynew'); await sleep(600); await p.keyboard.press('Enter'); await sleep(200); await p.keyboard.type('Buy maps'); await sleep(900);
    const before = await p.evaluate(() => OL.doc.items.map(i => i.text).join('|'));
    const can = await p.evaluate(() => !document.querySelector('#undoBtn').disabled); await p.click('#undoBtn'); await sleep(300);
    const after = await p.evaluate(() => OL.doc.items.map(i => i.text).join('|')); const canRedo = await p.evaluate(() => !document.querySelector('#redoBtn').disabled);
    await p.click('#redoBtn'); await sleep(300); const again = await p.evaluate(() => OL.doc.items.map(i => i.text).join('|'));
    if (!(offInList && can && before !== after && canRedo && again === before)) throw new Error(JSON.stringify({ offInList, can, before, after, canRedo, again })); return true; });
  await check('Present in Slides plays the open deck; Share explains it is for boards', async () => {
    await tab('slides'); await p.click('.tvnew, .tvemptynew'); await sleep(700); await p.click('.dkstart .dkl-title'); await sleep(500); /* #96: a new deck starts with the layouts */
    await p.click('#presentBtn'); await sleep(500); const playing = await p.evaluate(() => !!document.querySelector('#dkpresent'));
    await p.keyboard.press('Escape'); await sleep(400);
    await p.click('#shareBtn'); await sleep(200); const t = await p.evaluate(() => document.querySelector('#toast').textContent);
    if (!(playing && /for boards/.test(t))) throw new Error(JSON.stringify({ playing, t })); return true; });
  await check('Back on the Board, Undo, Share and Present do their usual board jobs', async () => {
    await tab('board'); const id = await p.evaluate(() => { addCard('note', 0, 0, { text: 'undo me' }, { centre: true }); return selected; }); await sleep(300);
    await p.evaluate(() => document.activeElement.blur()); await p.click('#undoBtn'); await sleep(300); const undone = await p.evaluate(id => !S.cards[id], id);
    const off = await p.evaluate(() => !document.querySelector('#shareBtn').classList.contains('tboff') && !document.querySelector('#presentBtn').classList.contains('tboff'));
    if (!(undone && off)) throw new Error(JSON.stringify({ undone, off })); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
