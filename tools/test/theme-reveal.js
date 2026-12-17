// #81: Light ↔ Dark spreads in a circle from the button clicked (view transition, --dur-5); reduced motion: a --dur-1 crossfade.
// Usage: node test/theme-reveal.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.theme', 'dark');
    window.__anims = []; const A = Element.prototype.animate; Element.prototype.animate = function (k, o) { if (o && o.pseudoElement) window.__anims.push({ k: JSON.stringify(k), d: o.duration, pe: o.pseudoElement, ease: o.easing }); return A.call(this, k, o); }; });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof themeSwitch === 'function', { timeout: 40000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const done = () => p.waitForFunction(() => !document.documentElement.classList.contains('vt-reveal') && !document.documentElement.classList.contains('vt-fade'), { timeout: 8000 });
  await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Theme', x: 100, y: 100 }); makeCard('note', bd.id, { x: 80, y: 80, text: 'Hello' }); openBoard(bd.id); });
  await sleep(500);

  await check('Light from the canvas menu: the light theme spreads in a circle from the Light button, over --dur-5, then the menu shows Light chosen', async () => {
    await ev(() => openBgPicker($('#bgBtn'))); await p.waitForSelector('.bgtheme'); await sleep(300);
    const c = await ev(() => { window.__anims = []; const btn = [...document.querySelectorAll('.bgtheme .pbtn')].find(x => x.textContent === 'Light'); const r = btn.getBoundingClientRect(); btn.click(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, d5: dur(5) }; });
    const during = await ev(() => document.documentElement.classList.contains('vt-reveal'));
    await done(); await sleep(200);
    const a = await ev(() => window.__anims), st = await ev(() => ({ dark: document.body.classList.contains('dark'), saved: localStorage.getItem('ideaspace.theme'), on: (document.querySelector('.bgtheme .pbtn.on') || {}).textContent }));
    const k = a[0] && JSON.parse(a[0].k), first = k && k.clipPath[0], m = first && first.match(/circle\(0px at ([\d.]+)px ([\d.]+)px\)/);
    const ok = during && a.length === 1 && a[0].pe === '::view-transition-new(root)' && Math.abs(a[0].d - c.d5) < 2 && m && Math.abs(+m[1] - c.x) < 2 && Math.abs(+m[2] - c.y) < 2 && /circle\(\d+px/.test(k.clipPath[1]) && !st.dark && st.saved === 'light' && st.on === 'Light';
    await p.keyboard.press('Escape'); await sleep(200);
    if (!ok) throw new Error(JSON.stringify({ during, a, c, st })); return true; });

  await check('The circle is big enough to cover the far corner of the window', async () => {
    const a = await ev(() => window.__anims[0]); const k = JSON.parse(a.k);
    const [, R, x, y] = k.clipPath[1].match(/circle\((\d+)px at ([\d.]+)px ([\d.]+)px\)/).map(Number);
    const need = Math.hypot(Math.max(x, 1300 - x), Math.max(y, 860 - y));
    if (!(R >= need - 1)) throw new Error(JSON.stringify({ R, need })); return true; });

  await check('Dark from Settings: the circle starts at that button, aria-pressed follows and focus stays on the chosen button', async () => {
    await ev(() => openSettings()); await p.waitForSelector('.themerow'); await sleep(300);
    const c = await ev(() => { window.__anims = []; const btn = [...document.querySelectorAll('.themerow .pbtn')].find(x => /^Dark/.test(x.textContent)); btn.focus(); const r = btn.getBoundingClientRect(); btn.click(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await done(); await sleep(200);
    const st = await ev(() => ({ dark: document.body.classList.contains('dark'), a: window.__anims.map(x => JSON.parse(x.k).clipPath[0]), focus: document.activeElement.textContent, pressed: document.activeElement.getAttribute('aria-pressed') }));
    const m = st.a[0] && st.a[0].match(/at ([\d.]+)px ([\d.]+)px/);
    await p.keyboard.press('Escape'); await sleep(300);
    if (!(st.dark && st.a.length === 1 && m && Math.abs(+m[1] - c.x) < 2 && Math.abs(+m[2] - c.y) < 2 && /^Dark/.test(st.focus) && st.pressed === 'true')) throw new Error(JSON.stringify({ st, c })); return true; });

  await check('From the command palette (no button): the circle starts at the middle of the window', async () => {
    await ev(() => { window.__anims = []; themeSwitch(); }); await done(); await sleep(100);
    const st = await ev(() => ({ dark: document.body.classList.contains('dark'), a: window.__anims.map(x => JSON.parse(x.k).clipPath[0]) }));
    if (!(!st.dark && st.a[0] === 'circle(0px at 650px 430px)')) throw new Error(JSON.stringify(st)); return true; });

  await check('Reduced motion: no circle, a crossfade of --dur-1 instead (80 ms; the #89 gate allows 140); the theme still changes', async () => {
    await ev(() => setMotionPref('reduce')); await sleep(200);
    const got = await ev(async () => { window.__anims = []; const de = document.documentElement; const pr = themeSwitch(true, document.body); await pr;
      await new Promise(r => requestAnimationFrame(r)); const d = getComputedStyle(de, '::view-transition-old(root)').animationDuration; const pr2 = document.createElement('i'); pr2.style.cssText = 'position:absolute;transition:opacity var(--dur-1) linear'; de.append(pr2); const t = getComputedStyle(pr2).transitionDuration; pr2.remove(); return { fade: de.classList.contains('vt-fade'), d, d3: parseFloat(t) * (/ms/.test(t) ? 1 : 1000) }; });
    await done(); const st = await ev(() => ({ dark: document.body.classList.contains('dark'), n: window.__anims.length }));
    await ev(() => setMotionPref('device'));
    const ms = parseFloat(got.d) * (/ms/.test(got.d) ? 1 : 1000);
    if (!(got.fade && Math.abs(ms - got.d3) < 2 && st.dark && st.n === 0)) throw new Error(JSON.stringify({ got, st })); return true; });

  await check('Choosing the theme that is already on does nothing (no flash)', async () => {
    const st = await ev(async () => { window.__anims = []; await themeSwitch(true, document.body); return { cls: document.documentElement.className, n: window.__anims.length, dark: document.body.classList.contains('dark') }; });
    if (!(st.n === 0 && !/vt-/.test(st.cls) && st.dark)) throw new Error(JSON.stringify(st)); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
