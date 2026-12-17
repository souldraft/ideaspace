// #109: to-do task text wraps inside the card (never cut at the edge) and the card grows to fit; Enter still adds a task.
// Usage: node test/todo-wrap.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const LONG = 'Drag the Ideaspace button to your bookmarks bar so you can save any page with one click, from anywhere';
  for (const w of [1366, 500]) {
    await p.setViewport({ width: w, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(700);
    const id = await ev(async long => { const bd = makeCard('board', firstSpace(), { title: 'Wrap', x: 60, y: 60 }); openBoard(bd.id);
      const t = makeCard('todo', bd.id, { x: 40, y: 120, title: 'Getting started', items: [{ id: uid(), t: long, d: false }, { id: uid(), t: 'Short one', d: true }] }); await saveNow(); render(); return t.id; }, LONG);
    await sleep(500);
    await check(`${w} px: every task line fits inside its row (no cut-off text)`, async () => {
      const r = await ev(id => [...document.querySelectorAll(`.card[data-id="${id}"] .td-item .tdx`)].map(t => [t.scrollWidth, t.clientWidth, t.scrollHeight, t.clientHeight]), id);
      if (!(r.length === 2 && r.every(([sw, cw, sh, ch]) => sw <= cw + 1 && sh <= ch + 1) && r[0][2] > r[1][2] + 5)) throw new Error(JSON.stringify(r)); return true; });
    await check(`${w} px: the card grows to show all of it (nothing clipped)`, async () => {
      const r = await ev(id => { const c = document.querySelector(`.card[data-id="${id}"]`), cr = c.getBoundingClientRect(), last = [...c.querySelectorAll('.td-item .tdx, .td .add')].map(e => e.getBoundingClientRect().bottom); return [Math.round(Math.max(...last)), Math.round(cr.bottom)]; }, id); /* the resize handle overhangs on purpose; check the text */
      if (!(r[0] <= r[1] + 1)) throw new Error(JSON.stringify(r)); return true; });
  }
  await check('Enter in a task adds a new task below and moves there; text stays on one logical line', async () => {
    const id = await ev(() => Object.values(S.cards).find(c => c.type === 'todo' && c.board === cur && c.title === 'Getting started').id);
    await ev(id => { select(id); document.querySelectorAll(`.card[data-id="${id}"] .tdx`)[1].focus(); }, id); await sleep(150);
    await p.keyboard.press('End'); await p.keyboard.press('Enter'); await sleep(250); await p.keyboard.type('Third'); await sleep(250);
    const r = await ev(id => ({ items: S.cards[id].items.map(i => i.t), focus: document.activeElement.classList.contains('tdx') }), id);
    if (!(r.items.length === 3 && r.items[2] === 'Third' && !r.items.some(t => /\n/.test(t)) && r.focus)) throw new Error(JSON.stringify(r)); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
