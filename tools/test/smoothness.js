// #126 (VISION 7a): zooming is smooth and cheap; nothing animates the layout.
// Usage: node test/smoothness.js [appUrl]
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/', sleep = ms => new Promise(r => setTimeout(r, ms)), results = [];
const check = async (n, f) => { try { const r = await f(); results.push([true, n, r]); } catch (e) { results.push([false, n, e.message]); } };
const root = path.join(__dirname, '../../app');
(async () => {
  const css = ['app.css', 'skin.css'].map(f => fs.readFileSync(path.join(root, 'css', f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  await check('No CSS transition moves the layout (only the tab highlight, decision 004)', () => {
    const bad = [...css.matchAll(/([^{};]*)\{([^{}]*)\}/g)].filter(m => !/\.hlpill/.test(m[1]) && [...m[2].matchAll(/transition(?:-property)?\s*:\s*([^;]+)/g)].some(t => t[1].replace(/\([^()]*\)/g, '').split(',').some(x => /^\s*(all|width|height|(min|max)-(width|height)|top|left|right|bottom|inset|margin|padding|font-size|gap)\b/.test(x)))).map(m => m[1].trim());
    if (bad.length) throw new Error(bad.join(' | ')); });
  await check('CSS animations use only transform and opacity (exceptions, each on one small element: the search, join and tour rings, the loading shimmer)', () => {
    const bad = []; for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) { if (['flash', 'shim', 'coJoinFlash', 'tourRing'].includes(m[1])) continue;
      for (const b of m[2].matchAll(/\{([^{}]*)\}/g)) for (const d of b[1].split(';')) { const k = d.split(':')[0].trim(); if (k && !/^(transform|opacity|scale|translate|rotate|visibility|animation-timing-function)$/.test(k)) bad.push(m[1] + ': ' + k); } }
    if (bad.length) throw new Error(bad.join(', ')); });
  await check('No :has() on the page, the canvas or the workspace (it makes every card restyle whenever anything changes)', () => {
    const bad = [...css.matchAll(/([^{};]*)\{/g)].flatMap(m => m[1].split(',')).filter(x => /(^|\s)(html|:root|body|#canvas|#wrap|main)[\w.#-]*(\([^()]*\))?(:not\()?:has\(/.test(x.trim())).map(x => x.trim());
    if (bad.length) throw new Error(bad.join(' | ')); });
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.setViewport({ width: 1300, height: 860 });
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 });
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Smooth' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 400)); for (let i = 0; i < 100; i++) makeCard('note', cur, { x: (i % 10) * 320, y: Math.floor(i / 10) * 200, text: 'Card ' + i }); save(); render(); setZoom(1); }); await sleep(1500);
  // work counted, not timed, so a busy computer can't change the answer
  await check('Zooming never restyles the whole board; the selected and the pointed-at card keep controls of the same size (#161)', async () => {
    const r = await p.evaluate(async () => { const cv = canvas(), ids = [...cv.querySelectorAll('.card')].map(e => e.dataset.id); select(ids[0]); const o = cv.style.setProperty.bind(cv.style); let n = 0; cv.style.setProperty = (k, ...a) => { if (k === '--iz') n++; return o(k, ...a); };
      const box = $('#wrap').getBoundingClientRect(), iz = e => +getComputedStyle(e).getPropertyValue('--iz') * zoom; for (let i = 0; i < 3; i++) { $('#wrap').dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: 60, clientX: box.left + 500, clientY: box.top + 300, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 40)); }
      await new Promise(r => setTimeout(r, 900)); delete cv.style.setProperty; const el = i => cv.querySelector(`.card[data-id="${ids[i]}"]`), sel = iz(el(0)), bar = el(0).querySelector('.ctb').getBoundingClientRect().height;
      el(1).dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); const over = iz(el(1)); select(ids[2]); const later = iz(el(2)); select(null); setMsel([ids[3], ids[4]]); const many = iz(el(3)); setMsel([]); const made = makeCard('note', cur, { x: 0, y: 3000, text: 'New' }); save(); const fresh = iz(ensureCardEl(made.id) || cardEl(made)); delete S.cards[made.id]; save(); render();
      return { n, z: zoom, sel, bar, over, later, many, fresh, one: iz(el(5)) }; });
    if (!(r.n === 0 && r.z !== 1 && r.bar > 28 && r.bar < 48 && [r.sel, r.over, r.later, r.many, r.one].every(x => Math.abs(x - 1) < .001))) throw new Error(JSON.stringify(r)); return JSON.stringify(r); });
  await check('Back from another tool: an unchanged board stays as it is; one that changed is drawn again (#161)', async () => { const r = await p.evaluate(async () => { setZoom(1); const id = canvas().querySelector('.card').dataset.id, el = () => canvas().querySelector(`.card[data-id="${id}"]`), go = async f => { const was = el(); await setTool('page'); if (f) await f(); await setTool('board'); return { same: el() === was, text: (el().querySelector('textarea:not(.nhead,.nsub)') || {}).value, title: document.title }; };
      const a = await go(), b = await go(() => { S.cards[id].text = 'Changed elsewhere'; save(); }), c = await go(), t = document.body.classList.contains('dark'), d = await go(() => toggleTheme(!t)); toggleTheme(t); const e = await go(async () => { await undo(); }); return { a, b, c, d, e }; });
    if (!(r.a.same && !r.b.same && r.b.text === 'Changed elsewhere' && r.c.same && !r.d.same && r.e.text !== 'Changed elsewhere' && /Smooth/.test(r.a.title))) throw new Error(JSON.stringify(r)); return JSON.stringify(r); });
  await check('Dragging a card: the hand cursor and the Trash show, the page’s own classes stay as they are, and all is tidy after (#161)', async () => { const c = await p.evaluate(() => { setZoom(1); const w = $('#wrap'); w.scrollLeft = w.scrollTop = 0; const r = canvas().querySelector('.card').getBoundingClientRect(); return { x: r.right - 6, y: r.y + 5, body: document.body.className }; }); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x + 40, c.y + 30, { steps: 4 });
    const d = await p.evaluate(() => { const v = document.querySelector('.dragcover'); return { cur: v && getComputedStyle(v).cursor, trash: getComputedStyle($('#trashTool')).display, body: document.body.className }; }); await p.mouse.up(); await sleep(300); const e = await p.evaluate(() => ({ left: document.querySelectorAll('.dragcover').length, tools: $('#tools').classList.contains('carddrag') }));
    if (!(d.cur === 'grabbing' && d.trash !== 'none' && d.body === c.body && !e.left && !e.tools)) throw new Error(JSON.stringify({ c, d, e })); });
  const wheel = () => p.evaluate(async () => { setZoom(1); const w = $('#wrap'); w.scrollLeft = 400; w.scrollTop = 200; await new Promise(r => setTimeout(r, 300)); const box = w.getBoundingClientRect(), x = box.left + 500, y = box.top + 300;
    const pt = () => [(w.scrollLeft + 500) / zoom, (w.scrollTop + 300) / zoom], a = pt(), seen = new Set(); w.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -200, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const at0 = zoom; await new Promise(res => { const t = performance.now(), f = () => { seen.add(zoom.toFixed(3)); performance.now() - t < 500 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); }); const c = pt(); return { at0, steps: seen.size, end: zoom, off: Math.max(Math.abs(a[0] - c[0]), Math.abs(a[1] - c[1])) }; });
  await check('Ctrl+wheel eases to the new zoom in steps, and the point under the pointer stays there', async () => { const r = await wheel(); if (!(r.at0 === 1 && r.steps >= 4 && r.end === 1.49 && r.off <= 2)) throw new Error(JSON.stringify(r)); return JSON.stringify(r); });
  await check('Reduced motion: Ctrl+wheel zooms at once', async () => { await p.evaluate(() => setMotionPref('reduce')); const r = await wheel(); await p.evaluate(() => setMotionPref('device')); if (!(r.at0 === 1.49 && r.steps === 1)) throw new Error(JSON.stringify(r)); });
  await check('Below 40% zoom cards are flat: no shadows; the selected card keeps its outline', async () => {
    const r = await p.evaluate(async () => { const c = document.querySelectorAll('.card'); select(c[0].dataset.id); setZoom(.3); await new Promise(r => setTimeout(r, 400)); const s = e => getComputedStyle(e).boxShadow, x = document.querySelectorAll('.card'); const o = [s(x[1]), s(document.querySelector('.card.sel'))]; setZoom(1); select(null); await new Promise(r => setTimeout(r, 400)); return [...o, s(document.querySelectorAll('.card')[1])]; });
    if (!(r[0] === 'none' && r[1] !== 'none' && r[2] !== 'none')) throw new Error(JSON.stringify(r)); });
  await check('While the board scrolls it is one sliding layer; at rest it is not, and it looks exactly as before', async () => {
    const box = await p.evaluate(async () => { setZoom(1); select(null); const w = $('#wrap'); w.scrollTo(400, 200); if (document.activeElement) document.activeElement.blur(); await new Promise(r => setTimeout(r, 900)); const q = w.getBoundingClientRect(); return { x: q.left + 20, y: q.top + 120, width: 700, height: 400 }; });
    const shot = async () => Buffer.from(await p.screenshot({ clip: box })).toString('base64'), before = await shot();
    const r = await p.evaluate(async () => { const w = $('#wrap'), wc = () => getComputedStyle(canvas()).willChange, o = [wc()]; w.scrollBy(200, 0); await new Promise(r => setTimeout(r, 60)); o.push(wc()); w.scrollTo(400, 200); await new Promise(r => setTimeout(r, 900)); o.push(wc()); return o; });
    if (r.join() !== 'auto,transform,auto') throw new Error(r.join()); 
    // the graphics chip rounds shadows by 1 or 2 of 255 levels from one drawing to the next, which nobody can see; blur or a shift is dozens
    const far = (x, y) => p.evaluate(async (x, y) => { const px = async u => { const i = new Image(); i.src = 'data:image/png;base64,' + u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
      const a = await px(x), b = await px(y); let m = a.length === b.length ? 0 : 999; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; }, x, y);
    const rest = await far(before, await shot()); if (rest > 3) throw new Error('the picture at rest changed by ' + rest + ' levels');
    await p.evaluate(() => { canvas().style.translate = '.5px 0'; }); await sleep(300); const moved = await far(before, await shot()); await p.evaluate(() => { canvas().style.translate = ''; }); await sleep(300);
    if (moved < 20) throw new Error('this check would miss half a pixel of blur: ' + moved); return `${r.join(' → ')}; at rest ${rest} of 255 levels, half a pixel off ${moved}`; });
  await check('The end of a scroll does not undo the layer of a zoom that is still going', async () => {
    const r = await p.evaluate(async () => { const cv = canvas(); $('#wrap').scrollBy(40, 0); await new Promise(r => setTimeout(r, 60)); camMoves(cv); await new Promise(r => setTimeout(r, 500)); const o = [cv.style.willChange, cv.classList.contains('panmove')]; camRest(cv); return o; });
    if (!(r[0] === 'transform' && r[1] === false)) throw new Error(JSON.stringify(r)); });
  await check('Big board: the card being typed in stays on the page when you scroll far away; that is asked once, not per card', async () => {
    const r = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 500; i++) makeCard('note', cur, { x: (i % 25) * 320, y: 2400 + Math.floor(i / 25) * 200, text: 'More ' + i }); save(); render(); const w = $('#wrap'); w.scrollTo(0, 0); await wait(900);
      const id = document.querySelector('.card').dataset.id; select(id); focusCard(id); await wait(200); const ta = document.activeElement; let asked = 0; const o = ta.closest; ta.closest = function (q) { asked++; return o.call(this, q); };
      const typing = !!ta.closest(`.card[data-id="${id}"]`); selected = null; pressing = false; asked = 0; // only the typing keeps it, not the selection
      w.scrollTo(6000, 5000); await wait(60); syncVisible(); const n = asked; await wait(500); delete ta.closest; return { virt, typing, there: ta.isConnected, asked: n, onPage: document.querySelectorAll('.card').length }; });
    if (!(r.virt && r.typing && r.there && r.asked > 0 && r.asked < 60 && r.onPage < 200)) throw new Error(JSON.stringify(r)); return JSON.stringify(r); });
  await check('No page errors', () => { if (errors.length) throw new Error(errors.join(' | ')); });
  await b.close(); for (const [ok, n, x] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (x ? '  →  ' + x : '')); console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
