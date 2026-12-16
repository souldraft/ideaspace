// #67: switching tools: the work area fades in from 8px on the side you moved to; header and rail stay still; input
// is never blocked. Usage: node test/screen-change.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  // the first keyframe of the running animation on an element, and whether the header moved while it ran
  const switchTo = (tab, sel) => p.evaluate(async (tab, sel) => {
    const hd = document.querySelector('#app > header'), y0 = hd.getBoundingClientRect().top, ys = []; let on = true;
    const watch = () => { ys.push(hd.getBoundingClientRect().top); if (on) requestAnimationFrame(watch); }; watch();
    await setTool(tab); const el = document.querySelector(sel), a = el.getAnimations()[0], k = a && a.effect.getKeyframes()[0];
    await new Promise(r => setTimeout(r, 500)); on = false;
    return { tool, from: k && k.transform, op: k && +k.opacity, ms: a && a.effect.getTiming().duration, moved: Math.max(...ys.map(y => Math.abs(y - y0))) };
  }, tab, sel);
  await check('Board → Outline: the work area fades in from 8px on the right (--dur-4); the header does not move', async () => {
    const r = await switchTo('outline', '#toolView');
    if (!(r.tool === 'outline' && r.from === 'translateX(8px)' && r.op === 0 && r.ms === 280 && r.moved < 0.5)) throw new Error(JSON.stringify(r)); return true; });
  await check('Outline → Board: the board comes in from the left', async () => {
    const r = await switchTo('board', '#wrap');
    if (!(r.tool === 'board' && r.from === 'translateX(-8px)' && r.moved < 0.5)) throw new Error(JSON.stringify(r)); return true; });
  await check('Nothing blocks input: “New map” clicked right after switching opens a map', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(60); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
    const ok = await p.evaluate(() => !!toolDocOpen && document.activeElement.classList.contains('mpedit'));
    await p.keyboard.type('Trip'); await p.keyboard.press('Enter'); await sleep(400); await p.click('[data-tool-tab="board"]'); await sleep(600); return ok; });
  await check('Opening a map from the Map hub fades the map in the same way', async () => {
    await p.click('[data-tool-tab="map"]'); await sleep(600);
    const r = await p.evaluate(async () => { document.querySelector('.tvopen').click(); await new Promise(r => setTimeout(r, 120)); const a = document.querySelector('#toolView').getAnimations()[0]; return { open: !!toolDocOpen, from: a && a.effect.getKeyframes()[0].transform }; });
    await p.click('[data-tool-tab="board"]'); await sleep(600);
    if (!(r.open && r.from === 'translateX(8px)')) throw new Error(JSON.stringify(r)); return true; });
  await check('Reduced motion: the switch is immediate, nothing moves', async () => {
    const r = await p.evaluate(async () => { setMotionPref('reduce'); await setTool('slides'); const n = document.querySelector('#toolView').getAnimations().length, a = tool === 'slides'; await setTool('board'); setMotionPref('device'); return { n, a }; });
    if (!(r.n === 0 && r.a)) throw new Error(JSON.stringify(r)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
