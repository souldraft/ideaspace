// #96: an empty deck shows no tool rail, a short sentence and five layouts; choosing one makes the first slide (one undo);
// a deck theme (Paper, Walnut, Plain) changes every slide, readable at 4.5:1. Usage: node test/deck-start.js [appUrl]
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
  await check('New deck starts empty: no tool rail, the sentence, and five layout buttons', async () => {
    await p.click('#viewSwitch [data-tool-tab="slides"]'); await sleep(700);
    await ev(() => $('#toolView .tvnew, #toolView .tvemptynew').click()); await sleep(1500);
    const r = await ev(() => ({ rail: !!document.querySelector('.dkrail'), text: (document.querySelector('.dkstart') || {}).textContent || '',
      btns: [...document.querySelectorAll('.dkstart .dklayoutb')].map(x => x.getAttribute('aria-label')), slides: DK.deck.slides.length }));
    if (!(!r.rail && /A deck is a set of slides\. Start with a layout\./.test(r.text) && r.btns.length === 5 && r.slides === 0)) throw new Error(JSON.stringify(r)); return true; });
  await check('Choosing "Two columns" makes the first slide with its boxes; the rail is back', async () => {
    await p.click('.dkstart .dkl-two'); await sleep(600);
    const r = await ev(() => ({ slides: DK.deck.slides.length, items: DK.deck.slides[0].items.map(i => i.own.text), rail: !!document.querySelector('.dkrail') }));
    if (!(r.slides === 1 && r.items.join() === 'Title,Left,Right' && r.rail)) throw new Error(JSON.stringify(r)); return true; });
  await check('One undo takes the slide away and the layouts show again', async () => {
    await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(600);
    const r = await ev(() => ({ slides: DK.deck.slides.length, start: !!document.querySelector('.dkstart') }));
    if (!(r.slides === 0 && r.start)) throw new Error(JSON.stringify(r));
    await p.click('.dkstart .dkl-title-text'); await sleep(600); return true; });
  await check('Themes: Walnut and Plain change the slide (editor and Present), text contrast at least 4.5:1; Paper is the old look', async () => {
    const lum = c => { const m = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const look = () => ev(() => { const c = document.querySelector('.dkstagebox .dkcanvas'), t = c.querySelector('.dko-text'), hd = c.querySelector('.dko-heading'); const cs = getComputedStyle(c);
      return { cls: c.className, bg: cs.backgroundColor, fg: getComputedStyle(t).color, hfg: getComputedStyle(hd).color, theme: DK.deck.theme || null }; });
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const base = await look(), out = []; let present = '';
    for (const k of ['walnut', 'plain', 'paper']) {
      await p.click('.dktheme'); await sleep(300); await ev(i => [...document.querySelectorAll('.dkpop .dkopt')][i].click(), ['paper', 'walnut', 'plain'].indexOf(k)); await sleep(500);
      const r = await look(); out.push({ k, ...r, body: ratio(r.fg, r.bg).toFixed(2), head: ratio(r.hfg, r.bg).toFixed(2) });
      if (k === 'walnut') present = await ev(async () => { presentDeck(DK.deck, 0); await new Promise(r => setTimeout(r, 600)); const c = document.querySelector('#dkpresent .dkcanvas'), cls = c ? c.className : 'none';
        const x = document.querySelector('#dkpresent'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 500)); return cls + (document.querySelector('#dkpresent') ? ' still-open' : ''); });
    }
    const [w, pl, pa] = out;
    const ok = /dkth-walnut/.test(w.cls) && w.bg !== base.bg && +w.body >= 4.5 && +w.head >= 4.5 && /dkth-plain/.test(pl.cls) && +pl.body >= 4.5 && +pl.head >= 4.5
      && pa.theme === null && pa.bg === base.bg && !/dkth-/.test(pa.cls) && /dkth-walnut/.test(present) && !/still-open/.test(present);
    if (!ok) throw new Error(JSON.stringify({ base, out, present })); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
