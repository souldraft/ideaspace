// #127 the everyday Export backup holds everything: boards and pictures plus maps, outlines, pages and decks; Import backup
// brings them back after the browser storage was emptied. If the documents can't be read, the boards are still saved.
// Usage: node test/backup-full.js [appUrl]
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'is127-'));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const open = async () => {
    const p = await b.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
    await p.goto(APP, { waitUntil: 'load', timeout: 90000 });
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && store.tools, { timeout: 60000 }); await sleep(600);
    const cdp = await p.target().createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir }); return p;
  };
  let kept = 0; // each download has the same name: move it aside, or the next one replaces it
  const download = async p => {
    const had = new Set(fs.readdirSync(dir)); await p.evaluate(() => { exportData(); });
    for (let i = 0; i < 75; i++) { await sleep(200); const f = fs.readdirSync(dir).find(n => !had.has(n) && n.endsWith('.json')); if (f) { await sleep(300); const to = path.join(dir, 'kept-' + ++kept + '.json'); fs.renameSync(path.join(dir, f), to); return to; } }
    throw new Error('no file'); };
  let p = await open();
  await p.evaluate(async () => {
    const bd = makeCard('board', firstSpace(), { title: 'Backup test', x: 100, y: 100 }); makeCard('note', bd.id, { x: 100, y: 100, text: 'Keep me' }); await saveNow();
    await store.tools.putToolDoc('maps', { id: 'm127', title: 'Backup map', kind: 'mind', rootId: 'n1', nodes: { n1: { text: 'Centre' }, n2: { text: 'Branch' } }, edges: [{ id: 'e1', from: 'n1', to: 'n2' }] });
    for (const st of ['outlines', 'pages', 'decks']) await store.tools.putToolDoc(st, { id: 'd127' + st, title: 'Backup ' + st });
  });
  const all = p => p.evaluate(async () => { const o = {}; for (const st of ['maps', 'outlines', 'pages', 'decks']) o[st] = (await store.tools.toolDocs(st)).map(d => d.title).filter(t => /^Backup /.test(t)); return JSON.stringify(o); });
  const want = await all(p); let file;
  await check('Export backup holds the board and one map, outline, page and deck', async () => {
    if (want !== '{"maps":["Backup map"],"outlines":["Backup outlines"],"pages":["Backup pages"],"decks":["Backup decks"]}') throw new Error('setup ' + want);
    file = await download(p); const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Object.values(d.cards).some(c => c.text === 'Keep me')) throw new Error('no board');
    for (const st of ['maps', 'outlines', 'pages', 'decks']) if (!(d.tools && d.tools[st].some(x => x.title.startsWith('Backup ')))) throw new Error('missing ' + st);
    return !d.incomplete; });
  await check('If the documents cannot be read, the boards are still saved, and a message says so', async () => {
    await p.evaluate(() => { store.tools.__t = store.tools.toolDocs; store.tools.toolDocs = async () => { throw new Error('blocked'); }; });
    const f = await download(p); const msg = await p.evaluate(() => { store.tools.toolDocs = store.tools.__t; return document.body.innerText; });
    const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (!/could not be read/.test(msg)) throw new Error('no message'); return Object.values(d.cards).some(c => c.text === 'Keep me') && d.incomplete === true; });
  await check('Import backup into an emptied browser brings back the board and every document', async () => {
    await p.close(); const w = await b.newPage(); await w.goto(new URL('../tools/', APP).href, { waitUntil: 'load' }).catch(() => {});
    await w.evaluate(async () => { localStorage.clear(); for (const d of (await indexedDB.databases())) await new Promise(r => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }); }); await w.close();
    p = await open(); if (/Backup /.test(await all(p))) throw new Error('not empty');
    await p.evaluate(async t => { await importData(new File([t], 'b.json')); }, fs.readFileSync(file, 'utf8')); await sleep(500);
    const got = await all(p); if (got !== want) throw new Error(got); return p.evaluate(() => Object.values(S.cards).some(c => c.text === 'Keep me') && !('tools' in S)); });
  await b.close(); fs.rmSync(dir, { recursive: true, force: true });
  let fail = 0; for (const [ok, n, m] of results) { if (!ok) fail++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (ok || !m ? '' : '  →  ' + m)); }
  console.log(`${results.length - fail} passed, ${fail} failed.`); process.exit(fail ? 1 : 0);
})();
