// #75: Outline lines glide when they move (fold, unfold, Alt+Shift+arrows, indent); new lines open in place. Usage: node test/outline-motion.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), k = async (key, n = 1) => { for (let i = 0; i < n; i++) await p.keyboard.press(key); };
  await p.waitForSelector('#viewSwitch [data-tool-tab="outline"]', { timeout: 30000 }); await p.click('#viewSwitch [data-tool-tab="outline"]');
  await p.waitForSelector('#toolView .tvnew, #toolView .tvemptynew', { timeout: 30000 }); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(600);
  await p.keyboard.type('Motion'); await k('Enter'); await sleep(200);
  await p.keyboard.type('Plan'); await k('Enter'); await k('Tab');
  for (const t of ['One', 'Two', 'Three', 'Four', 'Five']) { await p.keyboard.type(t); await k('Enter'); }
  await p.keyboard.down('Shift'); await k('Tab'); await p.keyboard.up('Shift'); await p.keyboard.type('After'); await sleep(700);
  const anims = () => ev(() => Object.fromEntries([...OL.root.querySelectorAll('.ollist > .olrow')].map(r => [r.querySelector('.oltext').value, r.getAnimations().map(a => String(a.effect.getKeyframes()[0].transform || a.effect.getKeyframes()[0].clipPath || '') + '@' + a.effect.getTiming().duration)])));
  const id = t => ev(t => OL.doc.items.find(x => x.text === t).id, t);
  await check('Folding a section with 5 lines: they are hidden, the line below glides up (--dur-3), focus stays on the section', async () => {
    const plan = await id('Plan'); await p.focus(`.olrow[data-id="${plan}"] .oltog`); await k('Enter'); await sleep(40);
    const a = await anims(), d3 = await ev(() => dur(3));
    const foc = await ev(pl => !!document.activeElement.closest(`.olrow[data-id="${pl}"]`), plan); await sleep(400);
    const shown = await ev(() => [...OL.root.querySelectorAll('.ollist > .olrow .oltext')].map(t => t.value));
    if (!(a.After && a.After.length === 1 && /translate\(0px, \d/.test(a.After[0]) && a.After[0].endsWith('@' + d3) && foc && !shown.includes('One') && !shown.includes('Five') && shown.includes('After'))) throw new Error(JSON.stringify({ a, foc, shown })); return true; });
  await check('Unfolding: the 5 lines open downwards in place (clip, fade) and the line below glides down', async () => {
    const plan = await id('Plan'); await p.focus(`.olrow[data-id="${plan}"] .oltog`); await k('Enter'); await sleep(40);
    const a = await anims(); await sleep(400);
    const opened = ['One', 'Two', 'Three', 'Four', 'Five'].every(t => a[t] && a[t].length === 1 && /inset/.test(a[t][0]));
    if (!(opened && a.After && /translate/.test(a.After[0]))) throw new Error(JSON.stringify(a)); return true; });
  await check('Alt+Shift+↑ moves a line up: both lines glide past each other', async () => {
    await p.focus(`.olrow[data-id="${await id('Three')}"] .oltext`); await p.keyboard.down('Alt'); await p.keyboard.down('Shift'); await k('ArrowUp'); await p.keyboard.up('Shift'); await p.keyboard.up('Alt'); await sleep(40);
    const a = await anims(); await sleep(400);
    const order = await ev(() => [...OL.root.querySelectorAll('.ollist > .olrow .oltext')].map(t => t.value).join(','));
    if (!(a.Three && /translate/.test(a.Three[0]) && a.Two && /translate/.test(a.Two[0]) && order.includes('One,Three,Two'))) throw new Error(JSON.stringify({ a, order })); return true; });
  await check('Indenting a line slides it sideways only (--dur-2)', async () => {
    await p.focus(`.olrow[data-id="${await id('Four')}"] .oltext`); await k('Tab'); await sleep(40);
    const a = await anims(), d2 = await ev(() => dur(2)); await sleep(300);
    if (!(a.Four && /translate\(-\d+(\.\d+)?px, 0px\)/.test(a.Four[0]) && a.Four[0].endsWith('@' + d2))) throw new Error(JSON.stringify({ four: a.Four, d2 })); return true; });
  await check('Typing 30 characters right after Enter: nothing is lost while the new line opens', async () => {
    await p.focus(`.olrow[data-id="${await id('After')}"] .oltext`); await p.keyboard.press('End'); await k('Enter');
    const text = 'abcdefghijklmnopqrstuvwxyz1234'; await p.keyboard.type(text); await sleep(500);
    const got = await ev(t => OL.doc.items.some(x => x.text === t), text); if (!got) throw new Error('lost'); return true; });
  await check('Reduced motion: nothing moves', async () => {
    await ev(() => setMotionPref('reduce')); const plan = await id('Plan'); await p.focus(`.olrow[data-id="${plan}"] .oltog`); await k('Enter'); await sleep(40);
    const a = await anims(); await ev(() => setMotionPref('device'));
    if (Object.values(a).some(x => x.length)) throw new Error(JSON.stringify(a)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
