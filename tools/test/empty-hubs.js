// #106: an empty hub shows one way to start: "Make a … from this board" first (when the board has cards), then
// "Start an empty …"; no second "New …" in the header. Usage: node test/empty-hubs.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1366, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const firstLine = await ev(() => { const n = children(cur).find(k => k.type === 'note' && !k.trashed); return n ? ((n.title || n.text || '').split('\n').find(l => l.trim()) || '').replace(/^#+\s*/, '').trim() : ''; });
  const hubState = () => ev(() => { const tv = $('#toolView'), btns = [...tv.querySelectorAll('button')].filter(e => e.getClientRects().length).map(e => e.textContent.trim());
    return { starts: btns.filter(t => /New map|Start an empty map/.test(t)).length, from: btns.filter(t => /Make a map from this board/.test(t)).length, header: !!tv.querySelector('.tvnew'), empty: !!tv.querySelector('.tvempty'),
      primary: (tv.querySelector('.tvempty .btn.pri') || {}).textContent }; });
  await check('Empty Maps hub on the welcome board: one start button, plus "Make a map from this board" first (primary)', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(700); const r = await hubState();
    if (!(r.starts === 1 && r.from === 1 && !r.header && r.empty && /from this board/.test(r.primary))) throw new Error(JSON.stringify(r)); return true; });
  await check('Clicking it opens a map whose ideas include the welcome note’s first line', async () => {
    await ev(() => $('#toolView .tvfromboard').click()); await sleep(2000);
    const r = await ev(async () => { const d = (await store.tools.toolDocs('maps'))[0]; return { n: (await store.tools.toolDocs('maps')).length, txt: d ? JSON.stringify(d) : '' }; });
    if (!(r.n === 1 && firstLine && r.txt.includes(firstLine.slice(0, 20)))) throw new Error(JSON.stringify({ n: r.n, firstLine, sample: r.txt.slice(0, 200) })); return true; });
  await check('#156: the start buttons stand in one line on every empty hub, phone width too (rows, no button lower than its row)', async () => {
    const out = {}; for (const w of [1366, 390]) { await p.setViewport({ width: w, height: 860 }); for (const t of ['outline', 'page', 'slides']) {
      await ev(t => setTool(t), t); await sleep(700);
      out[w + t] = await ev(() => { const a = document.querySelector('#toolView .tvemptyacts'), r = [...a.children].map(e => e.getBoundingClientRect()), gap = parseFloat(getComputedStyle(a).rowGap); let last = r[0], ok = r.length > 1;
        for (const x of r.slice(1)) { const same = Math.abs(x.top - last.top) < 1, next = x.left < last.right && Math.abs(x.top - last.bottom - gap) < 1; ok = ok && (same || next); last = x; } return ok || r.map(x => Math.round(x.top)); }); } }
    await p.setViewport({ width: 1366, height: 860 }); await ev(() => setTool('map')); await sleep(400);
    if (!Object.values(out).every(v => v === true)) throw new Error(JSON.stringify(out)); return true; });
  await check('With one map saved, the header "New map" shows and the empty state does not', async () => {
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(600); await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(800);
    const r = await hubState(); if (!(r.header && !r.empty)) throw new Error(JSON.stringify(r)); return true; });
  await check('On a board with no cards: only "Start an empty outline", and it is the primary button', async () => {
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(500);
    await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Blank', x: 900, y: 900 }); await saveNow(); openBoard(bd.id); }); await sleep(600);
    await p.click('#viewSwitch [data-tool-tab="outline"]'); await sleep(700);
    const r = await ev(() => { const tv = $('#toolView'); return { from: !!tv.querySelector('.tvfromboard'), pri: (tv.querySelector('.tvempty .btn.pri') || {}).textContent, header: !!tv.querySelector('.tvnew') }; });
    if (!(r.from === false && r.pri === 'Start an empty outline' && !r.header)) throw new Error(JSON.stringify(r)); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
