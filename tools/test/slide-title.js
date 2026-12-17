// A heading on a slide names the slide in the strip (#15); an own slide title still wins. Usage: node test/slide-title.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const strip = () => p.evaluate(() => [...document.querySelectorAll('.dkslide .dkst')].map(x => x.textContent));
  await p.click('#viewSwitch [data-tool-tab="slides"]'); await sleep(500); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(800); await p.click('.dkstart .dkl-blank'); await sleep(500); // #96: a new deck starts with the layouts
  await check('A new slide is called “Slide 1” in the strip', async () => (await strip())[0] === 'Slide 1');
  await check('Typing a heading on the slide renames it in the strip as you type', async () => {
    await p.evaluate(() => { document.querySelector('.dklayout').click(); }); await sleep(200);
    await p.evaluate(() => [...document.querySelectorAll('.dkopt')].find(x => /Title and text/.test(x.textContent)).click()); await sleep(400);
    const id = await p.evaluate(() => deckSlide().items.find(x => x.own && x.own.type === 'heading').id);
    await p.evaluate(id => { DK.sel = id; drawDeck(); }, id); await sleep(300);
    await p.evaluate(() => { const t = document.querySelector('.dkedit'); t.focus(); t.select(); }); await p.keyboard.type('Why Norway'); await sleep(200);
    const live = (await strip())[0]; await p.evaluate(() => { DK.sel = null; drawDeck(); }); await sleep(300); const after = (await strip())[0];
    if (!(live === 'Why Norway' && after === 'Why Norway')) throw new Error(JSON.stringify({ live, after })); return true; });
  await check('Presenter notes and the slide-title box use the heading too', async () => p.evaluate(() => slideName(deckSlide(), 0) === 'Why Norway'));
  await check('A slide title you type yourself wins over the heading', async () => {
    await p.evaluate(() => commit(d => { d.slides[0].title = 'Intro'; })); await sleep(300); return (await strip())[0] === 'Intro'; });
  await check('Saved: after leaving and coming back the strip still shows the names', async () => {
    await p.evaluate(() => commit(d => { d.slides[0].title = ''; })); await sleep(700); await p.click('.tvback'); await sleep(600); await p.click('.tvopen'); await sleep(800);
    return (await strip())[0] === 'Why Norway'; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
