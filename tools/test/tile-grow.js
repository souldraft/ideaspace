// #117: opening a document grows from its hub tile; going back shrinks it into the tile. The box that moves never
// takes clicks; reduced motion is a 120 ms fade with no transform. Usage: node test/tile-grow.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); localStorage.setItem('ideaspace.motion', 'full'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  // one map and one outline, each made from the welcome board, then back to their lists
  const setup = t => ev(async t => {
    await setToolNow(t); if (t === 'map') { await mapFromBoard(); await mpLeave(); } else { await outlineFromBoard(); await olLeave(); }
    await new Promise(r => setTimeout(r, 900)); return !!document.querySelector('#toolView .tvcard[data-doc]'); }, t);
  // open the first tile; read the moving box at the very start of its animation
  const openAndMeasure = () => ev(() => new Promise(res => {
    const card = document.querySelector('#toolView .tvcard[data-doc]'), R = card.getBoundingClientRect();
    card.querySelector('.tvopen').click();
    const t0 = performance.now();
    (function poll() {
      const box = document.querySelector('.tgrow');
      if (box) { const as = box.getAnimations(); as.forEach(a => { a.pause(); a.currentTime = 0; }); const B = box.getBoundingClientRect();
        const out = { tile: [R.left, R.top, R.width, R.height], box: [B.left, B.top, B.width, B.height], editor: !!document.querySelector('#toolView .tvwrap[data-doc]') };
        as.forEach(a => a.finish()); return res(out); }
      if (performance.now() - t0 > 1500) return res({ none: true, editor: !!document.querySelector('#toolView .tvwrap[data-doc]') });
      requestAnimationFrame(poll);
    })();
  }));
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
  await check('(1) Map: open a map from its tile — the moving box starts on the tile’s rectangle (within 2px)', async () => {
    if (!await setup('map')) throw new Error('no map tile'); const r = await openAndMeasure();
    if (r.none || !r.editor || !near(r.box, r.tile)) throw new Error(JSON.stringify(r)); return true; });
  await check('(4) Map: back shrinks the document into its tile (the box ends on the tile, within 2px)', async () => {
    const r = await ev(() => new Promise(res => {
      const id = document.querySelector('#toolView .tvwrap[data-doc]').dataset.doc; mpLeave();
      const t0 = performance.now();
      (function poll() {
        const box = document.querySelector('.tgrow'), card = document.querySelector(`#toolView .tvcard[data-doc="${CSS.escape(id)}"]`);
        if (box && card) { const as = box.getAnimations(), a = as[0], T = a.effect.getComputedTiming().duration; as.forEach(x => { x.pause(); x.currentTime = T * 0.85; });
          const B = box.getBoundingClientRect(), R = card.getBoundingClientRect(); const o = { tile: [R.left, R.top, R.width, R.height], box: [B.left, B.top, B.width, B.height] }; as.forEach(x => x.finish()); return res(o); }
        if (performance.now() - t0 > 1500) return res({ none: true });
        requestAnimationFrame(poll);
      })();
    }));
    if (r.none || !near(r.box, r.tile)) throw new Error(JSON.stringify(r)); await sleep(500); return true; });
  await check('(2) A click 100 ms after opening reaches the editor (the moving box never takes clicks)', async () => {
    await ev(() => { window.__hit = null; document.addEventListener('pointerdown', e => { window.__hit = e.target.closest('#toolView .tvwrap[data-doc]') ? 'editor' : (e.target.className || e.target.tagName); }, { capture: true }); });
    await ev(() => document.querySelector('#toolView .tvcard[data-doc] .tvopen').click());
    await sleep(100);
    const pt = await ev(() => { const box = !!document.querySelector('.tgrow'), tv = document.querySelector('#toolView').getBoundingClientRect(); return { box, x: tv.left + tv.width / 2, y: tv.top + tv.height / 2 }; });
    await p.mouse.click(pt.x, pt.y); const hit = await ev(() => window.__hit);
    if (!pt.box || hit !== 'editor') throw new Error(JSON.stringify({ pt, hit })); await sleep(500); await ev(() => mpLeave()); await sleep(700); return true; });
  await check('(3) Reduced motion: no moving box and no transform, just a 120 ms fade', async () => {
    const r = await ev(() => new Promise(res => {
      setMotionPref('reduce'); document.querySelector('#toolView .tvcard[data-doc] .tvopen').click();
      setTimeout(() => { const w = document.querySelector('#toolView .tvwrap[data-doc]'); const as = w ? w.getAnimations() : [];
        const kf = as.flatMap(a => a.effect.getKeyframes()); res({ box: !!document.querySelector('.tgrow'), editor: !!w, transform: kf.some(k => k.transform && k.transform !== 'none'), ms: as.map(a => a.effect.getComputedTiming().duration) }); setMotionPref('full'); }, 40);
    }));
    if (r.box || !r.editor || r.transform || !r.ms.includes(120)) throw new Error(JSON.stringify(r)); await ev(() => mpLeave()); await sleep(600); return true; });
  await check('(1) Outline: open an outline from its tile — the moving box starts on the tile’s rectangle', async () => {
    if (!await setup('outline')) throw new Error('no outline tile'); const r = await openAndMeasure();
    if (r.none || !r.editor || !near(r.box, r.tile)) throw new Error(JSON.stringify(r)); return true; });
  await check('No box is left behind after the animations end', async () => { await sleep(900); return ev(() => !document.querySelector('.tgrow')); });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
