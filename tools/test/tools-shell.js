// Step 2.3: the top bar switches tools (Board · Map · Outline · Page · Slides); Board is today's board; the other four
// list their own documents (new, open, rename, Trash + Undo). Usage: node test/tools-shell.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 820 });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const tab = t => p.click(`#viewSwitch [data-tool-tab="${t}"]`).then(() => sleep(400));

  await check('Top bar: Board · Map · Outline · Page · Slides, Board on', () => p.evaluate(() => [...document.querySelectorAll('#viewSwitch .ttab')].map(b => b.textContent.trim() + (b.classList.contains('on') ? '*' : '')).join(' · ') === 'Board* · Map · Outline · Page · Slides'));
  await check('Map tool: its own list over the board; board tools are hidden, the top bar stays; the board is untouched', async () => {
    const before = await p.evaluate(() => JSON.stringify(S));
    await tab('map'); await shot('tool-maps-empty.png');
    const r = await p.evaluate(() => ({ on: document.querySelector('#viewSwitch .ttab.on').dataset.toolTab, title: $('#toolView .tvtitle').textContent, empty: !!$('#toolView .tvempty'),
      rail: getComputedStyle($('#tools')).display, present: getComputedStyle($('#presentBtn')).display, mode: document.body.classList.contains('toolmode') }));
    const same = await p.evaluate(b => JSON.stringify(S) === b, before);
    if (!(r.on === 'map' && r.title === 'Maps' && r.empty && r.rail === 'none' && r.present !== 'none' /* #17: the top bar stays the same on every screen */ && r.mode && same)) throw new Error(JSON.stringify(r)); return true; });
  await check('Board keys and paste do nothing while another tool is open', async () => {
    const n0 = await p.evaluate(() => Object.keys(S.cards).length);
    await p.keyboard.press('n'); await p.keyboard.press('/');
    await p.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/plain', 'pasted'); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }); await sleep(200);
    return p.evaluate(n0 => Object.keys(S.cards).length === n0 && !document.querySelector('.addmenu'), n0); });
  await check('New map: saved in the maps store, opens on its central idea; the title field renames it', async () => {
    await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(500);
    const focused = await p.evaluate(() => document.activeElement.classList.contains('mpedit'));
    await p.keyboard.press('Escape'); await p.focus('#toolView .tvdoctitle'); await p.keyboard.type('Launch flow'); await sleep(700);
    await shot('tool-map-open.png');
    const d = await p.evaluate(async () => (await store.v2.toolDocs('maps')).map(x => [x.title, x.kind, x.rev]));
    if (!(focused && d.length === 1 && d[0][0] === 'Launch flow' && d[0][1] === 'mind' && d[0][2] >= 2)) throw new Error(JSON.stringify({ focused, d })); return true; });
  await check('Esc goes back to the list, which shows the map', async () => {
    await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Escape'); await sleep(300);
    await shot('tool-maps-list.png');
    return p.evaluate(() => [...document.querySelectorAll('#toolView .tvopen b')].map(x => x.textContent).join() === 'Launch flow'); });
  await check('Each tool has its own documents (an outline is not a map)', async () => {
    await tab('outline'); const empty = await p.evaluate(() => !!$('#toolView .tvempty') && $('#toolView .tvtitle').textContent === 'Outlines');
    await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(300); await p.keyboard.type('Week plan'); await sleep(700);
    await tab('page'); const pg = await p.evaluate(() => $('#toolView .tvtitle').textContent === 'Pages' && !!$('#toolView .tvempty'));
    await tab('slides'); const sl = await p.evaluate(() => /make one here|on that board/i.test($('#toolView .tvempty').textContent));
    await shot('tool-slides-empty.png');
    const counts = await p.evaluate(async () => [(await store.v2.toolDocs('maps')).length, (await store.v2.toolDocs('outlines')).length, (await store.v2.toolDocs('pages')).length]);
    if (!(empty && pg && sl && counts.join() === '1,1,0')) throw new Error(JSON.stringify({ empty, pg, sl, counts })); return true; });
  await check('Rename from ⋯; Move to Trash with Undo', async () => {
    await tab('map');
    await p.evaluate(() => { window.ask = async () => 'Renamed flow'; document.querySelector('#toolView .tvmore').click(); });
    await p.evaluate(() => [...document.querySelectorAll('.tvmenu .mitem')].find(x => x.textContent.includes('Rename')).click()); await sleep(400);
    const renamed = await p.evaluate(() => $('#toolView .tvopen b').textContent);
    await p.evaluate(() => document.querySelector('#toolView .tvmore').click()); await p.evaluate(() => [...document.querySelectorAll('.tvmenu .mitem')].find(x => x.textContent.includes('Move to Trash')).click()); await sleep(400);
    const gone = await p.evaluate(async () => !!$('#toolView .tvempty') && (await store.v2.toolDocs('maps')).length === 0 && /Undo/.test($('#toast').innerText));
    await p.evaluate(() => $('#toast button').click()); await sleep(400);
    const back = await p.evaluate(async () => (await store.v2.toolDocs('maps')).length === 1 && $('#toolView .tvopen b').textContent === 'Renamed flow');
    if (!(renamed === 'Renamed flow' && gone && back)) throw new Error(JSON.stringify({ renamed, gone, back })); return true; });
  await check('Board tab: back to the canvas with rail, Present and the cards', async () => {
    await tab('board');
    return p.evaluate(() => !document.body.classList.contains('toolmode') && $('#toolView').hidden && getComputedStyle($('#tools')).display !== 'none' && getComputedStyle($('#presentBtn')).display !== 'none' && document.querySelectorAll('.cv .card').length > 0); });
  await check('Tool documents survive a reload', async () => { await p.reload({ waitUntil: 'load' }); await sleep(1500); await tab('outline');
    return p.evaluate(() => $('#toolView .tvopen b').textContent === 'Week plan'); });
  await check('Phone width: the five tabs fit; the list is one column', async () => {
    await p.setViewport({ width: 390, height: 800 }); await sleep(300); await tab('map'); await shot('tool-maps-phone.png');
    const r = await p.evaluate(() => { const s = $('#viewSwitch').getBoundingClientRect(); return { fits: s.left >= -1 && s.right <= innerWidth + 1, cols: getComputedStyle($('#toolView .tvgrid')).gridTemplateColumns.split(' ').length }; });
    await p.setViewport({ width: 1300, height: 820 }); await tab('board');
    if (!(r.fits && r.cols === 1)) throw new Error(JSON.stringify(r)); return true; });
  await check('Empty hubs explain themselves (no "later step" / "next step") and their own ＋ New button makes one', async () => {
    const out = [];
    for (const [t, st] of [['map', 'maps'], ['outline', 'outlines'], ['page', 'pages'], ['slides', 'decks']]) {
      await p.evaluate(async st => { for (const d of await store.tools.toolDocs(st)) await store.tools.deleteToolDoc(st, d.id, { forever: true }); }, st);
      await tab(t); await new Promise(r => setTimeout(r, 400));
      const r = await p.evaluate(() => { const e = $('#toolView .tvempty'); return e && { text: e.innerText, btn: !!e.querySelector('.tvemptynew') }; });
      if (!r || /later step|next step|arrives/i.test(r.text) || !r.btn || r.text.length < 60) throw new Error(t + ': ' + JSON.stringify(r));
      await p.click('#toolView .tvemptynew'); await new Promise(r => setTimeout(r, 600));
      const opened = await p.evaluate(() => !!$('#toolView .tvback')); const n = await p.evaluate(st => store.tools.toolDocs(st).then(d => d.length), st);
      if (!opened || n !== 1) throw new Error(t + ' new: ' + JSON.stringify({ opened, n }));
      out.push(t);
    }
    await tab('board'); return out.length === 4; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
