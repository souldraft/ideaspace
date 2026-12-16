// #66: a sliding highlight behind the active tool tab and the active rail tool. Usage: node test/tab-highlight.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const near = (a, c) => ['left', 'top', 'width', 'height'].every(k => Math.abs(a[k] - c[k]) <= 1);
  const rects = (pill, target) => p.evaluate((pill, target) => { const r = s => { const x = document.querySelector(s).getBoundingClientRect(); return { left: x.left, top: x.top, width: x.width, height: x.height }; }; return [r(pill), r(target)]; }, pill, target);
  await check('One highlight sits behind the active tab (Board); the tab itself is see-through', async () => {
    const [a, c] = await rects('.tabpill', '#viewSwitch .ttab.on');
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector('#viewSwitch .ttab.on')).backgroundColor);
    if (!(near(a, c) && bg === 'rgba(0, 0, 0, 0)')) throw new Error(JSON.stringify({ a, c, bg })); return true; });
  await check('Board → Map: the highlight moves with a transform animation and ends on the Map tab within 1px', async () => {
    await p.click('[data-tool-tab="map"]'); await sleep(40);
    const anims = await p.evaluate(() => document.querySelector('.tabpill').getAnimations().map(a => a.transitionProperty));
    await sleep(900); const [a, c] = await rects('.tabpill', '[data-tool-tab="map"]');
    if (!(anims.includes('transform') && near(a, c))) throw new Error(JSON.stringify({ anims, a, c }));
    await p.click('[data-tool-tab="board"]'); await sleep(900); return true; });
  await check('Rail: one highlight behind the Select tool; it slides to the pen and back', async () => {
    const [a, c] = await rects('.railpill', '#selectTool'); if (!near(a, c)) throw new Error('select ' + JSON.stringify({ a, c }));
    await p.evaluate(() => setMode('pen')); await sleep(40);
    const anims = await p.evaluate(() => document.querySelector('.railpill').getAnimations().map(a => a.transitionProperty));
    await sleep(900); const [a2, c2] = await rects('.railpill', '#drawTool');
    await p.evaluate(() => setMode(null)); await sleep(900); const [a3, c3] = await rects('.railpill', '#selectTool');
    if (!(anims.includes('transform') && near(a2, c2) && near(a3, c3))) throw new Error(JSON.stringify({ anims, a2, c2, a3, c3 })); return true; });
  await check('Reduced motion: the highlight is under the new tab on the next frame, with no animation', async () => {
    await p.evaluate(() => setMotionPref('reduce')); await p.click('[data-tool-tab="outline"]');
    const r = await p.evaluate(() => new Promise(res => requestAnimationFrame(() => { const x = document.querySelector('.tabpill'), t = document.querySelector('[data-tool-tab="outline"]'), a = x.getBoundingClientRect(), c = t.getBoundingClientRect(); res({ dx: Math.abs(a.left - c.left), dw: Math.abs(a.width - c.width), anims: x.getAnimations().length }); })));
    await p.evaluate(() => setMotionPref('device')); await p.click('[data-tool-tab="board"]'); await sleep(900);
    if (!(r.dx <= 1 && r.dw <= 1 && r.anims === 0)) throw new Error(JSON.stringify(r)); return true; });
  await check('Phone width: the highlight still matches the active tab', async () => {
    await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await sleep(800);
    const vis = await p.evaluate(() => { const t = document.querySelector('#viewSwitch .ttab.on'); return !!(t && t.offsetWidth); });
    if (!vis) return true; // the tab bar is hidden at this width: nothing to match
    const [a, c] = await rects('.tabpill', '#viewSwitch .ttab.on'); if (!near(a, c)) throw new Error(JSON.stringify({ a, c })); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
