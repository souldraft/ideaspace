// #116: short header hints (count + one next-step hint) and the ? shortcut sheet. Usage: node test/hints.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const hint = async (tool, make, sel) => { await ev(t => setToolNow(t), tool); await sleep(500); await ev(make); await sleep(900); return ev(s => { const e = document.querySelector(s); return e ? e.textContent.trim() : null; }, sel); };
  await check('Map header: the count and one hint, under 40 characters (“1 idea · Tab adds an idea”)', async () => {
    const t = await hint('map', () => document.querySelector('#toolView .tvnew, #toolView .tvemptynew').click(), '.mpkeys'); if (!(t && t.length < 40 && /idea/.test(t) && /Tab adds an idea/.test(t))) throw new Error(JSON.stringify(t)); return true; });
  await check('Outline and Page headers are short too (under 40 characters)', async () => {
    const o = await hint('outline', () => document.querySelector('#toolView .tvnew, #toolView .tvemptynew').click(), '.olkeys');
    const g = await hint('page', () => document.querySelector('#toolView .tvnew, #toolView .tvemptynew').click(), '.pgmeta .tvblurb');
    if (!(o && o.length < 40 && g && g.length < 40)) throw new Error(JSON.stringify({ o, g })); return true; });
  await check('? opens the Keyboard shortcuts sheet (Map keys listed), Escape closes it', async () => {
    await ev(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); await p.keyboard.press('Escape'); await sleep(300);
    await p.keyboard.type('?'); await sleep(500);
    const open = await ev(() => { const m = [...document.querySelectorAll('.modal, dialog[open], .sheet')].find(x => /Keyboard shortcuts/i.test(x.textContent)); return m ? /Add a child idea/.test(m.textContent) : false; });
    await p.keyboard.press('Escape'); await sleep(400);
    const closed = await ev(() => ![...document.querySelectorAll('.modal, dialog[open], .sheet')].some(x => /Keyboard shortcuts/i.test(x.textContent)));
    if (!(open && closed)) throw new Error(JSON.stringify({ open, closed })); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
