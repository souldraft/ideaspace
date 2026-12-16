// #56: the motion helper (app/js/motion.js), reduced motion as body[data-motion], Settings → Motion, and ?slowmo.
// Usage: node test/motion-setting.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
  await p.setViewport({ width: 1300, height: 860 });
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  // A menu: its own transitions and any animation the helper plays on it.
  const menuMotion = () => p.evaluate(async () => {
    const btn = document.querySelector('#moreBtn, [aria-controls="moreMenu"], #moreMenuBtn') || [...document.querySelectorAll('header button')].find(x => /More/i.test(x.title || x.getAttribute('aria-label') || ''));
    btn.click(); await new Promise(r => setTimeout(r, 30));
    const m = document.querySelector('#moreMenu:not([hidden]), .menu:not([hidden])'); enter(m, { from: 'scale', origin: 'top right' });
    const anims = m.getAnimations({ subtree: true }).map(a => { const kf = a.effect.getKeyframes(); return { moves: kf.some(k => k.transform && k.transform !== 'none'), ms: a.effect.getTiming().duration }; });
    const cs = getComputedStyle(m), d = cs.transitionDuration.split(',').map(x => parseFloat(x) * (/ms/.test(x) ? 1 : 1000));
    btn.click(); return { anims, prop: cs.transitionProperty, longest: Math.max(...d), motion: document.body.dataset.motion };
  });
  await check('Device set to reduced motion: body is marked reduce; a menu plays no movement and any fade is 140 ms or less', async () => {
    const r = await menuMotion();
    if (!(r.motion === 'reduce' && r.anims.length && r.anims.every(a => !a.moves && a.ms <= 140) && !/transform|translate|scale/.test(r.prop) && r.longest <= 140)) throw new Error(JSON.stringify(r)); return true; });
  await check('Under reduced motion the CSS keeps colour and opacity fades (not 0 s) and stops loops', async () => {
    const r = await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'transition:transform .3s, opacity .3s;animation:coPulse 3s infinite'; document.body.append(d); const cs = getComputedStyle(d); const o = { prop: cs.transitionProperty, dur: cs.transitionDuration, loops: cs.animationIterationCount }; d.remove(); return o; });
    if (!(/opacity/.test(r.prop) && !/transform/.test(r.prop) && /0\.14s|140ms/.test(r.dur) && r.loops === '1')) throw new Error(JSON.stringify(r)); return true; });
  await check('Settings has a Motion row: Match my device (on), Reduced, Full', async () => {
    await p.evaluate(() => openSettings()); await sleep(300);
    const r = await p.evaluate(() => [...document.querySelectorAll('.motionrow .pbtn')].map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')));
    if (r.join('|') !== 'Match my device*|Reduced|Full') throw new Error(JSON.stringify(r)); return true; });
  await check('Choosing Full plays the scale-in even with the device on reduced, and the choice is kept after a reload', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.motionrow .pbtn')].find(x => x.textContent === 'Full').click()); await sleep(200);
    await p.evaluate(() => document.querySelectorAll('.modal-bg').forEach(m => m.querySelector('.x, [aria-label="Close"]') ? m.querySelector('.x, [aria-label="Close"]').click() : m.remove())); await sleep(200);
    const r1 = await menuMotion();
    await p.reload({ waitUntil: 'load' }); await sleep(1300);
    const r2 = await p.evaluate(() => [document.body.dataset.motion, motionPref()]);
    if (!(r1.motion === 'full' && r1.anims.some(a => a.moves) && r2[0] === 'full' && r2[1] === 'full')) throw new Error(JSON.stringify({ r1, r2 })); return true; });
  await check('Back to Match my device: follows the device again', async () => {
    await p.evaluate(() => setMotionPref('device')); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await sleep(150);
    const a = await p.evaluate(() => document.body.dataset.motion);
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await sleep(150);
    const c = await p.evaluate(() => document.body.dataset.motion);
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await sleep(150);
    if (!(a === 'full' && c === 'reduce')) throw new Error(JSON.stringify({ a, c })); return true; });
  await check('dur() reads the tokens: dur(1)=80, dur("3")=200, dur(5)=420', async () => {
    const r = await p.evaluate(() => [dur(1), dur('3'), dur(5)].map(Math.round)); if (r.join() !== '80,200,420') throw new Error(r); return true; });
  await check('flip(): an element moved by a layout change glides from its old place (one transform animation)', async () => {
    const r = await p.evaluate(() => { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:10px;top:300px;width:40px;height:40px'; document.body.append(box);
      const a = flip([box], () => { box.style.left = '210px'; }); const kf = a[0] && a[0].effect.getKeyframes(); box.remove(); return { n: a.length, from: kf && kf[0].transform }; });
    if (!(r.n === 1 && /translate\(-200px, 0px\)/.test(r.from))) throw new Error(JSON.stringify(r)); return true; });
  await check('glide(): runs to the end by itself, and a wheel event stops it at once where it is', async () => {
    const r = await p.evaluate(async () => {
      const full = await new Promise(res => { let last = 0; glide({ ms: 200, onFrame: x => { last = x; }, onDone: ok => res({ ok, last }) }); });
      const cut = await new Promise(res => { let last = 0; glide({ ms: 1000, onFrame: x => { last = x; }, onDone: ok => res({ ok, last }) }); setTimeout(() => dispatchEvent(new WheelEvent('wheel')), 150); });
      return { full, cut }; });
    if (!(r.full.ok && r.full.last === 1 && !r.cut.ok && r.cut.last > 0 && r.cut.last < 0.6)) throw new Error(JSON.stringify(r)); return true; });
  await check('viewChange(): runs the update straight away where the browser has no view transitions', async () => {
    const r = await p.evaluate(() => { const keep = document.startViewTransition; try { delete Document.prototype.startViewTransition; } catch {} document.startViewTransition = undefined; let ran = false; viewChange(() => { ran = true; }); if (keep) document.startViewTransition = keep; return ran; });
    return r; });
  await check('?slowmo makes every duration 5 times longer: dur("3") is 1000', async () => {
    await p.goto(APP + '?slowmo', { waitUntil: 'load' }); await sleep(1300);
    const r = await p.evaluate(() => Math.round(dur('3'))); if (r !== 1000) throw new Error(r); return true; });

  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
