// #108: every disabled button (top bar, hubs, slide editor) looks disabled — no accent colour in background, border or
// text — and has a title that says why. Usage: node test/disabled-look.js [appUrl]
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
  // the ember family: --c-ember #F15A24 and its hover #FF6A35, also the dark-on-ember text
  const audit = () => ev(() => { const ember = c => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/); if (!m || (m[4] != null && +m[4] < .15)) return false; const [r, g, bl] = [+m[1], +m[2], +m[3]]; return r > 200 && g > 70 && g < 125 && bl < 70; };
    return [...document.querySelectorAll('button:disabled, button[aria-disabled=true], #presentBtn.tboff, #shareBtn.tboff')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => { const cs = getComputedStyle(e);
      return { id: e.id || e.className.toString().slice(0, 30) || e.textContent.trim().slice(0, 20), title: e.title || e.getAttribute('aria-label') || '', bad: [cs.backgroundColor, cs.borderTopColor, cs.color].filter(ember), cursor: cs.cursor }; }); });
  const verdict = (list, need) => { const bad = list.filter(x => x.bad.length || !x.title || x.cursor !== 'not-allowed'); if (bad.length || list.length < need) throw new Error(JSON.stringify({ n: list.length, bad: bad.slice(0, 5) })); return true; };
  await check('Board: disabled top-bar buttons (Undo/Redo at the start) have no accent, a title and a not-allowed cursor', async () => verdict(await audit(), 1));
  for (const t of ['map', 'outline', 'page', 'slides']) await check(`${t} hub: every disabled button looks disabled and says why`, async () => {
    await p.click(`#viewSwitch [data-tool-tab="${t}"]`); await sleep(600); return verdict(await audit(), 1); });
  await check('An empty deck: Present (strip and top bar) and Export are disabled, plain, and say "Add a slide…"', async () => {
    await ev(() => $('#toolView .tvnew, #toolView .tvemptynew').click()); await sleep(900);
    await ev(async () => { if (DK && DK.deck && DK.deck.slides.length) { DK.deck.slides.length = 0; DK.slide = 0; drawDeck(); toolBarState(); } }); await sleep(500);
    const list = await audit(), names = list.map(x => x.title).join(' | ');
    if (!/Add a slide to present/.test(names)) throw new Error('titles: ' + JSON.stringify(list.map(x => [x.id, x.title]))); return verdict(list, 2); });
  await check('Hovering a disabled button does not light it up', async () => {
    const r = await ev(() => { const e = document.querySelector('button:disabled, button[aria-disabled=true]'); return e && e.getBoundingClientRect().toJSON(); });
    if (!r) return true; await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await sleep(200);
    const bg = await ev(() => getComputedStyle(document.querySelector('button:disabled, button[aria-disabled=true]')).backgroundColor);
    if (!/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) throw new Error(bg); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
