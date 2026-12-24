// #92: a slow start shows "Still opening your boards…" and then opens; only storage that never answers gets the error page.
// Usage: node test/boot-slow.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  // A fresh page whose boot.js waits `openMs` before store.open() and `loadMs` before store.load().
  const page = async (openMs, loadMs) => {
    const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); p.__ctx = ctx;
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
    await p.setRequestInterception(true);
    p.on('request', async r => {
      if (!/\/js\/boot\.js(\?|$)/.test(r.url())) return r.continue();
      const src = await (await fetch(r.url())).text();
      const body = src.replace('await store.open();', `await new Promise(r => setTimeout(r, ${openMs})); await store.open();`)
        .replace('S = (await store.load())', `await new Promise(r => setTimeout(r, ${loadMs})); S = (await store.load())`);
      r.respond({ status: 200, contentType: 'text/javascript', body });
    });
    await p.setViewport({ width: 1300, height: 860 }); p.goto(APP, { waitUntil: 'load' }).catch(() => {}); return p;
  };
  const state = p => p.evaluate(() => ({ note: (document.querySelector('#bootSlow') || {}).innerText || '', fatal: !!document.querySelector('.fatal'), started: typeof started !== 'undefined' && started, board: !!document.querySelector('#canvas') }));

  await check('Loading slowly (12 s after storage answered): “Still opening your boards…” shows, no error page; then the app opens and the note goes', async () => {
    const p = await page(0, 12000); await p.waitForFunction(() => !!document.querySelector('#bootSlow') || (typeof started !== 'undefined' && started), { timeout: 40000, polling: 200 }).catch(() => {}); const mid = await state(p); // the 8 s count starts when the scripts run
    await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 }).catch(() => {}); await sleep(500); const end = await state(p);
    await p.__ctx.close();
    if (!(/Still opening your boards/.test(mid.note) && /busy/.test(mid.note) && !mid.started && !mid.fatal && end.started && end.board && !end.note && !end.fatal)) throw new Error(JSON.stringify({ mid, end })); return true; });

  await check('Storage slow to answer (20 s): the note says so and suggests closing other tabs; the app still opens, with no error page', async () => {
    const p = await page(20000, 0); await p.waitForFunction(() => !!document.querySelector('#bootSlow') || (typeof started !== 'undefined' && started), { timeout: 40000, polling: 200 }).catch(() => {}); const mid = await state(p); // as above: the 8 s count starts when the scripts run
    await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 }).catch(() => {}); await sleep(500); const end = await state(p);
    await p.__ctx.close();
    if (!(/another Ideaspace tab/.test(mid.note) && !mid.started && !mid.fatal && end.started && !end.fatal && !end.note)) throw new Error(JSON.stringify({ mid, end })); return true; });

  await check('Storage that never answers: after 30 s the error page explains it (Try again, Report)', async () => {
    const p = await page(1e9, 0); await sleep(22000); const early = await state(p); await sleep(12000); const late = await state(p);
    const text = await p.evaluate(() => document.body.innerText); await p.__ctx.close();
    if (!(!early.fatal && late.fatal && /Storage did not answer/.test(text) && /Try again/.test(text))) throw new Error(JSON.stringify({ early, late })); return true; });

  await check('A normal start shows no note', async () => {
    const p = await page(0, 0); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(9000);
    const st = await state(p); await p.__ctx.close();
    if (!(st.started && !st.note && !st.fatal)) throw new Error(JSON.stringify(st)); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
