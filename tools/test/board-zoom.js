// #73: opening a board zooms into its card; Back (crumb, browser Back) zooms out and keeps the parent's scroll. Usage: node test/board-zoom.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/(localhost|127\.0\.0\.1)|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ids = await p.evaluate(async () => { const top = makeCard('board', cur, { title: 'Zoom parent' }); save(); openBoard(top.id); await new Promise(r => setTimeout(r, 400));
    const inner = makeCard('board', cur, { x: 700, y: 520, title: 'Inner' }); makeCard('note', cur, { x: 2400, y: 1800, text: 'Far' }); save(); render(); setZoom(1);
    return { top: top.id, inner: inner.id }; });
  await sleep(500);
  const scroll = () => p.evaluate(() => [Math.round($('#wrap').scrollLeft), Math.round($('#wrap').scrollTop)]);
  const toParentAt = async xy => { await p.evaluate((id, xy) => { openBoard(id); }, ids.top, xy); await p.waitForFunction(id => cur === id, {}, ids.top); await sleep(500); await p.evaluate(xy => { $('#wrap').scrollLeft = xy[0]; $('#wrap').scrollTop = xy[1]; }, xy); await sleep(300); };
  const clickTile = async () => { const t = await p.evaluate(id => { const r = document.querySelector(`#canvas .card[data-id="${id}"] .tile`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids.inner); await p.mouse.click(t.x, t.y); };
  await check('Clicking a board card opens it, growing from the card to the work area (--dur-5); the new crumb slides in from the right', async () => {
    await toParentAt([300, 200]); await clickTile();
    await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.inner); await sleep(30);
    const r = await p.evaluate(() => { const a = $('#wrap').getAnimations()[0], c = document.querySelector('#crumbs .crumb.cur'); return { n: $('#wrap').getAnimations().length, ms: a && a.effect.getTiming().duration, d5: dur(5), t: a && JSON.stringify(a.effect.getKeyframes()[0].transform || ''), crumb: c ? c.getAnimations().length : -1 }; });
    if (!(r.n === 1 && r.ms === r.d5 && /translate/.test(r.t) && /scale/.test(r.t) && r.crumb === 1)) throw new Error(JSON.stringify(r)); return true; });
  await check('Back by the breadcrumb returns to the parent with its scroll kept, and the card shrinks back into place', async () => {
    await sleep(600); await p.click(`#crumbs .crumb[data-id="${ids.top}"]`);
    await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.top); await sleep(30);
    const r = await p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`); return el ? el.getAnimations().length : -1; }, ids.inner);
    const s = await scroll(); if (!(r === 1 && s[0] === 300 && s[1] === 200)) throw new Error(JSON.stringify({ r, s })); return true; });
  await check('The browser Back (history) goes up with the same zoom-out, the parent scroll kept; Esc only clears and never leaves the board', async () => {
    await sleep(500); await clickTile(); await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.inner); await sleep(600);
    await p.evaluate(() => { const n = makeCard('note', cur, { x: 100, y: 100, text: 'Pick me' }); save(); render(); select(n.id); }); await sleep(200);
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await sleep(300); const still = await p.evaluate(() => cur);
    await p.goBack(); await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.top).catch(() => {}); await sleep(30);
    const anim = await p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`); return el ? el.getAnimations().length : -1; }, ids.inner); await sleep(500);
    const r = { still: still === ids.inner, up: await p.evaluate(() => cur) === ids.top, anim, s: await scroll() };
    if (!(r.still && r.up && r.anim >= 1 && r.s[0] === 300 && r.s[1] === 200)) throw new Error(JSON.stringify(r)); return true; });
  await check('Esc that closes a menu or dialog does not also leave the board', async () => {
    await clickTile(); await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.inner); await sleep(600);
    await p.evaluate(() => select(null)); await p.click('#moreBtn'); await sleep(250); await p.keyboard.press('Escape'); await sleep(300);
    const a = await p.evaluate(() => cur);
    await p.evaluate(() => newBoardDialog()); await sleep(300); await p.keyboard.press('Escape'); await sleep(300);
    const c = await p.evaluate(() => [cur, !!document.querySelector('.modal-bg')]);
    if (!(a === ids.inner && c[0] === ids.inner && !c[1])) throw new Error(JSON.stringify({ a, c })); return true; });
  await check('With startViewTransition removed, opening and going back still work', async () => {
    await p.evaluate(() => { delete Document.prototype.startViewTransition; document.startViewTransition = undefined; });
    await p.click(`#crumbs .crumb[data-id="${ids.top}"]`); await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.top); await sleep(600);
    await clickTile(); await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.inner); await sleep(600); return true; });
  await check('Reduced motion: a plain crossfade (--dur-3), no scaling', async () => {
    await p.evaluate(() => setMotionPref('reduce')); await p.click(`#crumbs .crumb[data-id="${ids.top}"]`);
    await p.waitForFunction(id => cur === id, { timeout: 3000 }, ids.top); await sleep(20);
    const r = await p.evaluate(id => { const all = [...$('#wrap').getAnimations(), ...document.querySelectorAll(`#canvas .card[data-id="${id}"]`)[0].getAnimations()]; return all.map(a => Object.keys(a.effect.getKeyframes()[0]).filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).join('+')); }, ids.inner);
    await p.evaluate(() => setMotionPref('device'));
    if (r.some(k => /transform/.test(k))) throw new Error(JSON.stringify(r)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
