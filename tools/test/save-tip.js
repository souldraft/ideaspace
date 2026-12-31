// #168: the Save window (bookmark button, old extension) points to the new extension where it works, and can be told to stop.
// Usage: node test/save-tip.js [appUrl] [shotDir]
const puppeteer = require('puppeteer-core'), path = require('path'), fs = require('fs');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], results = [], errors = [];
const SAVE = APP + '?save=1&title=Wetlands&url=' + encodeURIComponent('https://example.com/wetlands');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, defaultViewport: { width: 460, height: 700 } });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r === true && errors.length === n, name, JSON.stringify(r) + errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const open = async before => { const p = await b.newPage(); p.on('pageerror', e => errors.push(e.message)); if (before) await p.evaluateOnNewDocument(before); await p.goto(SAVE); await p.waitForSelector('.savebtn'); return p; };
  const tip = p => p.evaluate(() => { const t = document.querySelector('.sv-tip'); return t && t.querySelector('span').textContent; });
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  let p = await open();
  await check('In Chrome the tip is there, links to the extension, and the Save button keeps the focus and stays on screen', async () => { await shot(p, 'tip-dark'); const r = await p.evaluate(() => ({ t: document.querySelector('.sv-tip span').textContent, a: document.querySelector('.sv-tip a').href, f: document.activeElement.className, y: document.querySelector('.savebtn').getBoundingClientRect().bottom <= innerHeight, w: document.documentElement.scrollWidth <= innerWidth })); return r.t === 'Clip without this window: get the new extension' && r.a === 'https://chromewebstore.google.com/detail/efgkogmmomnijpfcampomebmnlcokfdh' && r.f === 'savebtn' && r.y && r.w || r; });
  await check('× hides it, also the next time, and the focus goes back to Save', async () => { await p.click('.sv-tip button'); const f = await p.evaluate(() => document.activeElement.className), now = await tip(p); await p.close(); p = await open(); const later = await tip(p); return f === 'savebtn' && now === null && later === null || { f, now, later }; });
  await check('Saving still works', async () => { await p.click('.savebtn'); await p.waitForSelector('.sv-done', { timeout: 15000 }); return /Saved to/.test(await p.evaluate(() => document.body.textContent)); });
  await check('Firefox, Safari and phones, where the extension can’t be installed, don’t get the tip', async () => { const none = await open(() => { localStorage.clear(); Object.defineProperty(navigator, 'userAgentData', { value: undefined }); }), phone = await open(() => { localStorage.clear(); Object.defineProperty(navigator, 'userAgentData', { value: { mobile: true, brands: [{ brand: 'Chromium' }] } }); }); const r = [await tip(none), await tip(phone)]; return r.every(x => x === null) || r; });
  await check('Light theme', async () => { const q = await open(() => { localStorage.removeItem('ideaspace.hideExtensionTip'); }); await q.evaluate(() => document.body.classList.toggle('dark')); await shot(q, 'tip-other'); return !!(await tip(q)); });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + w))); const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
