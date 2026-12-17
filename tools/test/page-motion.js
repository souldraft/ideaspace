// #76: Page blocks: a new block fades in without moving, moved blocks glide, the "/" menu grows from the block. Usage: node test/page-motion.js [appUrl]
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
  await p.waitForSelector('#viewSwitch [data-tool-tab="page"]', { timeout: 30000 }); await p.click('#viewSwitch [data-tool-tab="page"]');
  await p.waitForSelector('#toolView .tvnew, #toolView .tvemptynew', { timeout: 30000 }); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
  const blank = await ev(() => !!document.querySelector('#toolView .pgchooser, #toolView .pgdoctitle')); if (!blank) throw new Error('no page');
  await ev(() => { const t = document.querySelector('.pgdoctitle'); t.focus(); }); await p.keyboard.type('Motion'); await k('Enter'); await sleep(300);
  await p.keyboard.type('One'); await k('Enter'); await p.keyboard.type('Two'); await k('Enter'); await p.keyboard.type('Three'); await sleep(600);
  const anims = () => ev(() => Object.fromEntries([...document.querySelectorAll('.pglist > .pgrow')].map(r => [(r.querySelector('textarea') || {}).value, r.getAnimations().map(a => Object.keys(a.effect.getKeyframes()[0]).filter(x => !['offset', 'easing', 'composite', 'computedOffset'].includes(x)).join('+') + '@' + a.effect.getTiming().duration)])));
  await check('A new block only fades in (no movement), and 30 characters typed right after Enter all arrive', async () => {
    await k('Enter'); await sleep(30); const a = await anims();
    const text = 'abcdefghijklmnopqrstuvwxyz1234'; await p.keyboard.type(text); await sleep(500);
    const got = await ev(t => PG.doc.blocks.some(x => x.text === t), text);
    const fresh = a[''] || []; if (!(got && fresh.length === 1 && /^opacity@/.test(fresh[0]))) throw new Error(JSON.stringify({ got, a })); return true; });
  await check('Alt+Shift+↑ moves a block: both blocks glide (translateY, --dur-3)', async () => {
    await ev(() => { const t = [...document.querySelectorAll('.pglist textarea')].find(x => x.value === 'Three'); t.focus(); });
    await p.keyboard.down('Alt'); await p.keyboard.down('Shift'); await k('ArrowUp'); await p.keyboard.up('Shift'); await p.keyboard.up('Alt'); await sleep(40);
    const a = await anims(), d3 = await ev(() => dur(3)); await sleep(400);
    const order = await ev(() => PG.doc.blocks.map(x => x.text).join(','));
    if (!(a.Three && a.Three[0] === 'transform@' + d3 && a.Two && a.Two[0] === 'transform@' + d3 && order.startsWith('One,Three,Two'))) throw new Error(JSON.stringify({ a, order })); return true; });
  await check('"/" in an empty block opens the block menu growing from that block (#69)', async () => {
    await ev(() => { const t = [...document.querySelectorAll('.pglist textarea')].find(x => x.value === 'Two'); t.focus(); t.setSelectionRange(3, 3); }); await k('Enter'); await sleep(300);
    await p.keyboard.type('/'); await sleep(40);
    const r = await ev(() => { const m = document.querySelector('.pop .pgtypemenu'), pop = m && m.closest('.pop'), a = pop && pop.getAnimations()[0]; return { menu: !!m, t: a ? String(a.effect.getKeyframes()[0].transform) : '', origin: pop ? pop.style.transformOrigin : '' }; });
    await k('Escape'); await sleep(300);
    if (!(r.menu && /scale/.test(r.t) && r.origin)) throw new Error(JSON.stringify(r)); return true; });
  await check('Reduced motion: no block moves or fades', async () => {
    await ev(() => setMotionPref('reduce'));
    await ev(() => { const t = [...document.querySelectorAll('.pglist textarea')].find(x => x.value === 'One'); t.focus(); });
    await p.keyboard.down('Alt'); await p.keyboard.down('Shift'); await k('ArrowDown'); await p.keyboard.up('Shift'); await p.keyboard.up('Alt'); await sleep(40);
    const a = await anims(); await ev(() => setMotionPref('device'));
    if (Object.values(a).some(x => x.some(t => /transform|opacity/.test(t)))) throw new Error(JSON.stringify(a)); return true; }); // the current-block colour still changes
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
