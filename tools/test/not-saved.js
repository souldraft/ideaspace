// #13: when the browser can't save, a "Not saved" banner appears and stays until a save works; its Export backup
// downloads a backup that imports back. Usage: node test/not-saved.js [appUrl]
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path'), os = require('os');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'ideaspace-dl-'));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  const cdp = await p.createCDPSession(); await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const banner = () => p.evaluate(() => { const b = document.querySelector('#saveBanner'); if (!b) return null; const r = b.getBoundingClientRect(); return { text: b.textContent, visible: r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden', top: document.elementFromPoint(r.x + 20, r.y + r.height / 2)?.closest('#saveBanner') === b }; });
  const edit = text => p.evaluate(t => { addCard('note', 0, 0, { text: t }, { centre: true }); }, text);
  await check('Storage full (QuotaExceededError): editing a card shows the banner, and it is still there 10 seconds later', async () => {
    await p.evaluate(() => { window.__realSave = store.save; store.save = async () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await edit('while full'); await sleep(800); const a = await banner(); await sleep(10000); const c = await banner();
    if (!(a && a.visible && a.top && /Not saved/.test(a.text) && /Export backup/.test(a.text) && c && c.visible)) throw new Error(JSON.stringify({ a, c })); return true; });
  await check('The banner is on top of the board and readable on a phone-width window too', async () => {
    await p.setViewport({ width: 390, height: 800 }); await sleep(300); const r = await banner(); await p.setViewport({ width: 1300, height: 860 }); await sleep(200);
    return !!(r && r.visible && r.top); });
  let file;
  await check('“Export backup” in the banner downloads a backup file', async () => {
    await p.evaluate(() => [...document.querySelectorAll('#saveBanner .btn')].find(x => /Export backup/.test(x.textContent)).click());
    for (let i = 0; i < 40 && !(file = fs.readdirSync(dl).find(f => /\.json$/.test(f))); i++) await sleep(100);
    if (!file) throw new Error('no download'); const d = JSON.parse(fs.readFileSync(path.join(dl, file), 'utf8'));
    return Object.values(d.cards).some(c => c.text === 'while full'); });
  await check('Storage works again: the next edit saves and the banner goes away', async () => {
    await p.evaluate(() => { store.save = window.__realSave; }); await edit('after'); await sleep(1200); return (await banner()) === null; });
  await check('The downloaded backup imports back (the card typed while storage was full is there)', async () => {
    const text = fs.readFileSync(path.join(dl, file), 'utf8');
    await p.evaluate(async text => { S.cards = {}; await importData(new File([text], 'b.json', { type: 'application/json' })); }, text); await sleep(1000);
    return p.evaluate(() => Object.values(S.cards).some(c => c.text === 'while full')); });
  await check('The old storage path (v1) reports a failed write too, instead of waiting forever', async () => {
    const r = await p.evaluate(async () => { const fake = { transaction: () => { const tx = { objectStore: () => ({ put: () => setTimeout(() => tx.onabort && tx.onabort(), 10) }) }; return tx; } };
      const real = store.db; store.db = fake; try { await Promise.race([store.saveV1({ cards: {} }), new Promise((_, rej) => setTimeout(() => rej(new Error('hung')), 1500))]); return 'saved?'; } catch (e) { return e.message; } finally { store.db = real; } });
    if (r === 'hung' || r === 'saved?') throw new Error(r); return true; });
  await b.close(); fs.rmSync(dl, { recursive: true, force: true });
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
