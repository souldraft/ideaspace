// The map's centre idea grows so its text is never cut (#16); other ideas with wide letters aren't cut either.
// Usage: node test/map-centre.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const clipped = () => p.evaluate(() => [...document.querySelectorAll('.mpnode')].map(n => { const t = n.querySelector('.mptext'); return { root: n.classList.contains('root'), text: t.textContent, cut: t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1 || t.getBoundingClientRect().right > n.getBoundingClientRect().right - 2 || t.getBoundingClientRect().bottom > n.getBoundingClientRect().bottom - 2 }; }));
  await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(500); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(800);
  for (const [name, text] of [['a short title', 'Trip'], ['capitals and wide letters', 'WWW MMM WORKSHOP MASTERPLAN'], ['a long sentence', 'Planning the whole summer holiday in Norway with the family and the dog'], ['several lines', 'Line one\nLine two is a little longer\nThree']]) {
    await check(`Centre idea with ${name}: nothing is cut, the box grows`, async () => {
      await p.evaluate(t => { const d = MP.doc; d.nodes[d.rootId].text = t; MP.editing = null; drawMap(); }, text); await sleep(300);
      const r = (await clipped()).find(x => x.root); if (!r || r.cut) throw new Error(JSON.stringify(r)); return true; });
  }
  await check('Other ideas with wide letters are not cut either', async () => {
    await p.evaluate(() => { const d = MP.doc; const id = 'zz' + Date.now(); d.nodes[id] = { text: 'MMMMMMMMMMMMMMMMMMMM WWWWWWW' }; d.edges.push({ id: 'e' + id, from: d.rootId, to: id }); drawMap(); }); await sleep(300);
    const r = await clipped(); if (r.some(x => x.cut)) throw new Error(JSON.stringify(r.filter(x => x.cut))); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
