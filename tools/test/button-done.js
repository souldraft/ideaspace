// #80: buttons say they worked ("Copied ✓", "Exported ✓", "Saved ✓") and come back; deleting 3 cards then Undo brings all 3 back.
// Usage: node test/button-done.js [appUrl]
const fs = require('fs'), os = require('os'), path = require('path'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'ideaspace-done-'));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = b.defaultBrowserContext(); await ctx.overridePermissions(new URL(APP).origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  const cdp = await p.target().createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0');
    const dir = () => navigator.storage.getDirectory(); window.showSaveFilePicker = async opt => (await dir()).getFileHandle(opt.suggestedName, { create: true }); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 40000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => { const home = firstSpace(); const bd = makeCard('board', home, { title: 'Done', x: 100, y: 100 }); const out = [0, 1, 2].map(i => makeCard('note', bd.id, { x: 80 + i * 320, y: 80, text: 'Note ' + i }).id); await saveNow(); openBoard(bd.id); return out; });
  await sleep(500);
  await check('Copy link in the share dialog: the button reads “Copied ✓”, and is back to “Copy link” after 2 seconds', async () => {
    await ev(() => shareBoard()); await p.waitForSelector('.modal .btn.pri'); await sleep(300);
    await ev(() => [...document.querySelectorAll('.modal .btn.pri')].find(x => /Copy link/.test(x.textContent)).click()); await sleep(450);
    const now = await ev(() => document.querySelector('.modal .btn.pri').textContent); await sleep(2000);
    const back = await ev(() => document.querySelector('.modal .btn.pri').textContent); const clip = await ev(() => navigator.clipboard.readText());
    await p.keyboard.press('Escape'); await sleep(200);
    if (!(now === 'Copied ✓' && back === 'Copy link' && /#share=/.test(clip))) throw new Error(JSON.stringify({ now, back, clip: clip.slice(0, 40) })); return true; });
  await check('Export → Markdown: “Exported ✓” shows under the ··· button (Export lives in its menu) for a moment, then goes', async () => {
    await p.click('#moreBtn'); await sleep(300); await p.click('#exportBtn'); await sleep(400); const via = 'moreMenu';
    await ev(() => [...document.querySelectorAll('.xrow')].find(x => /Markdown/.test(x.textContent)).click());
    const tip = await p.waitForFunction(() => { const t = document.querySelector('.donetip'); return t && t.textContent; }, { timeout: 5000 }).then(h => h.jsonValue()).catch(() => null);
    const near = await ev(() => { const t = document.querySelector('.donetip'), r = $('#moreBtn').getBoundingClientRect(); if (!t) return false; const q = t.getBoundingClientRect(); return Math.abs((q.left + q.width / 2) - (r.left + r.width / 2)) < 4 && t.getAttribute('role') === 'status'; });
    await sleep(2000); const gone = await ev(() => !document.querySelector('.donetip'));
    if (!(via && tip === 'Exported ✓' && near && gone)) throw new Error(JSON.stringify({ via, tip, near, gone })); return true; });
  await check('Save to a file: “Saved ✓” shows by the status chip', async () => {
    await ev(() => openSaveDialog()); await p.waitForSelector('.svdlg'); await sleep(300);
    await ev(() => [...document.querySelectorAll('.modal .btn.pri')].pop().click());
    const tip = await p.waitForFunction(() => { const t = document.querySelector('.donetip'); return t && t.textContent; }, { timeout: 8000 }).then(h => h.jsonValue()).catch(() => null);
    await sleep(1800); if (tip !== 'Saved ✓') throw new Error(String(tip)); return true; });
  await check('Deleting 3 cards shows “3 cards deleted” with Undo; Undo brings all 3 back', async () => {
    await ev(ids => { setMsel(ids); }, ids); await sleep(100); await p.keyboard.press('Delete'); await sleep(400);
    const msg = await ev(() => $('#toast').innerText); const gone = await ev(ids => ids.every(id => S.cards[id].trashed), ids);
    await ev(() => $('#toast button').click()); await sleep(500);
    const back = await ev(ids => ids.every(id => S.cards[id] && !S.cards[id].trashed && document.querySelector(`.card[data-id="${id}"]`)), ids);
    if (!(/3 cards deleted/.test(msg) && /Undo/.test(msg) && gone && back)) throw new Error(JSON.stringify({ msg, gone, back })); return true; });
  await b.close(); fs.rmSync(dl, { recursive: true, force: true });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
