// #70: the camera glides for Fit, the zoom buttons, search hits and the minimap. Usage: node test/camera-glide.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const view = () => p.evaluate(() => ({ z: zoom, x: $('#wrap').scrollLeft, y: $('#wrap').scrollTop }));
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Glide test' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    makeCard('note', cur, { x: 60, y: 60, text: 'Near' }); makeCard('note', cur, { x: 3600, y: 2400, text: 'Far away' }); save(); render(); setZoom(1); $('#wrap').scrollLeft = 0; $('#wrap').scrollTop = 0; });
  await sleep(800);
  await check('Fit glides (--dur-5) and ends exactly where the old Fit jumped (zoom and scroll within 1px)', async () => {
    const want = await p.evaluate(() => { const z = zoom, x = $('#wrap').scrollLeft, y = $('#wrap').scrollTop; zoomFitNow(); const r = { z: zoom, x: $('#wrap').scrollLeft, y: $('#wrap').scrollTop }; setZoom(z); $('#wrap').scrollLeft = x; $('#wrap').scrollTop = y; return r; });
    await sleep(300); await p.click('#zoomFit'); await sleep(30);
    const mid = await p.evaluate(() => { const a = canvas().getAnimations()[0]; return a ? { ms: a.effect.getTiming().duration, d5: dur(5) } : null; });
    await sleep(600); const got = await view();
    if (!(mid && mid.ms === mid.d5 && Math.abs(got.z - want.z) < 0.001 && Math.abs(got.x - want.x) <= 1 && Math.abs(got.y - want.y) <= 1)) throw new Error(JSON.stringify({ mid, want, got })); return true; });
  await check('A wheel event 100ms into a glide stops it; the view stays where it was at that moment', async () => {
    await p.evaluate(() => { setZoom(1); $('#wrap').scrollLeft = 0; $('#wrap').scrollTop = 0; }); await sleep(300);
    await p.click('#zoomFit'); await sleep(100);
    const r = await p.evaluate(() => { const cv = canvas(), before = cv.querySelector('.card').getBoundingClientRect();
      dispatchEvent(new WheelEvent('wheel', { deltaY: 0, bubbles: true })); const after = cv.querySelector('.card').getBoundingClientRect();
      return { dx: Math.abs(after.left - before.left), dy: Math.abs(after.top - before.top), anims: cv.getAnimations().length, z: zoom }; });
    await sleep(500); const still = await p.evaluate(() => zoom);
    if (!(r.dx <= 1.5 && r.dy <= 1.5 && r.anims === 0 && r.z === still && r.z > 0.2 && r.z < 1)) throw new Error(JSON.stringify({ r, still })); return true; });
  await check('Zoom buttons glide; the mouse wheel and Ctrl+0-style setZoom calls stay instant', async () => {
    await p.evaluate(() => setZoom(1)); await sleep(300);
    await p.click('#zoomIn'); await sleep(30); const btn = await p.evaluate(() => canvas().getAnimations().length); await sleep(600);
    const z = await p.evaluate(() => zoom); await p.evaluate(() => setZoom(1)); const direct = await p.evaluate(() => canvas().getAnimations().length);
    if (!(btn === 1 && Math.abs(z - 1.2) < 0.001 && direct === 0)) throw new Error(JSON.stringify({ btn, z, direct })); return true; });
  await check('Reduced motion: Fit jumps (no glide)', async () => {
    const r = await p.evaluate(() => { setMotionPref('reduce'); setZoom(1); zoomFit(); const n = canvas().getAnimations().length; setMotionPref('device'); return n; });
    if (r !== 0) throw new Error(String(r)); return true; });
  await check('During a glide on a 500-card board, no frame takes longer than 50ms', async () => {
    await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Big glide' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
      for (let i = 0; i < 500; i++) makeCard('note', cur, { x: (i % 25) * 320, y: Math.floor(i / 25) * 200, text: 'Card ' + i }); save(); render(); setZoom(1); });
    await sleep(1500);
    // frames while the glide runs (between two frames that both see it running); the one redraw when it lands is the old jump's cost
    const worst = await p.evaluate(() => new Promise(res => { zoomFit(); let last = 0, was = false, worst = 0, n = 0, at = -1;
      const step = now => { const on = !!camGlide; if (was && on) { if (now - last > worst) { worst = now - last; at = n; } n++; } if (was && !on) return res({ worst: Math.round(worst), n, at }); was = on; last = now; requestAnimationFrame(step); }; requestAnimationFrame(step); }));
    if (!(worst.worst <= 50 && worst.n >= 10)) throw new Error(JSON.stringify(worst)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
